"use client";

import { useState } from "react";
import type { League } from "@/lib/league";
import type { Trader } from "@/lib/phoenix";
import { useApi } from "@/lib/useApi";
import { pct, signedUsd, ticker, timeLeft } from "@/lib/format";
import PixelAvatar from "./PixelAvatar";
import TradePanel from "./TradePanel";

type LeagueRes = { current: League | null; past: League[] };

export default function Championship({ traders }: { traders: Map<string, Trader> }) {
  const { data, reload } = useApi<LeagueRes>("/api/league", 20_000);
  const [picked, setPicked] = useState<string | null>(null);

  const league = data?.current;

  if (!league) {
    const last = data?.past[0];
    const champ = last?.legs.find((l) => l.index === last.winningLeg);
    return (
      <div className="card flex flex-col items-center gap-3 p-8 text-center">
        <span className="pixel text-xs uppercase tracking-widest text-violet">Weekly Championship</span>
        <p className="pixel text-2xl">
          Next season starts soon<span className="blink">_</span>
        </p>
        {champ && (
          <p className="text-sm text-dim">
            Last champion: <span className="tick text-gold">{ticker(champ.trader)}</span>
          </p>
        )}
      </div>
    );
  }

  const leg = league.legs.find((l) => l.address === picked) ?? null;
  const totalOdds = league.legs.reduce((s, l) => s + l.yesPrice, 0) || 1;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="card p-5">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <span className="pixel text-xs uppercase tracking-widest text-violet">Weekly Championship</span>
            <h3 className="pixel text-2xl">Who wins the week?</h3>
          </div>
          <span className="pixel rounded-md border border-line px-2 py-1 text-xs text-dim">
            ⏱ {timeLeft(league.endTs)}
          </span>
        </div>

        <ul className="space-y-2">
          {league.legs.map((l, i) => {
            const chance = l.yesPrice / totalOdds;
            const now = traders.get(l.trader)?.pnl.lifetime;
            const gain = now === undefined ? null : now - l.openPnl;
            const active = picked === l.address;
            return (
              <li key={l.address}>
                <button
                  onClick={() => setPicked(active ? null : l.address)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                    active ? "border-violet bg-violet/10" : "border-line hover:border-violet/50"
                  }`}
                >
                  <span className="pixel w-5 text-center text-sm text-dim">{i + 1}</span>
                  <PixelAvatar pubkey={l.trader} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between">
                      <span className="tick">{ticker(l.trader)}</span>
                      {gain !== null && (
                        <span className={`num text-xs ${gain >= 0 ? "text-up" : "text-down"}`}>
                          {signedUsd(gain)} this week
                        </span>
                      )}
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-sm bg-bg">
                      <div
                        className="h-full rounded-sm bg-gradient-to-r from-violet to-cyan"
                        style={{ width: `${Math.max(chance * 100, 2)}%` }}
                      />
                    </div>
                  </div>
                  <span className="tick w-12 text-right text-gold">{pct(chance)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-dim">
          One winner: the player whose Phoenix PnL grows the most before the timer runs out. Each
          bar is a pm-AMM market on that player.
        </p>
      </div>

      <aside>
        {leg ? (
          <TradePanel
            key={leg.address}
            market={{ address: leg.address, trader: leg.trader, yesPrice: leg.yesPrice, winner: null }}
            question={`Will ${ticker(leg.trader)} win the week?`}
            yesLabel="Pick"
            noLabel="Fade"
            onTraded={reload}
          />
        ) : (
          <div className="card grid min-h-48 place-items-center border-dashed p-6 text-center lg:sticky lg:top-24">
            <p className="pixel text-dim">
              ◀ Pick a player
              <br />
              to place your bet
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
