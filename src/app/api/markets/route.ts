import { listMarkets, type TickrMarket } from "@/lib/markets";

// getProgramAccounts is slow and public RPCs rate-limit it, so every visitor
// shares one read every 15 seconds.
let cache: { at: number; markets: TickrMarket[] } | null = null;

export async function GET() {
  if (!cache || Date.now() - cache.at > 15_000) {
    try {
      cache = { at: Date.now(), markets: await listMarkets() };
    } catch (e) {
      if (!cache) return Response.json({ error: (e as Error).message }, { status: 502 });
    }
  }
  return Response.json({ markets: cache.markets });
}
