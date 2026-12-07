import { PublicKey } from "@solana/web3.js";
import { getTrader, pnlHistory } from "@/lib/phoenix";

export async function GET(_req: Request, ctx: { params: Promise<{ pubkey: string }> }) {
  const { pubkey } = await ctx.params;

  try {
    new PublicKey(pubkey);
  } catch {
    return Response.json({ error: "Not a valid Solana address" }, { status: 400 });
  }

  const [trader, history] = await Promise.all([getTrader(pubkey), pnlHistory(pubkey)]);
  if (!trader) return Response.json({ error: "No Phoenix history for this wallet" }, { status: 404 });

  return Response.json({ trader, history });
}
