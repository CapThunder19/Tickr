"use client";

import Link from "next/link";
import { useState } from "react";
import type { Trader, Period } from "@/lib/phoenix";
import type { TickrMarket } from "@/lib/markets";
import { useApi } from "@/lib/useApi";
import { cents, pct, shortKey, signedUsd, ticker, timeLeft, usd } from "@/lib/format";

type TradersRes = { period: Period; anchorTime: number; traders: Trader[] };
type MarketsRes = { markets: TickrMarket[] };

const PERIODS: { key: Period; label: string }[] = [
  { key: "day", label: "24h" },
  { key: "week", label: "7d" },
  { key: "month", label: "30d" },
];

export default function League() {
  const [period, setPeriod] = useState<Period>("week");
  const traders = useApi<TradersRes>(`/api/traders?period=${period}&limit=30`, 60_000);
  const markets = useApi<MarketsRes>("/api/markets", 20_000);

  const openByTrader = new Map(
    (markets.data?.markets ?? []).filter((m) => !m.resolved).map((m) => [m.trader, m]),
  );

  return (
    <div className="space-y-12">
      <section className="max-w-2xl space-y-4">
        <p className="font-mono text-xs uppercase tracking-widest text-up">Live on Phoenix</p>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Every trader gets a ticker.
        </h1>
        <p className="text-lg text-dim">
          Each market asks one question: will this Phoenix trader be in profit when it closes? Back
          the ones you believe in, fade the ones you don&apos;t. Settled from Phoenix PnL, priced by
          the pm-AMM.
        </p>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <h2 className="text-xl font-semibold">League</h2>
          <div className="flex rounded-lg border border-line p-0.5 text-sm">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={`rounded-md px-3 py-1 ${period === p.key ? "bg-raised text-fg" : "text-dim hover:text-fg"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-line bg-panel">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-dim">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-medium">#</th>
                <th className="px-4 py-3 font-medium">Trader</th>
                <th className="px-4 py-3 text-right font-medium">Equity</th>
                <th className="px-4 py-3 text-right font-medium">PnL</th>
                <th className="px-4 py-3 text-right font-medium">ROI</th>
                <th className="px-4 py-3 text-right font-medium">In profit?</th>
              </tr>
            </thead>
            <tbody>
              {traders.loading && <Placeholder text="Loading Phoenix leaderboard…" />}
              {traders.error && <Placeholder text={`Couldn't load traders: ${traders.error}`} />}
              {traders.data?.traders.map((t, i) => {
                const m = openByTrader.get(t.pubkey);
                const pnl = t.pnl[period];
                return (
                  <tr key={t.pubkey} className="border-b border-line/60 last:border-0 hover:bg-raised/60">
                    <td className="num px-4 py-3 text-dim">{i + 1}</td>
                    <td className="px-4 py-3">
                      <Link href={`/t/${t.pubkey}`} className="group flex items-baseline gap-2">
                        <span className="num font-semibold group-hover:text-up">{ticker(t.pubkey)}</span>
                        <span className="num text-xs text-dim">{shortKey(t.pubkey)}</span>
                      </Link>
                    </td>
                    <td className="num px-4 py-3 text-right">{usd(t.accountValue, true)}</td>
                    <td className={`num px-4 py-3 text-right ${pnl >= 0 ? "text-up" : "text-down"}`}>
                      {signedUsd(pnl)}
                    </td>
                    <td className={`num px-4 py-3 text-right ${t.roi[period] >= 0 ? "text-up" : "text-down"}`}>
                      {pct(t.roi[period], 1)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {m ? (
                        <Link
                          href={`/t/${t.pubkey}`}
                          className="num inline-flex items-center gap-2 rounded-md border border-up/40 bg-up/10 px-2 py-1 text-up hover:bg-up/20"
                        >
                          YES {cents(m.yesPrice)}
                          <span className="text-[10px] text-dim">{timeLeft(m.endTs)}</span>
                        </Link>
                      ) : (
                        <span className="text-xs text-dim">no market</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {traders.data && (
          <p className="text-xs text-dim">
            Phoenix snapshot {new Date(traders.data.anchorTime * 1000).toLocaleString()}. Accounts
            under $1,000 are hidden.
          </p>
        )}
      </section>
    </div>
  );
}

function Placeholder({ text }: { text: string }) {
  return (
    <tr>
      <td colSpan={6} className="px-4 py-10 text-center text-dim">
        {text}
      </td>
    </tr>
  );
}
