import "dotenv/config";
import { topTraders, type Period } from "../src/lib/phoenix";
import { listMarkets } from "../src/lib/markets";

// Quick look at what the keeper sees: top Phoenix traders and open markets.
//   pnpm board [day|week|month]

const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

async function main() {
  const period = (process.argv[2] ?? "week") as Period;

  const traders = await topTraders(period, 10);
  console.log(`\nTop Phoenix traders by ${period} PnL\n`);
  traders.forEach((t, i) => {
    console.log(
      `${String(i + 1).padStart(2)}. ${t.pubkey.padEnd(44)} ${usd(t.pnl[period]).padStart(12)}  equity ${usd(t.accountValue)}`,
    );
  });

  const markets = await listMarkets();
  console.log(`\nTickr markets on chain: ${markets.length}`);
  for (const m of markets.slice(0, 10)) {
    const state = m.resolved ? `resolved ${m.winner}` : `YES ${(m.yesPrice * 100).toFixed(1)}%`;
    console.log(`  #${m.marketId} ${m.trader.slice(0, 8)}…  ${state}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
