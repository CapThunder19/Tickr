import { PublicKey } from "@solana/web3.js";
import { decodeName, type MarketAccount } from "@pm-amm/sdk";
import { TICKR_AUTHORITY } from "./config";
import { readClient } from "./markets";
import { poolAt } from "./curve";

// The weekly championship is one pm-AMM group market: one leg per trader, and
// exactly one leg wins (the trader whose PnL grows the most over the week).
// Each leg's name carries the trader and their PnL at open, like single
// markets do:  L:<phoenix wallet>:<lifetime PnL at open, in cents>

export const LEAGUE_PREFIX = "TKR League";

export function encodeLegName(trader: string, openPnl: number) {
  return `L:${trader}:${Math.round(openPnl * 100)}`;
}

export function parseLegName(name: string) {
  const [tag, trader, cents] = name.split(":");
  if (tag !== "L" || !trader || cents === undefined) return null;
  return { trader, openPnl: Number(cents) / 100 };
}

export type LeagueLeg = {
  index: number;
  address: string;
  trader: string;
  openPnl: number;
  yesPrice: number;
};

export type League = {
  address: string;
  name: string;
  startTs: number;
  endTs: number;
  resolved: boolean;
  winningLeg: number | null;
  legs: LeagueLeg[];
};

export async function listLeagues(client = readClient()): Promise<League[]> {
  const groups = (await client.fetchAllGroups()).filter(
    ({ account }) =>
      decodeName(account.name).startsWith(LEAGUE_PREFIX) &&
      (!TICKR_AUTHORITY || account.authority.equals(TICKR_AUTHORITY)),
  );

  const market = client.program.account as unknown as {
    market: { fetchMultiple(a: PublicKey[]): Promise<(MarketAccount | null)[]> };
  };

  const leagues = await Promise.all(
    groups.map(async ({ publicKey, account }) => {
      const legKeys = account.legs.slice(0, account.legCount);
      const accounts = await market.market.fetchMultiple(legKeys);
      const legs: LeagueLeg[] = [];
      accounts.forEach((acc, index) => {
        const terms = acc && parseLegName(decodeName(acc.name));
        if (!acc || !terms) return;
        legs.push({ index, address: legKeys[index].toBase58(), ...terms, yesPrice: poolAt(acc).yesPrice });
      });
      return {
        address: publicKey.toBase58(),
        name: decodeName(account.name),
        startTs: account.startTs.toNumber(),
        endTs: account.endTs.toNumber(),
        resolved: account.resolved,
        winningLeg: account.resolved && account.winningLeg !== 0xff ? account.winningLeg : null,
        legs: legs.sort((a, b) => b.yesPrice - a.yesPrice),
      };
    }),
  );

  return leagues.sort((a, b) => b.startTs - a.startTs);
}
