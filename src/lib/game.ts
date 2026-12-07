import type { Trader } from "./phoenix";

// Cosmetic layer: tiers, levels and colours derived from real trading stats.

export type Tier = "legendary" | "epic" | "rare" | "common";

export const TIERS: Record<Tier, { label: string; color: string }> = {
  legendary: { label: "Legendary", color: "#ffcf3f" },
  epic: { label: "Epic", color: "#b26bff" },
  rare: { label: "Rare", color: "#3fd8ff" },
  common: { label: "Common", color: "#8b94b8" },
};

export function tierOf(t: Trader): Tier {
  const p = t.pnl.lifetime;
  if (p >= 250_000) return "legendary";
  if (p >= 50_000) return "epic";
  if (p >= 10_000) return "rare";
  return "common";
}

// Doubles every time the account doubles, starting at $1k.
export function levelOf(t: Trader) {
  const lvl = Math.floor(Math.log2(Math.max(t.accountValue, 1_000) / 1_000)) + 1;
  return Math.min(lvl, 99);
}

// 0..100 bars for the card. ROI is squashed so one lucky week doesn't max it.
export function statsOf(t: Trader) {
  const squash = (x: number) => Math.round(100 / (1 + Math.exp(-x * 4)));
  return {
    attack: squash(t.roi.week),
    form: squash(t.roi.day * 3),
    power: Math.min(100, Math.round((Math.log10(Math.max(t.accountValue, 1)) / 7) * 100)),
  };
}

export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Deterministic 7x7 mirrored sprite for a wallet.
export function sprite(pubkey: string) {
  let seed = hash(pubkey);
  const next = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0;
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909) >>> 0;
    return (seed ^= seed >>> 16) >>> 0;
  };

  const hue = next() % 360;
  const cells: number[][] = [];
  for (let y = 0; y < 7; y++) {
    const row: number[] = [];
    for (let x = 0; x < 4; x++) row.push(next() % 100 < 48 ? (next() % 5 === 0 ? 2 : 1) : 0);
    cells.push([...row, row[2], row[1], row[0]]);
  }
  return {
    cells,
    main: `hsl(${hue} 90% 62%)`,
    accent: `hsl(${(hue + 150) % 360} 95% 70%)`,
    bg: `hsl(${hue} 45% 14%)`,
  };
}
