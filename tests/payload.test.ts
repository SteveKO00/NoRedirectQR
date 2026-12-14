import { describe, expect, it } from "vitest";
import {
  applyUtm,
  buildEmailPayload,
  buildUrlPayload,
  buildVcardPayload,
  buildWifiPayload,
  detectScheme,
  emptyForms,
  escapeWifi,
} from "@/lib/qr/payload";
import { assessQuality, contrastRatio, toUtf8ByteString } from "@/lib/qr/quality";
import { matchLocale, localePath } from "@/lib/i18n/config";
import { withFallback } from "@/lib/i18n/dictionaries";

const url = (u: string, extra: Partial<typeof emptyForms.url> = {}) => buildUrlPayload({ ...emptyForms.url, url: u, ...extra });

describe("URL payload", () => {
  it("keeps a full URL byte-for-byte", () => {
    const u = "https://example.com/Ünïcode/路径?q=a%20b&x=1#Section-2";
    expect(url(u)).toMatchObject({ payload: u, errors: [], notices: [] });
  });
  it("adds https:// when no scheme and reports it", () => {
    const r = url("example.com/a?b=1");
    expect(r.payload).toBe("https://example.com/a?b=1");
    expect(r.notices.map((n) => n.key)).toContain("urlSchemeAdded");
  });
  it("treats host:port as host, not scheme", () => {
    expect(detectScheme("example.com:8080/x")).toBeNull();
    expect(detectScheme("localhost:3000")).toBeNull();
    expect(url("example.com:8080/x").payload).toBe("https://example.com:8080/x");
  });
  it("blocks dangerous schemes and spaces", () => {
    expect(url("javascript:alert(1)").errors[0].key).toBe("urlBlockedScheme");
    expect(url("data:text/html,hi").errors[0].key).toBe("urlBlockedScheme");
    expect(url("https://exa mple.com").errors[0].key).toBe("urlSpaces");
  });
  it("warns for non-http schemes and does not add UTM to them", () => {
    const r = url("tel:+123", { utmEnabled: true, utmSource: "x" });
    expect(r.payload).toBe("tel:+123");
    expect(r.notices.map((n) => n.key)).toEqual(expect.arrayContaining(["urlNonHttp", "utmNotApplied"]));
  });
});

describe("UTM", () => {
  it("appends to a URL without query and keeps the fragment", () => {
    expect(applyUtm("https://a.com/p#frag", { utm_source: "flyer", utm_medium: "qr" }, "keep").url).toBe(
      "https://a.com/p?utm_source=flyer&utm_medium=qr#frag",
    );
  });
  it("appends after an existing query", () => {
    expect(applyUtm("https://a.com/?x=1&y=%C3%A9", { utm_campaign: "spring sale" }, "keep").url).toBe(
      "https://a.com/?x=1&y=%C3%A9&utm_campaign=spring%20sale",
    );
  });
  it("keeps existing values in keep mode", () => {
    const r = applyUtm("https://a.com/?utm_source=old&z=1", { utm_source: "new", utm_medium: "qr" }, "keep");
    expect(r.url).toBe("https://a.com/?utm_source=old&z=1&utm_medium=qr");
    expect(r.kept).toEqual(["utm_source"]);
  });
  it("replaces existing values (and duplicates) in replace mode", () => {
    const r = applyUtm("https://a.com/?utm_source=old&z=1&utm_source=dup#h", { utm_source: "new" }, "replace");
    expect(r.url).toBe("https://a.com/?utm_source=new&z=1#h");
    expect(r.replaced).toEqual(["utm_source"]);
  });
  it("encodes Unicode values and ignores blank values", () => {
    expect(applyUtm("https://a.com", { utm_source: "tờ rơi", utm_medium: "  " }, "keep").url).toBe(
      "https://a.com?utm_source=t%E1%BB%9D%20r%C6%A1i",
    );
  });
  it("handles a trailing ? and & without creating empty params", () => {
    expect(applyUtm("https://a.com/?", { utm_source: "s" }, "keep").url).toBe("https://a.com/?utm_source=s");
    expect(applyUtm("https://a.com/?a=1&", { utm_source: "s" }, "keep").url).toBe("https://a.com/?a=1&utm_source=s");
  });
  it("reports notices through the URL builder", () => {
    const r = url("https://a.com/?utm_medium=print", { utmEnabled: true, utmMedium: "qr", utmMode: "replace" });
    expect(r.payload).toBe("https://a.com/?utm_medium=qr");
    expect(r.notices[0]).toEqual({ key: "utmReplaced", values: { param: "utm_medium" } });
  });
});

