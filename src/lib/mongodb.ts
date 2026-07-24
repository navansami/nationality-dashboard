import { MongoClient, Db } from "mongodb";
import dns from "node:dns";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "nationality";

if (!uri) {
  throw new Error("MONGODB_URI is not set. Add it to web/.env.local");
}

const dnsServers = (process.env.MONGODB_DNS_SERVERS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

/**
 * Some local DNS resolvers (notably on Windows) refuse Node's SRV (c-ares)
 * lookups that a `mongodb+srv://` URI needs, even when the OS itself resolves
 * the record fine. To be robust, when MONGODB_DNS_SERVERS is configured we
 * resolve the SRV + TXT records ourselves using a dedicated resolver pinned to
 * those servers, then rewrite the URI to a plain `mongodb://host1,host2,.../`
 * string. The driver then only needs ordinary A-record lookups (dns.lookup /
 * the OS resolver), which work reliably.
 */
async function resolveConnectionUri(srvUri: string): Promise<string> {
  if (!srvUri.startsWith("mongodb+srv://") || dnsServers.length === 0) {
    return srvUri;
  }
  const resolver = new dns.promises.Resolver();
  resolver.setServers(dnsServers);

  const u = new URL(srvUri);
  const host = u.hostname;
  const srv = await resolver.resolveSrv(`_mongodb._tcp.${host}`);
  const hosts = srv.map((s) => `${s.name}:${s.port}`).join(",");

  // TXT record carries default connection options (replicaSet, authSource...).
  let txtOpts = "";
  try {
    const txt = await resolver.resolveTxt(host);
    txtOpts = txt.map((chunks) => chunks.join("")).join("&");
  } catch {
    /* optional */
  }

  const auth = u.username ? `${u.username}:${u.password}@` : "";
  const params = new URLSearchParams(txtOpts);
  // Merge any params already on the SRV URI.
  u.searchParams.forEach((v, k) => params.set(k, v));
  params.set("ssl", "true");
  if (!params.has("authSource")) params.set("authSource", "admin");

  return `mongodb://${auth}${hosts}/?${params.toString()}`;
}

// Reuse the client across hot reloads / serverless invocations.
// Connection is lazy: MongoClient auto-connects on first operation, so we
// never open a socket at import time (keeps `next build` offline-safe).
declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

async function getClient(): Promise<MongoClient> {
  if (!global._mongoClientPromise) {
    global._mongoClientPromise = (async () => {
      const connUri = await resolveConnectionUri(uri!);
      const client = new MongoClient(connUri, { retryWrites: true });
      return client.connect();
    })();
    // If the connection attempt fails, clear the cache so a retry can happen.
    global._mongoClientPromise.catch(() => {
      global._mongoClientPromise = undefined;
    });
  }
  return global._mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  return (await getClient()).db(dbName);
}

// Collection names
export const COL = {
  users: "users",
  entries: "entries", // one doc per (date, country)
} as const;

/** Ensure indexes exist (idempotent). Called lazily by API routes. */
let indexesReady = false;
export async function ensureIndexes() {
  if (indexesReady) return;
  const db = await getDb();
  await db
    .collection(COL.entries)
    .createIndex({ date: 1, country: 1 }, { unique: true });
  await db.collection(COL.entries).createIndex({ year: 1, month: 1 });
  await db.collection(COL.users).createIndex({ email: 1 }, { unique: true });
  indexesReady = true;
}
