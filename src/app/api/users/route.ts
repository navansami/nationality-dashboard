import { NextRequest, NextResponse } from "next/server";
import { getDb, COL, ensureIndexes } from "@/lib/mongodb";
import { requireRole, hashPassword, AuthError } from "@/lib/auth";
import type { User, Role } from "@/lib/types";
import { ObjectId } from "mongodb";

function handle(e: unknown) {
  if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: "Server error" }, { status: 500 });
}

export async function GET() {
  try {
    await requireRole("admin");
    const db = await getDb();
    const users = await db
      .collection<User>(COL.users)
      .find({}, { projection: { passwordHash: 0 } })
      .sort({ createdAt: 1 })
      .toArray();
    return NextResponse.json({ users });
  } catch (e) {
    return handle(e);
  }
}

const VALID: Role[] = ["admin", "editor", "viewer"];

export async function POST(req: NextRequest) {
  try {
    await requireRole("admin");
    await ensureIndexes();
    const { email, name, password, role } = await req.json();
    if (!email || !name || !password || !role) {
      return NextResponse.json({ error: "All fields required" }, { status: 400 });
    }
    if (!VALID.includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }
    const db = await getDb();
    const existing = await db
      .collection(COL.users)
      .findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return NextResponse.json({ error: "Email already in use" }, { status: 409 });
    }
    await db.collection<User>(COL.users).insertOne({
      _id: new ObjectId().toString(),
      email: email.toLowerCase().trim(),
      name,
      passwordHash: await hashPassword(password),
      role,
      createdAt: new Date(),
    } as User);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
