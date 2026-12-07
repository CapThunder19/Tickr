import { sprite } from "@/lib/game";

export default function PixelAvatar({ pubkey, size = 48, ring }: { pubkey: string; size?: number; ring?: string }) {
  const s = sprite(pubkey);
  return (
    <svg
      width={size}
      height={size}
      viewBox="-1 -1 9 9"
      shapeRendering="crispEdges"
      className="shrink-0 rounded-lg"
      style={{ background: s.bg, boxShadow: ring ? `0 0 0 2px ${ring}, 0 0 18px -2px ${ring}` : undefined }}
    >
      {s.cells.flatMap((row, y) =>
        row.map((c, x) =>
          c ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={c === 2 ? s.accent : s.main} /> : null,
        ),
      )}
    </svg>
  );
}
