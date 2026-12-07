"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { AnchorProvider } from "@anchor-lang/core";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { PmAmmClient, type MarketAccount, type SwapDirection } from "@pm-amm/sdk";
import { COLLATERAL_MINT, COLLATERAL_SYMBOL, PM_AMM_PROGRAM_ID, explorerTx } from "@/lib/config";
import { readClient } from "@/lib/markets";
import { quote, withSlippage, poolAt } from "@/lib/curve";
import { tokenBalance } from "@/lib/positions";
import { cents } from "@/lib/format";
import Confetti from "./Confetti";

type Side = "yes" | "no";
type Holdings = { yes: number; no: number; traderYes: number };

// Anything with a pm-AMM binary market behind it: a single trader market or
// one leg of the weekly championship.
export type Tradable = {
  address: string;
  trader: string;
  yesPrice: number;
  winner: "yes" | "no" | null;
};

const PRESETS = [5, 25, 100];

export default function TradePanel({
  market,
  question,
  yesLabel = "Back",
  noLabel = "Fade",
  onTraded,
}: {
  market: Tradable;
  question: string;
  yesLabel?: string;
  noLabel?: string;
  onTraded?: () => void;
}) {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const { setVisible } = useWalletModal();

  const pda = useMemo(() => new PublicKey(market.address), [market.address]);
  const reader = useMemo(() => readClient(connection), [connection]);

  const [account, setAccount] = useState<MarketAccount | null>(null);
  const [held, setHeld] = useState<Holdings>({ yes: 0, no: 0, traderYes: 0 });
  const [side, setSide] = useState<Side>("yes");
  const [amount, setAmount] = useState("25");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; sig?: string } | null>(null);
  const [burst, setBurst] = useState(0);

  const refresh = useCallback(async () => {
    const acc = await reader.fetchMarket(pda);
    setAccount(acc);
    if (!acc) return;
    const [yes, no, traderYes] = await Promise.all([
      wallet ? tokenBalance(connection, wallet.publicKey, acc.yesMint) : 0,
      wallet ? tokenBalance(connection, wallet.publicKey, acc.noMint) : 0,
      tokenBalance(connection, new PublicKey(market.trader), acc.yesMint),
    ]);
    setHeld({ yes, no, traderYes });
  }, [reader, pda, connection, wallet, market.trader]);

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  const isTrader = wallet?.publicKey.toBase58() === market.trader;
  const open = account && !account.resolved && poolAt(account).secondsLeft > 0;
  const yesPrice = account ? poolAt(account).yesPrice : market.yesPrice;
  const winner = account?.resolved ? (account.winningSide === 1 ? "yes" : "no") : market.winner;

  const raw = Math.floor((Number(amount) || 0) * 1e6);
  const dir: SwapDirection = side === "yes" ? "usdcToYes" : "usdcToNo";
  const q = useMemo(() => {
    if (!open || !account || raw <= 0) return null;
    try {
      return quote(account, dir, raw);
    } catch {
      return null;
    }
  }, [open, account, dir, raw]);

  function signer() {
    if (!wallet) throw new Error("Connect a wallet first");
    const provider = new AnchorProvider(connection, wallet, { commitment: "confirmed" });
    return PmAmmClient.fromProvider(provider, PM_AMM_PROGRAM_ID, COLLATERAL_MINT);
  }

  async function act(label: string, fn: (c: PmAmmClient) => Promise<string>, celebrate = true) {
    if (!wallet) return setVisible(true);
    setBusy(true);
    setMsg(null);
    try {
      const sig = await fn(signer());
      setMsg({ ok: true, text: label, sig });
      if (celebrate) setBurst((b) => b + 1);
      await refresh();
      onTraded?.();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message.split("\n")[0] });
    } finally {
      setBusy(false);
    }
  }

  const buy = () => {
    if (!wallet) return setVisible(true);
    if (!q) return;
    const label = side === "yes" ? `${yesLabel}ed! +${(q.out / 1e6).toFixed(2)} YES` : `${noLabel}d! +${(q.out / 1e6).toFixed(2)} NO`;
    act(label, (c) => c.send.swap(pda, dir, raw, withSlippage(q.out)));
  };

  const sell = (s: Side) => {
    const units = Math.floor((s === "yes" ? held.yes : held.no) * 1e6);
    if (!account || units <= 0) return;
    const d: SwapDirection = s === "yes" ? "yesToUsdc" : "noToUsdc";
    const out = quote(account, d, units).out;
    act("Cashed out", (c) => c.send.swap(pda, d, units, withSlippage(out)), false);
  };

  const won = winner && ((winner === "yes" && held.yes > 0) || (winner === "no" && held.no > 0));

  return (
    <div className="card relative space-y-5 p-5">
      {burst > 0 && <Confetti key={burst} />}

      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-dim">{question}</p>
          <p className="tick mt-1 text-3xl">
            {winner ? (
              <span className={winner === "yes" ? "text-up glow-up" : "text-down"}>
                {winner === "yes" ? "YES WON" : "NO WON"}
              </span>
            ) : (
              <>
                <span className="text-up">{cents(yesPrice)}</span>
                <span className="text-dim"> / </span>
                <span className="text-down">{cents(1 - yesPrice)}</span>
              </>
            )}
          </p>
        </div>
        <div className="text-right">
          <p className="pixel text-[11px] uppercase text-dim">Skin in game</p>
          <p className={`num mt-1 text-sm ${held.traderYes > 0 ? "text-gold glow-gold" : "text-dim"}`}>
            {held.traderYes > 0 ? `${held.traderYes.toFixed(2)} YES` : "none yet"}
          </p>
        </div>
      </div>

      {open && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <SideButton active={side === "yes"} onClick={() => setSide("yes")} tone="up">
              ▲ {yesLabel} {cents(yesPrice)}
            </SideButton>
            <SideButton active={side === "no"} onClick={() => setSide("no")} tone="down">
              ▼ {noLabel} {cents(1 - yesPrice)}
            </SideButton>
          </div>

          <div>
            <div className="flex items-center rounded-xl border border-line bg-bg px-3 focus-within:border-violet">
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                inputMode="decimal"
                aria-label="Stake"
                className="num h-12 w-full bg-transparent text-xl outline-none"
              />
              <span className="pixel text-sm text-dim">{COLLATERAL_SYMBOL}</span>
            </div>
            <div className="mt-2 flex gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  onClick={() => setAmount(String(p))}
                  className={`pixel rounded-md border px-2.5 py-1 text-xs ${
                    amount === String(p) ? "border-violet text-violet" : "border-line text-dim hover:text-fg"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {q && (
            <div className="rounded-xl border border-line bg-bg/60 p-3">
              <div className="flex items-baseline justify-between">
                <span className="pixel text-xs uppercase text-dim">Win</span>
                <span className="num text-2xl font-semibold text-gold glow-gold">
                  {(q.out / 1e6).toFixed(2)} {COLLATERAL_SYMBOL}
                </span>
              </div>
              <div className="num mt-1 flex justify-between text-xs text-dim">
                <span>
                  {(q.out / 1e6).toFixed(2)} {side.toUpperCase()} at {cents(raw / q.out)}
                </span>
                <span>{((q.out / raw - 1) * 100).toFixed(0)}% upside</span>
              </div>
            </div>
          )}

          <button
            onClick={buy}
            disabled={busy || (!!wallet && !q)}
            className={`btn h-12 w-full ${side === "yes" ? "bg-up" : "bg-down"}`}
          >
            {!wallet
              ? "Connect to play"
              : busy
                ? "Confirming…"
                : isTrader && side === "yes"
                  ? "Back yourself"
                  : side === "yes"
                    ? yesLabel
                    : noLabel}
          </button>
          {isTrader && (
            <p className="text-xs text-gold">This is your account. Backing yourself shows publicly as skin in the game.</p>
          )}
        </>
      )}

      {wallet && (held.yes > 0 || held.no > 0) && (
        <div className="space-y-2 border-t border-line pt-4 text-sm">
          <p className="pixel text-[11px] uppercase text-dim">Your hand</p>
          {held.yes > 0 && <Position label="YES" amount={held.yes} onSell={open ? () => sell("yes") : undefined} busy={busy} />}
          {held.no > 0 && <Position label="NO" amount={held.no} onSell={open ? () => sell("no") : undefined} busy={busy} />}
          {won && (
            <button onClick={() => act("Winnings claimed", (c) => c.send.claimWinnings(pda))} disabled={busy} className="btn h-11 w-full bg-gold">
              Claim loot
            </button>
          )}
        </div>
      )}

      {msg && (
        <p className={`pop text-sm ${msg.ok ? "text-up" : "text-down"}`}>
          <span className="pixel">{msg.text}</span>
          {msg.sig && (
            <>
              {" · "}
              <a href={explorerTx(msg.sig)} target="_blank" rel="noreferrer" className="underline">
                view tx
              </a>
            </>
          )}
        </p>
      )}
    </div>
  );
}

function SideButton(props: { active: boolean; onClick: () => void; tone: "up" | "down"; children: React.ReactNode }) {
  const on = props.tone === "up" ? "border-up bg-up/15 text-up" : "border-down bg-down/15 text-down";
  return (
    <button
      onClick={props.onClick}
      className={`tick h-12 rounded-xl border-2 text-sm uppercase transition-colors ${props.active ? on : "border-line text-dim hover:text-fg"}`}
    >
      {props.children}
    </button>
  );
}

function Position(props: { label: string; amount: number; onSell?: () => void; busy: boolean }) {
  return (
    <div className="num flex items-center justify-between">
      <span>
        {props.amount.toFixed(2)} {props.label}
      </span>
      {props.onSell && (
        <button onClick={props.onSell} disabled={props.busy} className="pixel text-xs uppercase text-dim underline hover:text-fg">
          cash out
        </button>
      )}
    </div>
  );
}
