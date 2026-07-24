import { NextRequest, NextResponse } from "next/server";
import { bootstrapAdminIfEmpty, setSessionCookie, authenticate } from "@/lib/auth";
import { ensureIndexes, getDb, COL } from "@/lib/mongodb";

/** GET: whether setup is needed (no users yet). */
export async function GET() {
  const db = await getDb();
  const count = await db.collection(COL.users).countDocuments();
  return NextResponse.json({ needsSetup: count === 0 });
}

/** POST: create the first admin account. Only works when no users exist. */
export async function POST(req: NextRequest) {
  await ensureIndexes();
  const { email, password, name } = await req.json();
  if (!email || !password || !name) {
    return NextResponse.json({ error: "Name, email and password required" }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
  }
  const created = await bootstrapAdminIfEmpty(email, password, name);
  if (!created) {
    return NextResponse.json({ error: "Setup already completed" }, { status: 409 });
  }
  const user = await authenticate(email, password);
  if (user) await setSessionCookie(user);
  return NextResponse.json({ user });
}
