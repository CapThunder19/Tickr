import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { Keypair, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { CLUSTER, COLLATERAL_MINT, COLLATERAL_SYMBOL, explorerTx } from "../src/lib/config";
import { getBoard, topTraders } from "../src/lib/phoenix";
import { encodeMarketName, listMarkets } from "../src/lib/markets";
import { LEAGUE_PREFIX, encodeLegName, listLeagues } from "../src/lib/league";
import { KEY_PATH, keeperClient, loadKeypair } from "./lib/keeper-client";

// The keeper opens one market per trader and settles it when it expires.
//
//   pnpm keeper init                     create a devnet key and fund it
//   pnpm keeper status                   balances and open markets
//   pnpm keeper open [--count 5] [--hours 24] [--seed 25]
//   pnpm keeper league [--size 8] [--days 7] [--seed 10]
//   pnpm keeper resolve                  settle every expired market and league
//   pnpm keeper run [--every 10]         resolve + top up open markets, forever

const RECEIPTS = path.resolve("data/receipts.jsonl");
const ROSTER = path.resolve("data/roster.json");
const FAUCET = "https://pm-amm-devnet.vercel.app/api/faucet";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function flag(name: string, fallback: number) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? Number(process.argv[i + 1]) : fallback;
}

// Traders who signed up on the site. They get a market even if they are not on
// the weekly leaderboard.
function roster(): string[] {
  if (!fs.existsSync(ROSTER)) return [];
  return (JSON.parse(fs.readFileSync(ROSTER, "utf8")) as { pubkey: string }[]).map((r) => r.pubkey);
}

async function init() {
  if (fs.existsSync(KEY_PATH)) {
    console.log(`Key already exists: ${loadKeypair().publicKey.toBase58()}`);
  } else {
    fs.mkdirSync(path.dirname(KEY_PATH), { recursive: true });
    const kp = Keypair.generate();
    fs.writeFileSync(KEY_PATH, JSON.stringify(Array.from(kp.secretKey)));
    console.log(`New keeper key: ${kp.publicKey.toBase58()}`);
  }
  if (CLUSTER !== "devnet") {
    console.log("Mainnet: fund this key with SOL and USDC yourself.");
    return;
  }
  const res = await fetch(FAUCET, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ wallet: loadKeypair().publicKey.toBase58() }),
  });
  console.log(`Faucet: ${res.status} ${await res.text()}`);
}

async function balances() {
  const client = keeperClient();
  const me = client.walletPubkey();
  const sol = (await client.connection.getBalance(me)) / LAMPORTS_PER_SOL;
  let usdc = 0;
  try {
    const ata = getAssociatedTokenAddressSync(COLLATERAL_MINT, me);
    usdc = (await client.connection.getTokenAccountBalance(ata)).value.uiAmount ?? 0;
  } catch {
    // no token account yet
  }
  return { me, sol, usdc };
}

async function status() {
  const { me, sol, usdc } = await balances();
  console.log(`Keeper ${me.toBase58()} on ${CLUSTER}`);
  console.log(`  ${sol.toFixed(3)} SOL, ${usdc.toFixed(2)} ${COLLATERAL_SYMBOL}`);
  console.log(`  set NEXT_PUBLIC_TICKR_AUTHORITY=${me.toBase58()}`);

  const mine = (await listMarkets()).filter((m) => !m.resolved);
  console.log(`\nOpen markets: ${mine.length}`);
  for (const m of mine) {
    const left = Math.max(0, m.endTs - Date.now() / 1000) / 3600;
    console.log(`  #${m.marketId} ${m.trader}  YES ${(m.yesPrice * 100).toFixed(1)}%  ${left.toFixed(1)}h left`);
  }
}

async function open() {
  const count = flag("count", 5);
  const hours = flag("hours", 24);
  const seed = flag("seed", 25);

  const client = keeperClient();
  const live = new Set((await listMarkets()).filter((m) => !m.resolved).map((m) => m.trader));
  const board = await getBoard();

  const leaders = (await topTraders("week", count * 3)).map((t) => t.pubkey);
  const picks = [...new Set([...roster(), ...leaders])]
    .filter((pk) => !live.has(pk) && board.byKey.has(pk))
    .slice(0, count);

  if (picks.length === 0) {
    console.log("Every selected trader already has an open market.");
    return;
  }

  for (const pubkey of picks) {
    const trader = board.byKey.get(pubkey)!;
    const name = encodeMarketName(pubkey, trader.pnl.lifetime);
    const res = await client.send.createMarket({
      name,
      durationSecs: Math.round(hours * 3600),
      initialPriceBps: 5000,
      depositUsdc: seed,
    });
    console.log(`Opened #${res.marketId} for ${pubkey} (PnL at open ${trader.pnl.lifetime.toFixed(2)})`);
    console.log(`  ${explorerTx(res.signature)}`);
    await sleep(1500);
  }
}

type Receipt = {
  marketId: number;
  market: string;
  trader: string;
  openPnl: number;
  closePnl: number;
  phoenixAnchorTime: number;
  marketEndTs: number;
  winner: "yes" | "no";
  signature: string;
  resolvedAt: string;
};

