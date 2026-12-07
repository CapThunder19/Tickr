import {
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  Transaction,
} from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import {
  ACTIONS_CORS_HEADERS,
  createActionHeaders,
  createPostResponse,
  type ActionGetResponse,
  type ActionPostRequest,
} from "@solana/actions";
import { CLUSTER, COLLATERAL_SYMBOL, RPC_URL } from "@/lib/config";
import { listMarkets, readClient } from "@/lib/markets";
import { CU } from "@pm-amm/sdk";
import { quote, withSlippage } from "@/lib/curve";
import { cents, ticker } from "@/lib/format";

// A Solana Action (Blink) per trader: "Back $RAHUL" / "Fade $RAHUL" straight
// from a post. The link stays the same from day to day; it always points at
// the trader's current open market.

const headers = createActionHeaders({ chainId: CLUSTER === "devnet" ? "devnet" : "mainnet" });

type Ctx = { params: Promise<{ pubkey: string }> };

async function liveMarket(trader: string) {
  const markets = await listMarkets();
  return markets.find((m) => m.trader === trader && !m.resolved && m.endTs > Date.now() / 1000);
}

export async function GET(req: Request, ctx: Ctx) {
  const { pubkey } = await ctx.params;
  const origin = new URL(req.url).origin;
  const m = await liveMarket(pubkey);
  const base = `/api/actions/trader/${pubkey}`;

  const body: ActionGetResponse = m
    ? {
        type: "action",
        icon: `${origin}/icon.svg`,
        title: `Will ${ticker(pubkey)} be in profit?`,
        description: `Live Phoenix trader. Crowd says ${cents(m.yesPrice)} YES. Back them if you believe, fade them if you don't.`,
        label: "Trade",
        links: {
          actions: [
            { type: "transaction", label: `Back · ${cents(m.yesPrice)}`, href: `${base}?side=yes&amount={amount}`, parameters: [{ name: "amount", label: `${COLLATERAL_SYMBOL} to back`, required: true }] },
            { type: "transaction", label: `Fade · ${cents(1 - m.yesPrice)}`, href: `${base}?side=no&amount={amount}`, parameters: [{ name: "amount", label: `${COLLATERAL_SYMBOL} to fade`, required: true }] },
          ],
        },
      }
    : {
        type: "action",
        icon: `${origin}/icon.svg`,
        title: `${ticker(pubkey)} on Tickr`,
        description: "No open market for this trader right now. Check back after the next daily open.",
        label: "Closed",
        disabled: true,
      };

  return Response.json(body, { headers });
}

export const OPTIONS = () => new Response(null, { headers: ACTIONS_CORS_HEADERS });

export async function POST(req: Request, ctx: Ctx) {
  const { pubkey } = await ctx.params;
  const url = new URL(req.url);
  const side = url.searchParams.get("side") === "no" ? "no" : "yes";
  const amount = Number(url.searchParams.get("amount"));

  try {
    if (!(amount > 0)) throw new Error("Enter an amount above zero");
    const { account } = (await req.json()) as ActionPostRequest;
    const user = new PublicKey(account);

    const m = await liveMarket(pubkey);
    if (!m) throw new Error("This trader has no open market");

    const connection = new Connection(RPC_URL, "confirmed");
    const client = readClient(connection);
    const market = new PublicKey(m.address);
    const acc = await client.fetchMarket(market);
    if (!acc) throw new Error("Market not found");

    const raw = Math.floor(amount * 1e6);
    const direction = side === "yes" ? "usdcToYes" : "usdcToNo";
    const q = quote(acc, direction, raw);

    // The swap needs both outcome token accounts to exist.
    const ataIxs = await Promise.all(
      [acc.yesMint, acc.noMint].map(async (mint) => {
        const info = await connection.getAccountInfo(mint);
        const program = info!.owner;
        const ata = getAssociatedTokenAddressSync(mint, user, false, program);
        return createAssociatedTokenAccountIdempotentInstruction(user, ata, user, mint, program);
      }),
    );

    const swapIx = await client.ix.swap({
      signer: user,
      market,
      direction,
      amountIn: raw,
      minOutput: withSlippage(q.out, 200),
      creatorAuthority: acc.authority,
    });

    const tx = new Transaction().add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: CU.HEAVY }),
      ...ataIxs,
      swapIx,
    );
    tx.feePayer = user;
    tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

    const res = await createPostResponse({
      fields: {
        type: "transaction",
        transaction: tx,
        message: `${side === "yes" ? "Backed" : "Faded"} ${ticker(pubkey)} for ${amount} ${COLLATERAL_SYMBOL}`,
      },
    });
    return Response.json(res, { headers });
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400, headers });
  }
}
