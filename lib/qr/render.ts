"use client";

import qrcode from "qrcode-generator";
import type { Options } from "qr-code-styling";
import { toUtf8ByteString } from "./quality";
import { effectiveEcl, LOGO_SIZES, type StyleState } from "./style";

/**
 * qr-code-styling converts strings to bytes with `charCode & 0xff`, which corrupts any
 * non-Latin-1 character. We pass a UTF-8 "byte string" instead and force Byte mode so the
 * encoded bytes are exactly the UTF-8 representation of the user's text.
 */
export function buildQrOptions(payload: string, style: StyleState, size: number, type: "svg" | "canvas"): Options {
  const ecl = effectiveEcl(style);
  const data = toUtf8ByteString(payload);

  // Compute the module count to reserve a 4-module quiet zone, as the QR standard recommends.
  const probe = qrcode(0, ecl);
  probe.addData(data, "Byte");
  probe.make();
  const modules = probe.getModuleCount();
  const margin = Math.round((size * 4) / (modules + 8));

  return {
    width: size,
    height: size,
    type,
    data,
    margin,
    qrOptions: { typeNumber: 0, mode: "Byte", errorCorrectionLevel: ecl },
    image: style.logo ?? undefined,
    imageOptions: {
      hideBackgroundDots: true,
      imageSize: LOGO_SIZES[style.logoSize],
      margin: Math.max(2, Math.round(size / 120)),
      crossOrigin: "anonymous",
      saveAsBlob: true,
    },
    dotsOptions: { type: style.dotType, color: style.fg },
    cornersSquareOptions: { type: style.eyeFrame, color: style.fg },
    cornersDotOptions: { type: style.eyeCenter, color: style.fg },
    backgroundOptions: { color: style.bg },
  };
}

export async function renderQrBlob(
  payload: string,
  style: StyleState,
  size: number,
  format: "png" | "svg",
): Promise<Blob> {
  const { default: QRCodeStyling } = await import("qr-code-styling");
  const qr = new QRCodeStyling(buildQrOptions(payload, style, size, format === "svg" ? "svg" : "canvas"));
  const raw = await qr.getRawData(format);
  if (!raw) throw new Error("empty");
  // In browsers qr-code-styling always returns a Blob (the Buffer branch is Node-only).
  if (!(raw instanceof Blob)) throw new Error("unexpected output");
  return raw;
}
