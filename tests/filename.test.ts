import { describe, expect, it } from "vitest";
import { downloadFileName, fileTimestamp, hostnameSlug } from "@/lib/qr/filename";

const at = new Date(2026, 11, 15, 14, 30, 52); // local time: Dec 15, 2026 14:30:52

describe("download filenames", () => {
  it("formats the local timestamp as YYMMDD-HHmmss", () => {
    expect(fileTimestamp(at)).toBe("261215-143052");
    expect(fileTimestamp(new Date(2030, 0, 2, 3, 4, 5))).toBe("300102-030405");
  });

  it("uses only the sanitized hostname for URL codes", () => {
    expect(downloadFileName("url", "https://youtube.com/watch?v=x", "png", at)).toBe("noredirectqr-youtube-com-261215-143052.png");
    const name = downloadFileName(
      "url",
      "https://user:secret@www.Example.co.uk:8443/private/path?utm_source=flyer&utm_campaign=spring_sale&token=abc#frag",
      "svg",
      at,
    );
    expect(name).toBe("noredirectqr-example-co-uk-261215-143052.svg");
    for (const leaked of ["user", "secret", "private", "path", "utm", "flyer", "spring", "token", "frag", "8443"]) {
      expect(name).not.toContain(leaked);
    }
  });

  it("handles internationalized and unusual hosts safely", () => {
    expect(hostnameSlug("https://bücher.de/x")).toBe("xn--bcher-kva-de");
    expect(hostnameSlug("http://[::1]:3000/")).toBe("1");
    expect(hostnameSlug("not a url")).toBe("");
    expect(hostnameSlug("https://WWW.youtube.com/")).toBe("youtube-com");
    expect(hostnameSlug("https://www2.example.com/")).toBe("www2-example-com");
    expect(hostnameSlug("https://sub.www.example.com/")).toBe("sub-www-example-com");
    expect(downloadFileName("url", "tel:+84900000000", "png", at)).toBe("noredirectqr-url-261215-143052.png");
    expect(hostnameSlug(`https://${"a".repeat(60)}.${"b".repeat(60)}.com/`).length).toBeLessThanOrEqual(80);
  });

  it("uses the QR type, never the encoded data, for other types", () => {
    expect(downloadFileName("wifi", 'WIFI:T:WPA;S:Café;P:SECRET-PASS;;', "png", at)).toBe("noredirectqr-wifi-261215-143052.png");
    expect(downloadFileName("text", "hello https://example.com", "svg", at)).toBe("noredirectqr-text-261215-143052.svg");
    expect(downloadFileName("email", "mailto:a@example.com", "png", at)).toBe("noredirectqr-email-261215-143052.png");
    expect(downloadFileName("vcard", "BEGIN:VCARD", "png", at)).toBe("noredirectqr-vcard-261215-143052.png");
  });
});
