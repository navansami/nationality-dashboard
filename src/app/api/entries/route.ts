import { NextRequest, NextResponse } from "next/server";
import { getDb, COL, ensureIndexes } from "@/lib/mongodb";
import { requireSession, requireRole, AuthError } from "@/lib/auth";
import { canonicalCountry } from "@/lib/countries";
import type { Entry } from "@/lib/types";

function handle(e: unknown) {
  if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: "Server error" }, { status: 500 });
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/entries?date=YYYY-MM-DD  -> rows for a day
export async function GET(req: NextRequest) {
  try {
    await requireSession();
    const date = req.nextUrl.searchParams.get("date");
    if (!date || !DATE_RE.test(date)) {
      return NextResponse.json({ error: "Valid ?date=YYYY-MM-DD required" }, { status: 400 });
    }
    const db = await getDb();
    const rows = await db
      .collection<Entry>(COL.entries)
      .find({ date })
      .sort({ isResidence: -1, roomNights: -1 })
      .toArray();
    return NextResponse.json({ date, rows });
  } catch (e) {
    return handle(e);
  }
}

interface InRow {
  country: string;
  arrivalRooms: number | string;
  roomNights: number | string;
  isResidence?: boolean;
}

// POST /api/entries  { date, rows:[{country, arrivalRooms, roomNights, isResidence}] }
// Replace-day semantics: upserts provided rows, removes rows for that date not present.
export async function POST(req: NextRequest) {
  try {
    const session = await requireRole("admin", "editor");
    await ensureIndexes();
    const { date, rows } = (await req.json()) as { date: string; rows: InRow[] };
    if (!date || !DATE_RE.test(date)) {
      return NextResponse.json({ error: "Valid date required" }, { status: 400 });
    }
    if (!Array.isArray(rows)) {
      return NextResponse.json({ error: "rows must be an array" }, { status: 400 });
    }
    const [year, month, day] = date.split("-").map(Number);
    const db = await getDb();
    const col = db.collection<Entry>(COL.entries);

    const seen = new Set<string>();
    const ops = [];
    for (const r of rows) {
      const country = r.isResidence ? "UAE Residences" : canonicalCountry(String(r.country || ""));
      if (!country) continue;
      const arrivalRooms = Number(r.arrivalRooms);
      const roomNights = Number(r.roomNights);
      if (!isFinite(arrivalRooms) || arrivalRooms <= 0) continue;
      if (!isFinite(roomNights) || roomNights < 0) continue;
      if (seen.has(country)) continue; // ignore duplicate country in payload
      seen.add(country);
      ops.push({
        updateOne: {
          filter: { date, country },
          update: {
            $set: {
              date, year, month, day, country,
              isResidence: !!r.isResidence,
              arrivalRooms,
              roomNights,
              updatedAt: new Date(),
              updatedBy: session.email,
            },
          },
          upsert: true,
        },
      });
    }

    if (ops.length) await col.bulkWrite(ops);
    // Remove rows for this date that were not in the submitted set.
    await col.deleteMany({ date, country: { $nin: Array.from(seen) } });

    return NextResponse.json({ ok: true, saved: ops.length });
  } catch (e) {
    return handle(e);
  }
}

// DELETE /api/entries?date=YYYY-MM-DD&country=France
export async function DELETE(req: NextRequest) {
  try {
    await requireRole("admin", "editor");
    const date = req.nextUrl.searchParams.get("date");
    const country = req.nextUrl.searchParams.get("country");
    if (!date || !country) {
      return NextResponse.json({ error: "date and country required" }, { status: 400 });
    }
    const db = await getDb();
    await db.collection(COL.entries).deleteOne({ date, country });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
