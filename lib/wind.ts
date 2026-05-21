/**
 * Meteorological wind direction is the compass direction **from** which wind blows.
 * `routeBearingDeg` is the direction of travel (0 = N, clockwise).
 * Headwind: wind comes from ahead → windFrom ≈ routeBearing.
 */
export function windRelativeToRoute(
  routeBearingDeg: number,
  windFromDeg: number,
): "tailwind" | "headwind" | "crosswind" {
  let diff = windFromDeg - routeBearingDeg;
  diff = ((diff + 540) % 360) - 180;
  const abs = Math.abs(diff);
  if (abs <= 45) return "headwind";
  if (abs >= 135) return "tailwind";
  return "crosswind";
}

export function windRelativeLabel(kind: "tailwind" | "headwind" | "crosswind"): string {
  switch (kind) {
    case "tailwind":
      return "tailwind ✅";
    case "headwind":
      return "headwind ⚠️";
    default:
      return "crosswind";
  }
}
