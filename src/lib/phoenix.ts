import { PHOENIX_API } from "./config";

// Phoenix serves the whole leaderboard (~20k traders, ~15 MB) in one response,
// so we keep a short-lived copy in memory and only hand out slices of it.

type Amount = { value: number; decimals: number; ui: string };

type RawEntry = {
  rank: number;
  userPubkey: string;
  currentAccountValue: Amount;
  pnl1d: Amount;
  pnl7d: Amount;
  pnl30d: Amount;
  pnlLifetime: Amount;
  roi1d: number;
  roi7d: number;
  roi30d: number;
  roiLifetime: number;
  volume30d: Amount;
  volumeLifetime: Amount;
};

export type Trader = {
  pubkey: string;
  accountValue: number;
  pnl: { day: number; week: number; month: number; lifetime: number };
  roi: { day: number; week: number; month: number };
  volume30d: number;
};

export type Board = {
  anchorTime: number;
  fetchedAt: number;
  traders: Trader[];
  byKey: Map<string, Trader>;
};

const TTL_MS = 5 * 60 * 1000;

let cached: Board | null = null;
let inflight: Promise<Board> | null = null;

const num = (a: Amount) => Number(a.ui);

function toTrader(e: RawEntry): Trader {
  return {
    pubkey: e.userPubkey,
    accountValue: num(e.currentAccountValue),
    pnl: {
      day: num(e.pnl1d),
      week: num(e.pnl7d),
      month: num(e.pnl30d),
      lifetime: num(e.pnlLifetime),
    },
    roi: { day: e.roi1d, week: e.roi7d, month: e.roi30d },
    volume30d: num(e.volume30d),
  };
}

async function load(): Promise<Board> {
  const res = await fetch(`${PHOENIX_API}/v1/exchange/leaderboard?sortBy=pnl_lifetime`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`phoenix leaderboard: ${res.status}`);
  const body = (await res.json()) as { anchorTime: number; entries: RawEntry[] };
  const traders = body.entries.map(toTrader);
  return {
    anchorTime: body.anchorTime,
    fetchedAt: Date.now(),
    traders,
    byKey: new Map(traders.map((t) => [t.pubkey, t])),
  };
}

export async function getBoard(): Promise<Board> {
  if (cached && Date.now() - cached.fetchedAt < TTL_MS) return cached;
  inflight ??= load()
    .then((b) => (cached = b))
    .finally(() => (inflight = null));
  return inflight;
}

export type Period = "day" | "week" | "month";

// Ranked by PnL over the period. Small accounts are left out: a $50 account
// doubling tells you nothing and is trivial to game.
export async function topTraders(period: Period, limit = 50, minAccount = 1_000) {
  const board = await getBoard();
  return board.traders
    .filter((t) => t.accountValue >= minAccount)
    .sort((a, b) => b.pnl[period] - a.pnl[period])
    .slice(0, limit);
}

export async function getTrader(pubkey: string) {
  const board = await getBoard();
  return board.byKey.get(pubkey) ?? null;
}

export type PnlPoint = {
  time: number;
  realized: number;
  unrealized: number;
};

// Daily buckets for the trader chart. The API wants millisecond bounds.
export async function pnlHistory(pubkey: string, days = 30): Promise<PnlPoint[]> {
  const end = Date.now();
  const start = end - days * 86_400_000;
  const url = `${PHOENIX_API}/v1/users/${pubkey}/pnl?resolution=1d&startTime=${start}&endTime=${end}`;
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) return [];
  const rows = (await res.json()) as {
    timestamp: number;
    cumulativePnl: number;
    unrealizedPnl: number;
  }[];
  return rows.map((r) => ({
    time: r.timestamp,
    realized: r.cumulativePnl,
    unrealized: r.unrealizedPnl,
  }));
}
