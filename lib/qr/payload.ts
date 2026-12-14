/**
 * Pure functions that turn form input into the exact text encoded in a QR code.
 * Nothing here talks to the network: the result is only used in the browser.
 */

export type QrType = "url" | "wifi" | "text" | "email" | "vcard";

export type UtmMode = "keep" | "replace";

export interface UrlForm {
  url: string;
  utmEnabled: boolean;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmMode: UtmMode;
}

export type WifiEncryption = "WPA" | "WEP" | "nopass";

export interface WifiForm {
  ssid: string;
  password: string;
  encryption: WifiEncryption;
  hidden: boolean;
}

export interface TextForm {
  text: string;
}

export interface EmailForm {
  to: string;
  subject: string;
  body: string;
}

export interface VcardForm {
  firstName: string;
  lastName: string;
  organization: string;
  jobTitle: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  note: string;
}

export interface FormState {
  url: UrlForm;
  wifi: WifiForm;
  text: TextForm;
  email: EmailForm;
  vcard: VcardForm;
}

export const emptyForms: FormState = {
  url: { url: "", utmEnabled: false, utmSource: "", utmMedium: "", utmCampaign: "", utmMode: "keep" },
  wifi: { ssid: "", password: "", encryption: "WPA", hidden: false },
  text: { text: "" },
  email: { to: "", subject: "", body: "" },
  vcard: {
    firstName: "",
    lastName: "",
    organization: "",
    jobTitle: "",
    phone: "",
    email: "",
    website: "",
    address: "",
    note: "",
  },
};

/** A message key from the "messages" namespace plus optional interpolation values. */
export interface Msg {
  key: string;
  values?: Record<string, string | number>;
}

export interface PayloadResult {
  /** Exact text to encode; empty string when nothing can be encoded yet. */
  payload: string;
  errors: Msg[];
  notices: Msg[];
}

const SCHEME_RE = /^([a-z][a-z0-9+.-]*):/i;
const BLOCKED_SCHEMES = new Set(["javascript", "data", "vbscript", "file", "blob"]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];

export interface UtmResult {
  url: string;
  added: UtmKey[];
  kept: UtmKey[];
  replaced: UtmKey[];
}

function decodeParamKey(raw: string): string {
  try {
    return decodeURIComponent(raw.replace(/\+/g, " "));
  } catch {
    return raw;
  }
}

/**
 * Adds UTM parameters to a URL by editing only its query string.
 * The scheme, host, path, other parameters and the #fragment are kept byte-for-byte,
 * so Unicode paths and unusual-but-valid URLs are not re-serialised.
 *
 * Existing UTM parameters: mode "keep" leaves them untouched (the form value is ignored);
 * mode "replace" overwrites the first occurrence and removes duplicates.
 */
export function applyUtm(
  url: string,
  values: Partial<Record<UtmKey, string>>,
  mode: UtmMode,
): UtmResult {
  const hashIndex = url.indexOf("#");
  const beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : url.slice(hashIndex);
  const qIndex = beforeHash.indexOf("?");
  const base = qIndex === -1 ? beforeHash : beforeHash.slice(0, qIndex);
  const query = qIndex === -1 ? "" : beforeHash.slice(qIndex + 1);
  let params = query === "" ? [] : query.split("&");

  const result: UtmResult = { url, added: [], kept: [], replaced: [] };
  let changed = false;

  for (const key of UTM_KEYS) {
    const value = (values[key] ?? "").trim();
    if (!value) continue;
    const encoded = `${key}=${encodeURIComponent(value)}`;
    const matches = params
      .map((p, i) => ({ i, k: decodeParamKey(p.split("=")[0]) }))
      .filter((m) => m.k === key);

    if (matches.length === 0) {
      params.push(encoded);
      result.added.push(key);
      changed = true;
    } else if (mode === "keep") {
      result.kept.push(key);
    } else {
      const first = matches[0].i;
      const drop = new Set(matches.slice(1).map((m) => m.i));
      params = params.map((p, i) => (i === first ? encoded : p)).filter((_, i) => !drop.has(i));
      result.replaced.push(key);
      changed = true;
    }
  }

  if (!changed) return result;
  const cleaned = params.filter((p) => p !== "");
  result.url = `${base}${cleaned.length ? `?${cleaned.join("&")}` : ""}${hash}`;
  return result;
}

/** Returns the lower-cased URL scheme, ignoring "host:port" look-alikes such as "example.com:8080". */
export function detectScheme(input: string): string | null {
  const m = SCHEME_RE.exec(input);
  if (!m || m[1].includes(".")) return null;
  if (/^\d/.test(input.slice(m[0].length))) return null; // localhost:3000
  return m[1].toLowerCase();
}

