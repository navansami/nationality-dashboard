import { NextRequest, NextResponse } from "next/server";
import { authenticate, setSessionCookie } from "@/lib/auth";
import { ensureIndexes } from "@/lib/mongodb";

export async function POST(req: NextRequest) {
  await ensureIndexes();
  const { email, password } = await req.json();
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  }
  const user = await authenticate(email, password);
  if (!user) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }
  await setSessionCookie(user);
  return NextResponse.json({ user });
}
