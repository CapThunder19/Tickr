import type { PnlPoint } from "@/lib/phoenix";
import { signedUsd } from "@/lib/format";

const W = 640;
const H = 180;
const PAD = 8;

// Total PnL (realized + open) per day. Plain SVG; a chart library would be
// most of the page weight for one line.
export default function PnlChart({ points }: { points: PnlPoint[] }) {
  if (points.length < 2) {
    return <div className="grid h-[180px] place-items-center text-sm text-dim">Not enough history yet</div>;
  }

  const values = points.map((p) => p.realized + p.unrealized);
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 0);
  const span = max - min || 1;

  const x = (i: number) => PAD + (i / (values.length - 1)) * (W - PAD * 2);
  const y = (v: number) => PAD + (1 - (v - min) / span) * (H - PAD * 2);

  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(values.length - 1)},${y(min)} L${x(0)},${y(min)} Z`;

  const change = values[values.length - 1] - values[0];
  const color = change >= 0 ? "var(--color-up)" : "var(--color-down)";

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-xs text-dim">
        <span>Total PnL, last {points.length} days</span>
        <span className="num" style={{ color }}>
          {signedUsd(change)} over period
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[180px] w-full" preserveAspectRatio="none">
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--color-line)" strokeDasharray="4 4" />
        <path d={area} fill={color} opacity={0.08} />
        <path d={line} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