export function buildUrlPayload(form: UrlForm): PayloadResult {
  const errors: Msg[] = [];
  const notices: Msg[] = [];
  const input = form.url.trim();
  if (!input) return { payload: "", errors, notices };

  if (/\s/.test(input)) {
    errors.push({ key: "urlSpaces" });
    return { payload: "", errors, notices };
  }

  let url = input;
  const scheme = detectScheme(input);

  if (scheme && BLOCKED_SCHEMES.has(scheme)) {
    errors.push({ key: "urlBlockedScheme", values: { scheme } });
    return { payload: "", errors, notices };
  }

  if (!scheme) {
    url = `https://${input}`;
    notices.push({ key: "urlSchemeAdded" });
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    errors.push({ key: "urlInvalid" });
    return { payload: "", errors, notices };
  }

  const isHttp = parsed.protocol === "http:" || parsed.protocol === "https:";
  if (isHttp) {
    if (!parsed.hostname) {
      errors.push({ key: "urlInvalid" });
      return { payload: "", errors, notices };
    }
    if (!parsed.hostname.includes(".") && parsed.hostname !== "localhost") {
      notices.push({ key: "urlNoDot" });
    }
    if (parsed.protocol === "http:") notices.push({ key: "urlHttp" });
  } else {
    notices.push({ key: "urlNonHttp", values: { scheme: parsed.protocol.replace(":", "") } });
  }

  if (form.utmEnabled) {
    if (!isHttp) {
      notices.push({ key: "utmNotApplied" });
    } else {
      const res = applyUtm(
        url,
        { utm_source: form.utmSource, utm_medium: form.utmMedium, utm_campaign: form.utmCampaign },
        form.utmMode,
      );
      url = res.url;
      for (const k of res.kept) notices.push({ key: "utmKept", values: { param: k } });
      for (const k of res.replaced) notices.push({ key: "utmReplaced", values: { param: k } });
    }
  }

  return { payload: url, errors, notices };
}

/** Escapes \ ; , : " as required by the de-facto WIFI: QR format. */
export function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function utf8Length(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function buildWifiPayload(form: WifiForm): PayloadResult {
  const errors: Msg[] = [];
  const notices: Msg[] = [];
  if (!form.ssid) return { payload: "", errors, notices };

  if (utf8Length(form.ssid) > 32) notices.push({ key: "wifiSsidLong" });
  if (form.encryption !== "nopass" && !form.password) {
    errors.push({ key: "wifiPasswordRequired" });
    return { payload: "", errors, notices };
  }
  if (form.encryption === "WPA" && (form.password.length < 8 || form.password.length > 63)) {
    notices.push({ key: "wifiWpaLength" });
  }
  if (form.encryption === "WEP") notices.push({ key: "wifiWep" });
  if (form.ssid !== form.ssid.trim() || form.password !== form.password.trim()) {
    notices.push({ key: "wifiWhitespace" });
  }

  const parts = [`T:${form.encryption}`, `S:${escapeWifi(form.ssid)}`];
  if (form.encryption !== "nopass") parts.push(`P:${escapeWifi(form.password)}`);
  if (form.hidden) parts.push("H:true");
  return { payload: `WIFI:${parts.join(";")};;`, errors, notices };
}

export function buildTextPayload(form: TextForm): PayloadResult {
  return { payload: form.text, errors: [], notices: [] };
}

export function buildEmailPayload(form: EmailForm): PayloadResult {
  const errors: Msg[] = [];
  const to = form.to.trim();
  if (!to && !form.subject && !form.body) return { payload: "", errors, notices: [] };
  if (!EMAIL_RE.test(to)) {
    errors.push({ key: "emailInvalid" });
    return { payload: "", errors, notices: [] };
  }
  const query: string[] = [];
  if (form.subject) query.push(`subject=${encodeURIComponent(form.subject)}`);
  if (form.body) query.push(`body=${encodeURIComponent(form.body)}`);
  return {
    payload: `mailto:${to}${query.length ? `?${query.join("&")}` : ""}`,
    errors,
    notices: [],
  };
}

/** Escapes text values for vCard 3.0 (RFC 2426). */
export function escapeVcard(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildVcardPayload(form: VcardForm): PayloadResult {
  const errors: Msg[] = [];
  const notices: Msg[] = [];
  const f = Object.fromEntries(
    Object.entries(form).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]),
  ) as unknown as VcardForm;
  const anyValue = Object.values(f).some((v) => v !== "");
  if (!anyValue) return { payload: "", errors, notices };
  if (!f.firstName && !f.lastName && !f.organization) {
    errors.push({ key: "vcardNameRequired" });
    return { payload: "", errors, notices };
  }
  if (f.email && !EMAIL_RE.test(f.email)) notices.push({ key: "vcardEmailInvalid" });

  const fullName = [f.firstName, f.lastName].filter(Boolean).join(" ") || f.organization;
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeVcard(f.lastName)};${escapeVcard(f.firstName)};;;`,
    `FN:${escapeVcard(fullName)}`,
  ];
  if (f.organization) lines.push(`ORG:${escapeVcard(f.organization)}`);
  if (f.jobTitle) lines.push(`TITLE:${escapeVcard(f.jobTitle)}`);
  if (f.phone) lines.push(`TEL;TYPE=CELL:${escapeVcard(f.phone)}`);
  if (f.email) lines.push(`EMAIL;TYPE=INTERNET:${escapeVcard(f.email)}`);
  if (f.website) lines.push(`URL:${escapeVcard(f.website)}`);
  if (f.address) lines.push(`ADR;TYPE=WORK:;;${escapeVcard(f.address)};;;;`);
  if (f.note) lines.push(`NOTE:${escapeVcard(f.note)}`);
  lines.push("END:VCARD");
  return { payload: lines.join("\r\n"), errors, notices };
}

export function buildPayload(type: QrType, forms: FormState): PayloadResult {
  switch (type) {
    case "url":
      return buildUrlPayload(forms.url);
    case "wifi":
      return buildWifiPayload(forms.wifi);
    case "text":
      return buildTextPayload(forms.text);
    case "email":
      return buildEmailPayload(forms.email);
    case "vcard":
      return buildVcardPayload(forms.vcard);
  }
}
