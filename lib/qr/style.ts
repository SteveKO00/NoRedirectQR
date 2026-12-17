import type { Ecl } from "./quality";

export const DOT_TYPES = ["square", "rounded", "extra-rounded", "dots", "classy", "classy-rounded"] as const;
export const EYE_FRAME_TYPES = ["square", "extra-rounded", "dot"] as const;
export const EYE_CENTER_TYPES = ["square", "dot"] as const;
export const LOGO_SIZES = { small: 0.25, medium: 0.33, large: 0.4 } as const;
export const PNG_SIZES = [512, 1024, 2048] as const;

export type DotType = (typeof DOT_TYPES)[number];
export type EyeFrameType = (typeof EYE_FRAME_TYPES)[number];
export type EyeCenterType = (typeof EYE_CENTER_TYPES)[number];
export type LogoSize = keyof typeof LOGO_SIZES;

export interface StyleState {
  fg: string;
  bg: string;
  dotType: DotType;
  eyeFrame: EyeFrameType;
  eyeCenter: EyeCenterType;
  ecl: Ecl;
  logo: string | null;
  logoSize: LogoSize;
}

/** Dark on light by default — the most reliable combination for scanning. */
export const defaultStyle: StyleState = {
  fg: "#111111",
  bg: "#ffffff",
  dotType: "square",
  eyeFrame: "square",
  eyeCenter: "square",
  ecl: "M",
  logo: null,
  logoSize: "medium",
};

export function effectiveEcl(style: StyleState): Ecl {
  return style.logo ? "H" : style.ecl;
}
