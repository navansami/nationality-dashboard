import { NextResponse } from "next/server";
import { getDb, COL, ensureIndexes } from "@/lib/mongodb";
import { requireRole, AuthError } from "@/lib/auth";
import { canonicalCountry } from "@/lib/countries";
import type { Entry } from "@/lib/types";
import seed from "@/data/seed_entries.json";

function handle(e: unknown) {
  if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: "Server error" }, { status: 500 });
}

interface SeedRow {
  year: number;
  month: number;
  day: number;
  date: string;
  country: string;
  isResidence: boolean;
  arrivalRooms: number;
  roomNights: number | null;
}

// POST /api/seed  -> imports the July sample data (admin only). Idempotent (upsert).
export async function POST() {
  try {
    const session = await requireRole("admin");
    await ensureIndexes();
    const db = await getDb();
    const col = db.collection<Entry>(COL.entries);
    const rows = seed as SeedRow[];
    const ops = rows
      .filter((r) => r.arrivalRooms > 0)
      .map((r) => {
        const country = r.isResidence ? "UAE Residences" : canonicalCountry(r.country);
        return {
          updateOne: {
            filter: { date: r.date, country },
            update: {
              $set: {
                date: r.date,
                year: r.year,
                month: r.month,
                day: r.day,
                country,
                isResidence: r.isResidence,
                arrivalRooms: r.arrivalRooms,
                roomNights: r.roomNights ?? 0,
                updatedAt: new Date(),
                updatedBy: session.email,
              },
            },
            upsert: true,
          },
        };
      });
    if (ops.length) await col.bulkWrite(ops);
    return NextResponse.json({ ok: true, imported: ops.length });
  } catch (e) {
    return handle(e);
  }
}
