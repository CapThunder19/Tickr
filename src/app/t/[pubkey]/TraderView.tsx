"use client";

import { useParams } from "next/navigation";
import type { PnlPoint, Trader } from "@/lib/phoenix";
import type { TickrMarket } from "@/lib/markets";
import { useApi } from "@/lib/useApi";
import { explorerAccount } from "@/lib/config";
import { cents, shortKey, signedUsd, ticker, usd } from "@/lib/format";
import PnlChart from "@/components/PnlChart";
import TradePanel from "@/components/TradePanel";

type TraderRes = { trader: Trader; history: PnlPoint[] };
type MarketsRes = { markets: TickrMarket[] };

export default function TraderView() {
  const { pubkey } = useParams<{ pubkey: string }>();
  const info = useApi<TraderRes>(`/api/trader/${pubkey}`, 120_000);
  const markets = useApi<MarketsRes>("/api/markets", 20_000);

  const mine = (markets.data?.markets ?? []).filter((m) => m.trader === pubkey);
  const live = mine.find((m) => !m.resolved);
  const past = mine.filter((m) => m.resolved);

  if (info.error) {
    return <p className="py-20 text-center text-dim">{info.error}</p>;
  }

  const t = info.data?.trader;

  return (
    <div className="space-y-10">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="num text-4xl font-semibold tracking-tight">{ticker(pubkey)}</h1>
          <a
            href={explorerAccount(pubkey)}
            target="_blank"
            rel="noreferrer"
            className="num text-sm text-dim hover:text-fg"
          >
            {shortKey(pubkey)} ↗
          </a>
        </div>
        {t && (
          <dl className="grid grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-5">
            <Stat label="Equity" value={usd(t.accountValue, true)} />
            <Stat label="24h" value={signedUsd(t.pnl.day)} tone={t.pnl.day} />
            <Stat label="7d" value={signedUsd(t.pnl.week)} tone={t.pnl.week} />
            <Stat label="30d" value={signedUsd(t.pnl.month)} tone={t.pnl.month} />
            <Stat label="Lifetime" value={signedUsd(t.pnl.lifetime)} tone={t.pnl.lifetime} />
          </dl>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="rounded-xl border border-line bg-panel p-5">
            {info.data ? (
              <PnlChart points={info.data.history} />
            ) : (
              <div className="h-[200px] animate-pulse rounded bg-raised" />
            )}
          </div>

          {live && t && (
            <div className="rounded-xl border border-line bg-panel p-5 text-sm">
              <p className="mb-3 text-xs uppercase tracking-wider text-dim">Market terms</p>
              <ul className="space-y-1.5 text-dim">
                <li>
                  PnL when the market opened:{" "}
                  <span className="num text-fg">{usd(live.openPnl)}</span>
                </li>
                <li>
                  PnL now: <span className="num text-fg">{usd(t.pnl.lifetime)}</span>{" "}
                  <span className={`num ${t.pnl.lifetime >= live.openPnl ? "text-up" : "text-down"}`}>
                    ({signedUsd(t.pnl.lifetime - live.openPnl, false)})
                  </span>
                </li>
                <li>
                  Closes <span className="text-fg">{new Date(live.endTs * 1000).toLocaleString()}</span>.
                  YES wins if PnL is higher than at open, using Phoenix&apos;s published figure
                  (net of fees and funding).
                </li>
              </ul>
            </div>
          )}

          {past.length > 0 && (
            <div className="rounded-xl border border-line bg-panel p-5">
              <p className="mb-3 text-xs uppercase tracking-wider text-dim">Settled markets</p>
              <ul className="divide-y divide-line text-sm">
                {past.map((m) => (
                  <li key={m.address} className="flex justify-between py-2">
                    <span className="text-dim">{new Date(m.endTs * 1000).toLocaleDateString()}</span>
                    <span className={`num font-medium ${m.winner === "yes" ? "text-up" : "text-down"}`}>
                      {m.winner === "yes" ? "In profit" : "Not in profit"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <aside>
          {live ? (
            <TradePanel market={live} onTraded={markets.reload} />
          ) : (
            <div className="rounded-xl border border-dashed border-line p-6 text-sm text-dim">
              {markets.loading
                ? "Loading markets…"
                : "No open market for this trader right now. New markets open daily for the top of the league."}
            </div>
          )}
          {live && (
            <p className="num mt-3 text-center text-xs text-dim">
              Crowd says {cents(live.yesPrice)} this trader ends up in profit
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: number }) {
  const color = tone === undefined ? "" : tone >= 0 ? "text-up" : "text-down";
  return (
    <div>
      <dt className="text-xs text-dim">{label}</dt>
      <dd className={`num text-lg ${color}`}>{value}</dd>
    </div>
  );
}
