import { Connection, PublicKey } from "@solana/web3.js";
import { PmAmmClient, decodeName, type MarketAccount } from "@pm-amm/sdk";
import { COLLATERAL_MINT, PM_AMM_PROGRAM_ID, RPC_URL, TICKR_AUTHORITY } from "./config";
import { poolAt } from "./curve";

// Every Tickr market carries its own terms in the on-chain name:
//
//   TKR:<phoenix wallet>:<lifetime PnL at open, in cents>
//
// The opening PnL is fixed at creation, so anyone can check the outcome later
// with nothing but the market account and Phoenix's public PnL figure.

const PREFIX = "TKR";

export function encodeMarketName(trader: string, openPnl: number) {
  return `${PREFIX}:${trader}:${Math.round(openPnl * 100)}`;
}

export function parseMarketName(name: string) {
  const [tag, trader, cents] = name.split(":");
  if (tag !== PREFIX || !trader || cents === undefined) return null;
  const openPnl = Number(cents) / 100;
  if (!Number.isFinite(openPnl)) return null;
  return { trader, openPnl };
}

export type TickrMarket = {
  address: string;
  marketId: number;
  trader: string;
  openPnl: number;
  startTs: number;
  endTs: number;
  yesPrice: number;
  depth: number;
  resolved: boolean;
  winner: "yes" | "no" | null;
};

export function toTickrMarket(address: PublicKey, m: MarketAccount): TickrMarket | null {
  const terms = parseMarketName(decodeName(m.name));
  if (!terms) return null;
  const pool = poolAt(m);
  return {
    address: address.toBase58(),
    marketId: m.marketId.toNumber(),
    ...terms,
    startTs: m.startTs.toNumber(),
    endTs: m.endTs.toNumber(),
    yesPrice: pool.yesPrice,
    depth: (pool.x + pool.y) / 1e6,
    resolved: m.resolved,
    winner: m.winningSide === 1 ? "yes" : m.winningSide === 2 ? "no" : null,
  };
}

export function readClient(connection = new Connection(RPC_URL, "confirmed")) {
  return PmAmmClient.readOnly(connection, PM_AMM_PROGRAM_ID, COLLATERAL_MINT);
}

export async function listMarkets(client = readClient()): Promise<TickrMarket[]> {
  const all = await client.fetchAllMarkets();
  return all
    .filter(({ account }) => !TICKR_AUTHORITY || account.authority.equals(TICKR_AUTHORITY))
    .map(({ publicKey, account }) => toTickrMarket(publicKey, account))
    .filter((m): m is TickrMarket => m !== null)
    .sort((a, b) => b.startTs - a.startTs);
}
