/** Scan-reliability heuristics. These are warnings, never guarantees. */
import type { Msg } from "./payload";
import { utf8Length } from "./payload";

export type Ecl = "L" | "M" | "Q" | "H";

/** Maximum byte-mode capacity of a version 40 QR code for each error correction level. */
export const BYTE_CAPACITY: Record<Ecl, number> = { L: 2953, M: 2331, Q: 1663, H: 1273 };

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a: string, b: string): number | null {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  if (!ra || !rb) return null;
  const la = relativeLuminance(ra);
  const lb = relativeLuminance(rb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export interface QualityInput {
  payload: string;
  ecl: Ecl;
  fg: string;
  bg: string;
  hasLogo: boolean;
  dotType: string;
}

export interface QualityResult {
  bytes: number;
  capacity: number;
  errors: Msg[];
  warnings: Msg[];
}

const DECORATIVE_DOTS = new Set(["dots", "classy", "classy-rounded"]);

export function assessQuality(input: QualityInput): QualityResult {
  const bytes = utf8Length(input.payload);
  const capacity = BYTE_CAPACITY[input.ecl];
  const errors: Msg[] = [];
  const warnings: Msg[] = [];

  if (bytes > capacity) {
    errors.push({ key: "tooLong", values: { bytes, max: capacity } });
  } else if (bytes > (input.hasLogo ? 250 : 600)) {
    warnings.push({ key: "dense", values: { bytes } });
  }

  const ratio = contrastRatio(input.fg, input.bg);
  if (ratio !== null) {
    if (ratio < 3) warnings.push({ key: "contrastVeryLow", values: { ratio: ratio.toFixed(1) } });
    else if (ratio < 4.5) warnings.push({ key: "contrastLow", values: { ratio: ratio.toFixed(1) } });
    const fg = hexToRgb(input.fg);
    const bg = hexToRgb(input.bg);
    if (fg && bg && relativeLuminance(fg) > relativeLuminance(bg)) warnings.push({ key: "inverted" });
  }

  if (input.hasLogo && DECORATIVE_DOTS.has(input.dotType)) warnings.push({ key: "logoAndStyle" });
  return { bytes, capacity, errors, warnings };
}

/** Encodes a JS string as a "binary string" whose char codes are UTF-8 bytes. */
export function toUtf8ByteString(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let out = "";
  for (const b of bytes) out += String.fromCharCode(b);
  return out;
}
