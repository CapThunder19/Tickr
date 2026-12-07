// Every trader gets a ticker: the first four characters of their wallet.
export const ticker = (pubkey: string) => `$${pubkey.slice(0, 4).toUpperCase()}`;

export const shortKey = (pubkey: string) => `${pubkey.slice(0, 4)}…${pubkey.slice(-4)}`;

export function usd(n: number, compact = false) {
  const short = compact && Math.abs(n) >= 10_000;
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    notation: short ? "compact" : "standard",
    maximumFractionDigits: short ? 1 : 0,
  });
}

export function signedUsd(n: number, compact = true) {
  if (Math.abs(n) < 0.5) return "$0";
  return (n > 0 ? "+" : "") + usd(n, compact);
}

export const pct = (p: number, digits = 0) => `${(p * 100).toFixed(digits)}%`;

export const cents = (p: number) => `${Math.round(p * 100)}¢`;

export function timeLeft(endTs: number) {
  const s = Math.max(0, Math.floor(endTs - Date.now() / 1000));
  if (s === 0) return "closed";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