async function resolve() {
  const client = keeperClient();
  const nowSecs = Date.now() / 1000;
  fs.mkdirSync(path.dirname(RECEIPTS), { recursive: true });
  await resolveLeagues();

  const due = (await listMarkets()).filter((m) => !m.resolved && m.endTs <= nowSecs);
  if (due.length === 0) {
    console.log("No single markets to resolve.");
    return;
  }

  const board = await getBoard();

  for (const m of due) {
    // Wait for a Phoenix snapshot taken after the market closed, otherwise we
    // would be settling on numbers from before the window ended.
    if (board.anchorTime < m.endTs) {
      console.log(`#${m.marketId}: Phoenix snapshot is older than market close, retry later`);
      continue;
    }
    const trader = board.byKey.get(m.trader);
    if (!trader) {
      console.log(`#${m.marketId}: ${m.trader} missing from leaderboard, skipping`);
      continue;
    }

    const winner = trader.pnl.lifetime > m.openPnl ? "yes" : "no";
    const signature = await client.send.resolveMarket(new PublicKey(m.address), winner);

    const receipt: Receipt = {
      marketId: m.marketId,
      market: m.address,
      trader: m.trader,
      openPnl: m.openPnl,
      closePnl: trader.pnl.lifetime,
      phoenixAnchorTime: board.anchorTime,
      marketEndTs: m.endTs,
      winner,
      signature,
      resolvedAt: new Date().toISOString(),
    };
    fs.appendFileSync(RECEIPTS, JSON.stringify(receipt) + "\n");

    const delta = trader.pnl.lifetime - m.openPnl;
    console.log(`Resolved #${m.marketId} ${winner.toUpperCase()} (PnL ${delta >= 0 ? "+" : ""}${delta.toFixed(2)})`);
    console.log(`  ${explorerTx(signature)}`);
    await sleep(1500);
  }
}

async function league() {
  const size = flag("size", 8);
  const days = flag("days", 7);
  const seed = flag("seed", 10);

  const live = (await listLeagues()).find((l) => !l.resolved && l.endTs > Date.now() / 1000);
  if (live) {
    console.log(`A league is already running until ${new Date(live.endTs * 1000).toISOString()}`);
    return;
  }

  const players = await topTraders("week", size);
  const week = new Date().toISOString().slice(0, 10);
  const client = keeperClient();

  console.log(`Opening "${LEAGUE_PREFIX} ${week}" with ${players.length} players`);
  const res = await client.flows.createGroup(
    {
      name: `${LEAGUE_PREFIX} ${week}`,
      legNames: players.map((p) => encodeLegName(p.pubkey, p.pnl.lifetime)),
      durationSecs: Math.round(days * 86_400),
      budgetPerLegUsdc: seed,
    },
    (label) => console.log(`  ${label}`),
  );
  console.log(`League ${res.groupPda}`);
}

async function resolveLeagues() {
  const nowSecs = Date.now() / 1000;
  const due = (await listLeagues()).filter((l) => !l.resolved && l.endTs <= nowSecs);
  if (due.length === 0) return;

  const board = await getBoard();
  const client = keeperClient();

  for (const l of due) {
    if (board.anchorTime < l.endTs) {
      console.log(`${l.name}: waiting for a Phoenix snapshot after close`);
      continue;
    }
    // Biggest PnL gain over the week wins. A trader missing from the board
    // scores -Infinity rather than blocking the whole league.
    const scored = l.legs.map((leg) => {
      const now = board.byKey.get(leg.trader)?.pnl.lifetime;
      return { leg, gain: now === undefined ? -Infinity : now - leg.openPnl };
    });
    const best = scored.reduce((a, b) => (b.gain > a.gain ? b : a));

    const legMarkets = Array.from({ length: Math.max(...l.legs.map((x) => x.index)) + 1 }, (_, i) => {
      const leg = l.legs.find((x) => x.index === i);
      return leg ? new PublicKey(leg.address) : null;
    });
    await client.flows.resolveGroup({
      group: new PublicKey(l.address),
      legMarkets,
      winningLeg: best.leg.index,
    });

    fs.appendFileSync(
      RECEIPTS,
      JSON.stringify({
        league: l.address,
        name: l.name,
        winner: best.leg.trader,
        gains: Object.fromEntries(scored.map((s) => [s.leg.trader, s.gain])),
        phoenixAnchorTime: board.anchorTime,
        resolvedAt: new Date().toISOString(),
      }) + "\n",
    );
    console.log(`${l.name}: ${best.leg.trader} wins (+${best.gain.toFixed(2)})`);
  }
}

async function run() {
  const minutes = flag("every", 10);
  const count = flag("count", 5);
  for (;;) {
    try {
      await resolve();
      const open_ = (await listMarkets()).filter((m) => !m.resolved).length;
      if (open_ < count) await open();
      if (!(await listLeagues()).some((l) => !l.resolved)) await league();
    } catch (e) {
      console.error(new Date().toISOString(), e);
    }
    await sleep(minutes * 60_000);
  }
}

const commands: Record<string, () => Promise<void>> = { init, status, open, league, resolve, run };
const cmd = process.argv[2] ?? "status";

if (!commands[cmd]) {
  console.error(`Unknown command "${cmd}". Use: ${Object.keys(commands).join(", ")}`);
  process.exit(1);
}

commands[cmd]().catch((e) => {
  console.error(e);
  process.exit(1);
});
