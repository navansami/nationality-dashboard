import { NextRequest, NextResponse } from "next/server";
import { requireSession, AuthError } from "@/lib/auth";
import {
  getMonthSummary,
  getDaySummary,
  getDailyTrend,
  getRegionBreakdown,
  getAvailableMonths,
  getMonthComparison,
} from "@/lib/analytics";

function handle(e: unknown) {
  if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: "Server error" }, { status: 500 });
}

// GET /api/analytics?scope=month&year=2026&month=7
// GET /api/analytics?scope=day&date=2026-07-01
// GET /api/analytics?scope=months   (list available months)
export async function GET(req: NextRequest) {
  try {
    await requireSession();
    const p = req.nextUrl.searchParams;
    const scope = p.get("scope") || "month";

    if (scope === "months") {
      return NextResponse.json({ months: await getAvailableMonths() });
    }

    if (scope === "day") {
      const date = p.get("date");
      if (!date) return NextResponse.json({ error: "date required" }, { status: 400 });
      return NextResponse.json({ summary: await getDaySummary(date) });
    }

    // month scope
    const year = Number(p.get("year"));
    const month = Number(p.get("month"));
    if (!year || !month) return NextResponse.json({ error: "year and month required" }, { status: 400 });

    const [summary, trend, regions, comparison] = await Promise.all([
      getMonthSummary(year, month),
      getDailyTrend(year, month),
      getRegionBreakdown(year, month),
      getMonthComparison(year, month),
    ]);
    return NextResponse.json({ summary, trend, regions, comparison });
  } catch (e) {
    return handle(e);
  }
}
