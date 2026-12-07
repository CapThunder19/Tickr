import { listLeagues, type League } from "@/lib/league";

let cache: { at: number; leagues: League[] } | null = null;

export async function GET() {
  if (!cache || Date.now() - cache.at > 15_000) {
    try {
      cache = { at: Date.now(), leagues: await listLeagues() };
    } catch (e) {
      if (!cache) return Response.json({ error: (e as Error).message }, { status: 502 });
    }
  }
  const current = cache.leagues.find((l) => !l.resolved) ?? null;
  const past = cache.leagues.filter((l) => l.resolved).slice(0, 5);
  return Response.json({ current, past });
}
