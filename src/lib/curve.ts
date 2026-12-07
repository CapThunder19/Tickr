import type { MarketAccount, SwapDirection } from "@pm-amm/sdk";
import { capitalPhi, i80f48ToNumber, phi } from "@pm-amm/sdk/math";

// Off-chain mirror of the pm-AMM swap math, used for live prices and quotes.
// Adapted from the reference helpers published by the pm-AMM team (MIT).
//
// The program stores reserves as of the last accrual and decays liquidity as
// L_eff = L0 * sqrt(T - t), so reserves have to be rescaled to "now" before
// quoting or the quote over-promises and the swap fails its slippage check.

const FEE_BPS = 200;
const Z_CLAMP = 5.9;

export type Pool = {
  x: number;
  y: number;
  L: number;
  yesPrice: number;
  secondsLeft: number;
};

const now = () => Math.floor(Date.now() / 1000);

export function poolAt(m: MarketAccount, t = now()): Pool {
  const end = m.endTs.toNumber();
  const l0 = i80f48ToNumber(m.lZero);
  const L = l0 * Math.sqrt(Math.max(end - t, 1));
  const lLast = l0 * Math.sqrt(Math.max(end - m.lastAccrualTs.toNumber(), 1));
  const k = lLast > 0 ? L / lLast : 0;
  const x = i80f48ToNumber(m.reserveYes) * k;
  const y = i80f48ToNumber(m.reserveNo) * k;

  let yesPrice = L > 0 ? capitalPhi((y - x) / L) : 0.5;
  if (m.winningSide === 1) yesPrice = 1;
  if (m.winningSide === 2) yesPrice = 0;

  return { x, y, L, yesPrice, secondsLeft: Math.max(end - t, 0) };
}

// Curve: x = L(uΦ(u) + φ(u) - u), y = L(uΦ(u) + φ(u)), with u = (y - x) / L.
const g = (u: number) => u * capitalPhi(u) + phi(u);

function bisect(f: (u: number) => number, target: number, rising: boolean) {
  let lo = -40;
  let hi = 40;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const below = f(mid) < target;
    if (below === rising) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const xGivenY = (y: number, L: number) => y - L * bisect(g, y / L, true);
const yGivenX = (x: number, L: number) => x + L * bisect((u) => g(u) - u, x / L, false);
const clamp = (z: number) => Math.max(-Z_CLAMP, Math.min(Z_CLAMP, z));

function grossOut({ x, y, L }: Pool, dir: SwapDirection, dIn: number) {
  switch (dir) {
    case "usdcToYes":
      return dIn + x - xGivenY(y + dIn, L);
    case "usdcToNo":
      return dIn + y - yGivenX(x + dIn, L);
    case "yesToUsdc":
      return y - L * g(clamp((y - x - dIn) / L));
    case "noToUsdc": {
      const z = clamp((y - x + dIn) / L);
      return x - L * (g(z) - z);
    }
    case "yesToNo":
      return y - yGivenX(x + dIn, L);
    case "noToYes":
      return x - xGivenY(y + dIn, L);
  }
}

export type Quote = { out: number; fee: number; avgPrice: number };

// amountIn and the result are raw 6-decimal units.
export function quote(m: MarketAccount, dir: SwapDirection, amountIn: number): Quote {
  const pool = poolAt(m);
  if (m.resolved || pool.secondsLeft === 0) throw new Error("Market is closed");

  const buying = dir === "usdcToYes" || dir === "usdcToNo";
  const selling = dir === "yesToUsdc" || dir === "noToUsdc";
  const feeIn = buying ? Math.floor((amountIn * FEE_BPS) / 10_000) : 0;
  const gross = Math.max(Math.floor(grossOut(pool, dir, amountIn - feeIn)), 0);
  const feeOut = selling ? Math.floor((gross * FEE_BPS) / 10_000) : 0;
  const out = gross - feeOut;

  return { out, fee: feeIn + feeOut, avgPrice: amountIn > 0 ? out / amountIn : 0 };
}

export const withSlippage = (out: number, bps = 100) => Math.floor((out * (10_000 - bps)) / 10_000);