describe("Wi-Fi payload", () => {
  it("escapes special characters", () => {
    expect(escapeWifi('a;b,c:d\\e"f')).toBe('a\\;b\\,c\\:d\\\\e\\"f');
    const r = buildWifiPayload({ ssid: 'Café;"Net"', password: "p@ss;w:rd\\", encryption: "WPA", hidden: true });
    expect(r.payload).toBe('WIFI:T:WPA;S:Café\\;\\"Net\\";P:p@ss\\;w\\:rd\\\\;H:true;;');
  });
  it("omits the password for open networks", () => {
    expect(buildWifiPayload({ ssid: "Guest", password: "ignored", encryption: "nopass", hidden: false }).payload).toBe(
      "WIFI:T:nopass;S:Guest;;",
    );
  });
  it("requires a password for secured networks", () => {
    expect(buildWifiPayload({ ssid: "Home", password: "", encryption: "WPA", hidden: false }).errors[0].key).toBe(
      "wifiPasswordRequired",
    );
  });
});

describe("Email and vCard", () => {
  it("builds mailto with encoded subject/body", () => {
    expect(buildEmailPayload({ to: "a@b.co", subject: "Hi & bye", body: "Line1\nLine2" }).payload).toBe(
      "mailto:a@b.co?subject=Hi%20%26%20bye&body=Line1%0ALine2",
    );
    expect(buildEmailPayload({ to: "bad", subject: "", body: "" }).errors[0].key).toBe("emailInvalid");
  });
  it("builds an escaped vCard 3.0", () => {
    const r = buildVcardPayload({
      ...emptyForms.vcard,
      firstName: "Nguyễn",
      lastName: "An",
      organization: "A; B, C",
      note: "x\ny",
    });
    expect(r.payload).toBe(
      ["BEGIN:VCARD", "VERSION:3.0", "N:An;Nguyễn;;;", "FN:Nguyễn An", "ORG:A\\; B\\, C", "NOTE:x\\ny", "END:VCARD"].join("\r\n"),
    );
  });
});

describe("Quality checks", () => {
  it("computes WCAG contrast", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(assessQuality({ payload: "x", ecl: "M", fg: "#cccccc", bg: "#ffffff", hasLogo: false, dotType: "square" }).warnings[0].key).toBe(
      "contrastVeryLow",
    );
    expect(assessQuality({ payload: "x", ecl: "M", fg: "#ffffff", bg: "#000000", hasLogo: false, dotType: "square" }).warnings.map((w) => w.key)).toContain(
      "inverted",
    );
  });
  it("rejects content above capacity", () => {
    expect(assessQuality({ payload: "a".repeat(1300), ecl: "H", fg: "#000", bg: "#fff", hasLogo: true, dotType: "square" }).errors[0].key).toBe("tooLong");
  });
  it("encodes UTF-8 bytes", () => {
    expect(toUtf8ByteString("é")).toBe("Ã©");
  });
});

describe("i18n helpers", () => {
  it("matches browser languages", () => {
    expect(matchLocale("zh-TW")).toBe("zh-hant");
    expect(matchLocale("zh-Hans-CN")).toBe("zh-hans");
    expect(matchLocale("pt-BR")).toBe("pt");
    expect(matchLocale("it-IT")).toBeNull();
  });
  it("builds paths", () => {
    expect(localePath("en")).toBe("/");
    expect(localePath("en", "privacy")).toBe("/privacy");
    expect(localePath("vi")).toBe("/vi");
    expect(localePath("ar", "terms")).toBe("/ar/terms");
  });
  it("falls back to English for missing keys", () => {
    expect(withFallback({ a: "A", b: { c: "C", d: "D" } }, { b: { c: "X", d: "" } })).toEqual({ a: "A", b: { c: "X", d: "D" } });
  });
});
