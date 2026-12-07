"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Trader, Period } from "@/lib/phoenix";
import type { TickrMarket } from "@/lib/markets";
import { useApi } from "@/lib/useApi";
import Podium from "@/components/Podium";
import PlayerCard from "@/components/PlayerCard";
import Championship from "@/components/Championship";

type TradersRes = { period: Period; anchorTime: number; traders: Trader[] };
type MarketsRes = { markets: TickrMarket[] };

const PERIODS: { key: Period; label: string }[] = [
  { key: "day", label: "24H" },
  { key: "week", label: "7D" },
  { key: "month", label: "30D" },
];

const STEPS = [
  { icon: "◉", title: "Pick a player", body: "Real traders from the Phoenix leaderboard." },
  { icon: "▲▼", title: "Back or fade", body: "Will they finish the round in profit?" },
  { icon: "★", title: "Collect loot", body: "Settled from their real PnL. Winners take 1 USDC a share." },
];

export default function Arena() {
  const [period, setPeriod] = useState<Period>("week");
  const [liveOnly, setLiveOnly] = useState(false);
  const traders = useApi<TradersRes>(`/api/traders?period=${period}&limit=40`, 60_000);
  const markets = useApi<MarketsRes>("/api/markets", 20_000);

  const live = useMemo(
    () => new Map((markets.data?.markets ?? []).filter((m) => !m.resolved).map((m) => [m.trader, m])),
    [markets.data],
  );
  const byKey = useMemo(
    () => new Map((traders.data?.traders ?? []).map((t) => [t.pubkey, t])),
    [traders.data],
  );

  const list = traders.data?.traders ?? [];
  const roster = list.slice(3).filter((t) => !liveOnly || live.has(t.pubkey));

  return (
    <div className="space-y-16">
      <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-5">
          <p className="pixel text-sm uppercase tracking-widest text-up">
            ● Live on Phoenix<span className="blink">_</span>
          </p>
          <h1 className="pixel text-5xl leading-[1.05] sm:text-6xl">
            Every trader
            <br />
            gets a <span className="text-up glow-up">ticker.</span>
          </h1>
          <p className="max-w-lg text-lg text-dim">
            Pick a player from the Phoenix leaderboard. Back them if you believe, fade them if you
            don&apos;t. Their real PnL decides who wins.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="#roster" className="btn h-12 bg-up px-6">
              Pick a player
            </a>
            <Link href="/how-it-works" className="btn h-12 border border-line bg-raised px-6 !text-fg">
              How to play
            </Link>
          </div>
        </div>

        <div className="card p-6">
          <div className="mb-5 flex items-center justify-between">
            <span className="pixel text-sm uppercase text-dim">Top of the board</span>
            <PeriodTabs period={period} onChange={setPeriod} />
          </div>
          {list.length >= 3 ? (
            <Podium traders={list} period={period} />
          ) : (
            <div className="h-64 animate-pulse rounded-xl bg-raised" />
          )}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <div key={s.title} className="card flex items-center gap-4 p-4">
            <span className="pixel grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-raised text-lg text-violet">
              {s.icon}
            </span>
            <div>
              <p className="pixel">
                <span className="text-dim">{i + 1}.</span> {s.title}
              </p>
              <p className="text-sm text-dim">{s.body}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <Championship traders={byKey} />
      </section>

      <section id="roster" className="scroll-mt-24 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="pixel text-xs uppercase tracking-widest text-cyan">The roster</span>
            <h2 className="pixel text-3xl">Choose your player</h2>
          </div>
          <div className="flex items-center gap-3">
            <label className="pixel flex cursor-pointer items-center gap-2 text-xs uppercase text-dim">
              <input
                type="checkbox"
                checked={liveOnly}
                onChange={(e) => setLiveOnly(e.target.checked)}
                className="accent-[var(--color-up)]"
              />
              Live markets only
            </label>
            <PeriodTabs period={period} onChange={setPeriod} />
          </div>
        </div>

        {traders.error && <p className="card p-8 text-center text-dim">Couldn&apos;t load players: {traders.error}</p>}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {traders.loading &&
            Array.from({ length: 6 }, (_, i) => <div key={i} className="card h-72 animate-pulse" />)}
          {roster.map((t) => (
            <PlayerCard
              key={t.pubkey}
              trader={t}
              rank={list.indexOf(t) + 1}
              period={period}
              market={live.get(t.pubkey)}
            />
          ))}
        </div>

        {liveOnly && roster.length === 0 && traders.data && (
          <p className="card p-8 text-center text-dim">No live markets in this list right now.</p>
        )}

        {traders.data && (
          <p className="text-xs text-dim">
            Phoenix snapshot {new Date(traders.data.anchorTime * 1000).toLocaleString()}. Accounts under
            $1,000 are hidden.
          </p>
        )}
      </section>
    </div>
  );
}

function PeriodTabs({ period, onChange }: { period: Period; onChange: (p: Period) => void }) {
  return (
    <div className="flex rounded-lg border border-line p-0.5">
      {PERIODS.map((p) => (
        <button
          key={p.key}
          onClick={() => onChange(p.key)}
          className={`pixel rounded-md px-2.5 py-1 text-xs ${period === p.key ? "bg-violet text-bg" : "text-dim hover:text-fg"}`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
