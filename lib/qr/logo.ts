"use client";

export const LOGO_ACCEPT = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"];
export const LOGO_MAX_BYTES = 5 * 1024 * 1024;

export class LogoError extends Error {
  constructor(public key: "logoType" | "logoTooLarge" | "logoLoad") {
    super(key);
  }
}

/**
 * Re-draws the uploaded image onto a canvas and returns a PNG data URL (max `maxSide` px).
 * This keeps everything local, strips metadata and turns SVG logos into plain pixels,
 * so no script or external reference from the original file ends up in exported SVGs.
 */
export async function processLogo(file: File, maxSide = 512): Promise<string> {
  if (!LOGO_ACCEPT.includes(file.type)) throw new LogoError("logoType");
  if (file.size > LOGO_MAX_BYTES) throw new LogoError("logoTooLarge");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return rasterize(img, maxSide);
  } catch (e) {
    if (e instanceof LogoError) throw e;
    throw new LogoError("logoLoad");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function rasterize(img: HTMLImageElement, maxSide: number): string {
  const w = img.naturalWidth || maxSide;
  const h = img.naturalHeight || maxSide;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new LogoError("logoLoad");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

/** Shrinks an existing data URL (used to keep history entries small). */
export async function shrinkDataUrl(dataUrl: string, maxSide: number): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  return rasterize(img, maxSide);
}
