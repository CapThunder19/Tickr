import Link from "next/link";
import type { Period, Trader } from "@/lib/phoenix";
import { TIERS, levelOf, tierOf } from "@/lib/game";
import { signedUsd, ticker } from "@/lib/format";
import PixelAvatar from "./PixelAvatar";

const PLACES = [
  { order: "order-2", height: "h-36", medal: "#ffcf3f", label: "1ST" },
  { order: "order-1", height: "h-24", medal: "#cfd6ff", label: "2ND" },
  { order: "order-3", height: "h-16", medal: "#ff9a5c", label: "3RD" },
];

export default function Podium({ traders, period }: { traders: Trader[]; period: Period }) {
  return (
    <div className="grid grid-cols-3 items-end gap-3 sm:gap-6">
      {traders.slice(0, 3).map((t, i) => {
        const place = PLACES[i];
        const pnl = t.pnl[period];
        return (
          <Link key={t.pubkey} href={`/t/${t.pubkey}`} className={`${place.order} group flex flex-col items-center`}>
            {i === 0 && <span className="pixel float mb-1 text-2xl text-gold glow-gold">♛</span>}
            <div className="transition-transform group-hover:-translate-y-1">
              <PixelAvatar pubkey={t.pubkey} size={i === 0 ? 84 : 64} ring={TIERS[tierOf(t)].color} />
            </div>
            <span className="pixel mt-2 text-lg sm:text-xl">{ticker(t.pubkey)}</span>
            <span className="pixel text-[11px] text-dim">LVL {levelOf(t)}</span>
            <span className={`num mt-1 text-sm font-semibold ${pnl >= 0 ? "text-up" : "text-down"}`}>
              {signedUsd(pnl)}
            </span>
            <div
              className={`${place.height} mt-3 grid w-full place-items-start justify-center rounded-t-xl border border-b-0 pt-3`}
              style={{ borderColor: `${place.medal}55`, background: `linear-gradient(180deg, ${place.medal}2a, transparent)` }}
            >
              <span className="pixel text-xl" style={{ color: place.medal }}>
                {place.label}
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
