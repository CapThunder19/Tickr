import { getBoard, topTraders, type Period } from "@/lib/phoenix";

const PERIODS: Period[] = ["day", "week", "month"];

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const period = (PERIODS.find((p) => p === params.get("period")) ?? "week") as Period;
  const limit = Math.min(Number(params.get("limit") ?? 30) || 30, 100);

  try {
    const [traders, board] = await Promise.all([topTraders(period, limit), getBoard()]);
    return Response.json({ period, anchorTime: board.anchorTime, traders });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
