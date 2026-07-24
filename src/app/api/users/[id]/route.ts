import { NextRequest, NextResponse } from "next/server";
import { getDb, COL } from "@/lib/mongodb";
import { requireRole, hashPassword, AuthError } from "@/lib/auth";
import type { Role, User } from "@/lib/types";

const VALID: Role[] = ["admin", "editor", "viewer"];

function handle(e: unknown) {
  if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: "Server error" }, { status: 500 });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireRole("admin");
    const { id } = await ctx.params;
    const body = await req.json();
    const update: Partial<User> = {};
    if (body.role) {
      if (!VALID.includes(body.role)) return NextResponse.json({ error: "Invalid role" }, { status: 400 });
      update.role = body.role;
    }
    if (body.name) update.name = body.name;
    if (body.password) update.passwordHash = await hashPassword(body.password);
    const db = await getDb();
    if (update.role && id === admin.id && update.role !== "admin") {
      return NextResponse.json({ error: "You cannot demote yourself" }, { status: 400 });
    }
    await db.collection<User>(COL.users).updateOne({ _id: id }, { $set: update });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handle(e);
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireRole("admin");
    const { id } = await ctx.params;
    if (id === admin.id) {
      return NextResponse.json({ error: "You cannot delete yourself" }, { status: 400 });
    }
    const db = await getDb();
    await db.collection<User>(COL.users).deleteOne({ _id: id });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handle(e);
  }
}
