"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { AnchorProvider } from "@anchor-lang/core";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { PmAmmClient, type MarketAccount, type SwapDirection } from "@pm-amm/sdk";
import { COLLATERAL_MINT, COLLATERAL_SYMBOL, PM_AMM_PROGRAM_ID, explorerTx } from "@/lib/config";
import { readClient, type TickrMarket } from "@/lib/markets";
import { quote, withSlippage, poolAt } from "@/lib/curve";
import { tokenBalance } from "@/lib/positions";
import { cents, ticker } from "@/lib/format";

type Side = "yes" | "no";
type Holdings = { yes: number; no: number; traderYes: number };

const PRESETS = [5, 25, 100];

export default function TradePanel({ market, onTraded }: { market: TickrMarket; onTraded?: () => void }) {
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

  const refresh = useCallback(async () => {
    const acc = await reader.fetchMarket(pda);
    setAccount(acc);
    if (!acc) return;
    const trader = new PublicKey(market.trader);
    const [yes, no, traderYes] = await Promise.all([
      wallet ? tokenBalance(connection, wallet.publicKey, acc.yesMint) : 0,
      wallet ? tokenBalance(connection, wallet.publicKey, acc.noMint) : 0,
      tokenBalance(connection, trader, acc.yesMint),
    ]);
    setHeld({ yes, no, traderYes });
  }, [reader, pda, connection, wallet, market.trader]);

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  const isTrader = wallet?.publicKey.toBase58() === market.trader;
  const open = account && !account.resolved && poolAt(account).secondsLeft > 0;
  const yesPrice = account ? poolAt(account).yesPrice : market.yesPrice;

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

  async function act(label: string, fn: (c: PmAmmClient) => Promise<string>) {
    if (!wallet) return setVisible(true);
    setBusy(true);
    setMsg(null);
    try {
      const sig = await fn(signer());
      setMsg({ ok: true, text: label, sig });
      await refresh();
      onTraded?.();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message.split("\n")[0] });
    } finally {
      setBusy(false);
    }
  }

  const buy = () =>
    q && act(side === "yes" ? "Backed" : "Faded", (c) => c.send.swap(pda, dir, raw, withSlippage(q.out)));

  const sell = (s: Side) => {
    const units = Math.floor((s === "yes" ? held.yes : held.no) * 1e6);
    if (!account || units <= 0) return;
    const d: SwapDirection = s === "yes" ? "yesToUsdc" : "noToUsdc";
    const out = quote(account, d, units).out;
    act("Sold", (c) => c.send.swap(pda, d, units, withSlippage(out)));
  };

  const won = account?.resolved && ((market.winner === "yes" && held.yes > 0) || (market.winner === "no" && held.no > 0));

  return (
    <div className="space-y-5 rounded-xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-dim">Will {ticker(market.trader)} be in profit?</p>
          <p className="num mt-1 text-3xl font-semibold">
            {account?.resolved ? (market.winner === "yes" ? "Settled YES" : "Settled NO") : `${cents(yesPrice)} YES`}
          </p>
        </div>
        <div className="text-right text-xs text-dim">
          <p>Trader&apos;s own stake</p>
          <p className={`num mt-1 text-base ${held.traderYes > 0 ? "text-up" : "text-dim"}`}>
            {held.traderYes > 0 ? `${held.traderYes.toFixed(2)} YES` : "none yet"}
          </p>
        </div>
      </div>

      {open && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <SideButton active={side === "yes"} onClick={() => setSide("yes")} tone="up">
              Back · {cents(yesPrice)}
            </SideButton>
            <SideButton active={side === "no"} onClick={() => setSide("no")} tone="down">
              Fade · {cents(1 - yesPrice)}
            </SideButton>
          </div>

          <div>
            <div className="flex items-center rounded-lg border border-line bg-bg px-3">
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                inputMode="decimal"
                className="num h-11 w-full bg-transparent text-lg outline-none"
              />
              <span className="text-sm text-dim">{COLLATERAL_SYMBOL}</span>
            </div>
            <div className="mt-2 flex gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  onClick={() => setAmount(String(p))}
                  className="num rounded-md border border-line px-2 py-1 text-xs text-dim hover:text-fg"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {q && (
            <dl className="num space-y-1 text-sm">
              <Row label="You get" value={`${(q.out / 1e6).toFixed(2)} ${side.toUpperCase()}`} />
              <Row label="Avg price" value={cents(raw / q.out)} />
              <Row label="Pays if right" value={`${(q.out / 1e6).toFixed(2)} ${COLLATERAL_SYMBOL}`} />
              <Row label="Fee" value={`${(q.fee / 1e6).toFixed(2)} ${COLLATERAL_SYMBOL}`} />
            </dl>
          )}

          <button
            onClick={buy}
            disabled={busy || (!!wallet && !q)}
            className={`h-11 w-full rounded-lg font-semibold text-black disabled:opacity-40 ${side === "yes" ? "bg-up" : "bg-down"}`}
          >
            {!wallet ? "Connect wallet" : busy ? "Confirming…" : isTrader && side === "yes" ? "Back yourself" : side === "yes" ? "Back" : "Fade"}
          </button>
          {isTrader && (
            <p className="text-xs text-dim">
              This is your account. Backing yourself shows up publicly as your own stake.
            </p>
          )}
        </>
      )}

      {wallet && (held.yes > 0 || held.no > 0) && (
        <div className="space-y-2 border-t border-line pt-4 text-sm">
          <p className="text-xs uppercase tracking-wider text-dim">Your position</p>
          {held.yes > 0 && (
            <Position label="YES" amount={held.yes} onSell={open ? () => sell("yes") : undefined} busy={busy} />
          )}
          {held.no > 0 && (
            <Position label="NO" amount={held.no} onSell={open ? () => sell("no") : undefined} busy={busy} />
          )}
          {won && (
            <button
              onClick={() => act("Claimed", (c) => c.send.claimWinnings(pda))}
              disabled={busy}
              className="h-10 w-full rounded-lg bg-up font-semibold text-black disabled:opacity-40"
            >
              Claim winnings
            </button>
          )}
        </div>
      )}

      {msg && (
        <p className={`text-sm ${msg.ok ? "text-up" : "text-down"}`}>
          {msg.text}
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
  const on = props.tone === "up" ? "border-up bg-up/10 text-up" : "border-down bg-down/10 text-down";
  return (
    <button
      onClick={props.onClick}
      className={`num h-11 rounded-lg border text-sm font-medium ${props.active ? on : "border-line text-dim hover:text-fg"}`}
    >
      {props.children}
    </button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-dim">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Position(props: { label: string; amount: number; onSell?: () => void; busy: boolean }) {
  return (
    <div className="num flex items-center justify-between">
      <span>
        {props.amount.toFixed(2)} {props.label}
      </span>
      {props.onSell && (
        <button onClick={props.onSell} disabled={props.busy} className="text-xs text-dim underline hover:text-fg">
          sell
        </button>
      )}
    </div>
  );
}
