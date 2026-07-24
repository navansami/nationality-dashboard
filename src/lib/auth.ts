import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { getDb, COL } from "./mongodb";
import type { Role, SessionUser, User } from "./types";
import { ObjectId } from "mongodb";

const secret = new TextEncoder().encode(
  process.env.AUTH_SECRET || "dev-insecure-secret-change-me"
);
const COOKIE = "nr_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function createSessionToken(user: SessionUser) {
  return new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function setSessionCookie(user: SessionUser) {
  const token = await createSessionToken(user);
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    return {
      id: payload.id as string,
      email: payload.email as string,
      name: payload.name as string,
      role: payload.role as Role,
    };
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<SessionUser> {
  const s = await getSession();
  if (!s) throw new AuthError("Not authenticated", 401);
  return s;
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const s = await requireSession();
  if (!roles.includes(s.role)) throw new AuthError("Forbidden", 403);
  return s;
}

export class AuthError extends Error {
  status: number;
  constructor(msg: string, status: number) {
    super(msg);
    this.status = status;
  }
}

export async function authenticate(
  email: string,
  password: string
): Promise<SessionUser | null> {
  const db = await getDb();
  const user = await db
    .collection<User>(COL.users)
    .findOne({ email: email.toLowerCase().trim() });
  if (!user) return null;
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return null;
  return {
    id: user._id!.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

/** Create the first admin if no users exist. Returns true if created. */
export async function bootstrapAdminIfEmpty(
  email: string,
  password: string,
  name: string
): Promise<boolean> {
  const db = await getDb();
  const count = await db.collection(COL.users).countDocuments();
  if (count > 0) return false;
  await db.collection<User>(COL.users).insertOne({
    _id: new ObjectId().toString(),
    email: email.toLowerCase().trim(),
    name,
    passwordHash: await hashPassword(password),
    role: "admin",
    createdAt: new Date(),
  } as User);
  return true;
}
