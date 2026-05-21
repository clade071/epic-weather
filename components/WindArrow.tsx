"use client";

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

type Props = {
  /** Wind direction meteorological (from), degrees. */
  windFromDeg: number;
  /** Direction of travel along the route, degrees. */
  routeBearingDeg: number;
  className?: string;
};

/**
 * Arrow shows where wind is coming **from**, in a frame where **up = forward along the route**.
 */
export function WindArrow({ windFromDeg, routeBearingDeg, className }: Props) {
  const rel = ((windFromDeg - routeBearingDeg + 540) % 360) - 180;
  const r = 28;
  const cx = 40;
  const cy = 44;
  const x1 = cx + Math.sin(toRad(rel)) * r;
  const y1 = cy - Math.cos(toRad(rel)) * r;
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <text
        x={cx}
        y={12}
        textAnchor="middle"
        className="fill-zinc-500 text-[9px] font-medium dark:fill-zinc-400"
      >
        forward
      </text>
      <circle cx={cx} cy={cy} r={5} className="fill-zinc-300 dark:fill-zinc-600" />
      <line
        x1={x1}
        y1={y1}
        x2={cx}
        y2={cy}
        className="stroke-sky-500"
        strokeWidth={3}
        strokeLinecap="round"
      />
    </svg>
  );
}
