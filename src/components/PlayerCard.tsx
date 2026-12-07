import Link from "next/link";
import type { Period, Trader } from "@/lib/phoenix";
import type { TickrMarket } from "@/lib/markets";
import { TIERS, levelOf, statsOf, tierOf } from "@/lib/game";
import { cents, signedUsd, ticker, timeLeft } from "@/lib/format";
import PixelAvatar from "./PixelAvatar";

export function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="pixel w-10 text-[11px] text-dim">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-sm bg-bg">
        <div className="h-full rounded-sm" style={{ width: `${value}%`, background: color }} />
      </div>
      <span className="num w-6 text-right text-[11px] text-dim">{value}</span>
    </div>
  );
}

export function TierBadge({ trader }: { trader: Trader }) {
  const tier = TIERS[tierOf(trader)];
  return (
    <span
      className="pixel rounded px-1.5 py-0.5 text-[10px] uppercase"
      style={{ color: tier.color, border: `1px solid ${tier.color}66`, background: `${tier.color}14` }}
    >
      {tier.label}
    </span>
  );
}

export function HypeMeter({ market }: { market?: TickrMarket }) {
  if (!market) {
    return <div className="pixel text-center text-xs text-dim">No market · waiting for next round</div>;
  }
  const p = market.yesPrice;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px]">
        <span className="tick text-up">BACK {cents(p)}</span>
        <span className="num text-dim">{timeLeft(market.endTs)}</span>
        <span className="tick text-down">FADE {cents(1 - p)}</span>
      </div>
      <div className="flex h-2.5 overflow-hidden rounded-sm bg-bg">
        <div className="h-full bg-up" style={{ width: `${p * 100}%` }} />
        <div className="h-full flex-1 bg-down" />
      </div>
    </div>
  );
}

export default function PlayerCard({
  trader,
  rank,
  period,
  market,
}: {
  trader: Trader;
  rank: number;
  period: Period;
  market?: TickrMarket;
}) {
  const tier = TIERS[tierOf(trader)];
  const stats = statsOf(trader);
  const pnl = trader.pnl[period];

  return (
    <Link
      href={`/t/${trader.pubkey}`}
      className="card card-hover block space-y-4 p-4"
      style={{ "--glow": tier.color } as React.CSSProperties}
    >
      <div className="flex items-start gap-3">
        <PixelAvatar pubkey={trader.pubkey} size={52} ring={tier.color} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between">
            <span className="tick text-xl">{ticker(trader.pubkey)}</span>
            <span className="pixel text-sm text-dim">#{rank}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <TierBadge trader={trader} />
            <span className="pixel text-[11px] text-dim">LVL {levelOf(trader)}</span>
          </div>
        </div>
      </div>

      <div className={`num text-2xl font-semibold ${pnl >= 0 ? "text-up" : "text-down"}`}>{signedUsd(pnl)}</div>

      <div className="space-y-1.5">
        <StatBar label="ATK" value={stats.attack} color="var(--color-down)" />
        <StatBar label="FORM" value={stats.form} color="var(--color-cyan)" />
        <StatBar label="PWR" value={stats.power} color="var(--color-gold)" />
      </div>

      <HypeMeter market={market} />
    </Link>
  );
}
