"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import type { PnlPoint, Trader } from "@/lib/phoenix";
import type { TickrMarket } from "@/lib/markets";
import { useApi } from "@/lib/useApi";
import { explorerAccount } from "@/lib/config";
import { TIERS, levelOf, statsOf, tierOf } from "@/lib/game";
import { shortKey, signedUsd, ticker, timeLeft, usd } from "@/lib/format";
import PnlChart from "@/components/PnlChart";
import TradePanel from "@/components/TradePanel";
import PixelAvatar from "@/components/PixelAvatar";
import { StatBar, TierBadge } from "@/components/PlayerCard";

type TraderRes = { trader: Trader; history: PnlPoint[] };
type MarketsRes = { markets: TickrMarket[] };

// Days in a row, counting back from today, where total PnL went up.
function greenStreak(points: PnlPoint[]) {
  let streak = 0;
  for (let i = points.length - 1; i > 0; i--) {
    const now = points[i].realized + points[i].unrealized;
    const before = points[i - 1].realized + points[i - 1].unrealized;
    if (now > before) streak++;
    else break;
  }
  return streak;
}

export default function TraderView() {
  const { pubkey } = useParams<{ pubkey: string }>();
  const info = useApi<TraderRes>(`/api/trader/${pubkey}`, 120_000);
  const markets = useApi<MarketsRes>("/api/markets", 20_000);
  const [copied, setCopied] = useState(false);

  const mine = (markets.data?.markets ?? []).filter((m) => m.trader === pubkey);
  const live = mine.find((m) => !m.resolved);
  const past = mine.filter((m) => m.resolved);
  const wins = past.filter((m) => m.winner === "yes").length;

  if (info.error) {
    return (
      <div className="card mx-auto max-w-md p-10 text-center">
        <p className="pixel text-2xl text-down">Player not found</p>
        <p className="mt-2 text-sm text-dim">{info.error}</p>
      </div>
    );
  }

  const t = info.data?.trader;
  const tier = t ? TIERS[tierOf(t)] : null;
  const stats = t ? statsOf(t) : null;
  const streak = info.data ? greenStreak(info.data.history) : 0;

  async function share() {
    await navigator.clipboard.writeText(`${window.location.origin}/t/${pubkey}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-8">
      <section className="card flex flex-wrap items-center gap-6 p-6" style={{ borderColor: tier ? `${tier.color}55` : undefined }}>
        <div className="float">
          <PixelAvatar pubkey={pubkey} size={104} ring={tier?.color} />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="pixel text-5xl">{ticker(pubkey)}</h1>
            {t && <TierBadge trader={t} />}
            {t && <span className="pixel text-sm text-dim">LVL {levelOf(t)}</span>}
          </div>
          <a href={explorerAccount(pubkey)} target="_blank" rel="noreferrer" className="num text-sm text-dim hover:text-fg">
            {shortKey(pubkey)} ↗
          </a>
          <div className="flex flex-wrap gap-2 pt-1">
            {streak >= 2 && (
              <span className="pixel rounded-md bg-gold/15 px-2 py-1 text-xs text-gold">🔥 {streak}-day green streak</span>
            )}
            {past.length > 0 && (
              <span className="pixel rounded-md bg-raised px-2 py-1 text-xs text-dim">
                Record {wins}W – {past.length - wins}L
              </span>
            )}
            <button onClick={share} className="pixel rounded-md border border-line px-2 py-1 text-xs uppercase text-dim hover:text-fg">
              {copied ? "Link copied ✓" : "Share Blink"}
            </button>
          </div>
        </div>
        {stats && (
          <div className="w-full space-y-2 sm:w-64">
            <StatBar label="ATK" value={stats.attack} color="var(--color-down)" />
            <StatBar label="FORM" value={stats.form} color="var(--color-cyan)" />
            <StatBar label="PWR" value={stats.power} color="var(--color-gold)" />
          </div>
        )}
      </section>

      {t && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="Equity" value={usd(t.accountValue, true)} />
          <Stat label="24H" value={signedUsd(t.pnl.day)} tone={t.pnl.day} />
          <Stat label="7D" value={signedUsd(t.pnl.week)} tone={t.pnl.week} />
          <Stat label="30D" value={signedUsd(t.pnl.month)} tone={t.pnl.month} />
          <Stat label="All time" value={signedUsd(t.pnl.lifetime)} tone={t.pnl.lifetime} />
        </dl>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="card p-5">
            {info.data ? <PnlChart points={info.data.history} /> : <div className="h-[200px] animate-pulse rounded bg-raised" />}
          </div>

          {live && t && (
            <div className="card p-5 text-sm">
              <p className="pixel mb-3 text-xs uppercase text-dim">Round rules</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Rule label="PnL at start" value={usd(live.openPnl)} />
                <Rule
                  label="PnL now"
                  value={`${signedUsd(t.pnl.lifetime - live.openPnl, false)}`}
                  tone={t.pnl.lifetime - live.openPnl}
                />
                <Rule label="Time left" value={timeLeft(live.endTs)} />
              </div>
              <p className="mt-3 text-dim">
                YES wins if this player&apos;s Phoenix PnL is higher at the final whistle than at the
                start. Fees and funding count; deposits don&apos;t.
              </p>
            </div>
          )}

          <div className="card p-5">
            <p className="pixel mb-3 text-xs uppercase text-dim">Match history</p>
            {past.length === 0 ? (
              <p className="text-sm text-dim">No finished rounds yet.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {past.map((m) => (
                  <li
                    key={m.address}
                    title={new Date(m.endTs * 1000).toLocaleString()}
                    className={`pixel grid h-10 w-10 place-items-center rounded-lg text-sm ${
                      m.winner === "yes" ? "bg-up/15 text-up" : "bg-down/15 text-down"
                    }`}
                  >
                    {m.winner === "yes" ? "W" : "L"}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <aside className="space-y-3">
          {live ? (
            <TradePanel market={live} question={`Will ${ticker(pubkey)} finish green?`} onTraded={markets.reload} />
          ) : (
            <div className="card border-dashed p-8 text-center">
              <p className="pixel text-xl">No round live</p>
              <p className="mt-2 text-sm text-dim">
                {markets.loading ? "Checking the arena…" : "New rounds open daily for the top of the board."}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: number }) {
  const color = tone === undefined ? "" : tone >= 0 ? "text-up" : "text-down";
  return (
    <div className="card p-3">
      <dt className="pixel text-[11px] uppercase text-dim">{label}</dt>
      <dd className={`num mt-1 text-lg font-semibold ${color}`}>{value}</dd>
    </div>
  );
}

function Rule({ label, value, tone }: { label: string; value: string; tone?: number }) {
  const color = tone === undefined ? "text-fg" : tone >= 0 ? "text-up" : "text-down";
  return (
    <div className="rounded-lg bg-bg/60 p-3">
      <p className="pixel text-[11px] uppercase text-dim">{label}</p>
      <p className={`num mt-1 text-base ${color}`}>{value}</p>
    </div>
  );
}
