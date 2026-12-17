import { cookies, headers } from "next/headers";
import { randomUUID, createHash, randomBytes } from "node:crypto";
import { explain, Problem, User } from "./workflow";
import { database, databaseUrl } from "./store";
import { ZodError } from "zod";
/** Built-in demo profiles from the migration; never real Supabase users. */
export const demoIds = ["alex", "jamie", "sam"];
/**
 * PUBLIC_DEMO=true lets visitors of a hosted site sign in as the demo
 * profiles without a password, beside normal sign-in. Anyone can then act
 * as them, so only use it where demo data may be public.
 */
export const publicDemo = () =>
  // Only in Supabase mode, where real users sign in by email and the demo
  // profiles are separate. In password mode alex and jamie are the
  // password-protected accounts, so the flag must not apply there.
  process.env.PUBLIC_DEMO === "true" && mode() === "supabase";
export function mode() {
  if (process.env.SUPABASE_URL || process.env.SUPABASE_ANON_KEY) {
    if (
      !databaseUrl() ||
      !process.env.SUPABASE_URL?.startsWith("https://") ||
      !process.env.SUPABASE_ANON_KEY
    )
      throw new Problem(503, "Incomplete Supabase configuration.");
    return "supabase";
  }
  if (
    process.env.CREATOR_PASSWORD &&
    process.env.REVIEWER_PASSWORD &&
    process.env.CREATOR_PASSWORD !== process.env.REVIEWER_PASSWORD
  )
    return "password";
  if (
    !databaseUrl() &&
    !process.env.CREATOR_PASSWORD &&
    !process.env.REVIEWER_PASSWORD &&
    process.env.DEMO_MODE === "true"
  )
    return "demo";
  throw new Problem(503, "Configure authentication or run the local demo.");
}
const hash = (v: string) => createHash("sha256").update(v).digest("hex");
export async function session(id?: string, seconds = 28800) {
  const jar = await cookies(),
    old = jar.get("relay")?.value;
  const { query } = await database();
  await query("delete from relay_sessions where expires<=now() or hash=$1", [
    hash(mode() + (old || "")),
  ]);
  if (!id) {
    jar.delete("relay");
    return;
  }
  const token = randomBytes(32).toString("hex");
  await query(
    "insert into relay_sessions values($1,$2,now()+$3::integer * interval '1 second')",
    [hash(mode() + token), id, String(seconds)],
  );
  jar.set("relay", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: seconds,
    secure: mode() === "supabase" || !!databaseUrl(),
  });
}
export async function account(): Promise<User> {
  // Side-by-side demo: each pane names its demo account. Demo sign-in
  // already lets anyone pick these accounts, so this grants nothing new.
  // Real accounts can never be named here.
  const as =
    (mode() === "demo" || publicDemo()) && (await headers()).get("x-relay-as");
  if (as && demoIds.includes(as)) {
    const [user] = await (
      await database()
    ).query<User>("select id,name,role from relay_profiles where id=$1", [as]);
    if (user) return user;
  }
  const token = (await cookies()).get("relay")?.value;
  if (!token && mode() === "demo")
    return { id: "alex", role: "Creator", name: "Alex Morgan" };
  if (token) {
    const [user] = await (
      await database()
    ).query<User>(
      "select id,name,role from relay_profiles join relay_sessions on person=id where hash=$1 and expires>now()",
      [hash(mode() + token)],
    );
    if (user) return user;
  }
  throw new Problem(401, "Sign in to continue.");
}
const limits = new Map<string, number[]>();
/** Gives back the most recent hit on `key`, e.g. after a successful sign-in. */
export const refund = (key: string) => void limits.get(key)?.pop();
/** Throws 429 once `key` has `max` hits in a minute; `record` false only checks. */
export function limit(key: string, max: number, record = true) {
  const now = Date.now(),
    recent = (limits.get(key) || []).filter((t) => t > now - 60000);
  if (recent.length >= max)
    throw new Problem(429, "Too many attempts. Try again in a minute.");
  if (!record) return;
  limits.delete(key);
  limits.set(key, [...recent, now]);
  // Evict the least recently used keys; never reset everyone's counters.
  for (const old of limits.keys()) {
    if (limits.size <= 5000) break;
    limits.delete(old);
  }
}
export async function body(req: Request, max = 48000) {
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    throw new Problem(415, "Expected JSON.");
  if (req.headers.get("sec-fetch-site") === "cross-site")
    throw new Problem(403, "Cross-site write denied.");
  const reader = req.body?.getReader(),
    chunks: Uint8Array[] = [];
  let n = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > max) {
      await reader.cancel();
      throw new Problem(413, "Payload too large.");
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new Problem(400, "Malformed JSON.");
  }
}
export async function api(fn: () => Promise<unknown>, status = 200) {
  const id = randomUUID(),
    headers = { "Cache-Control": "private, no-store", "X-Request-Id": id };
  try {
    const out = await fn();
    return out instanceof Response
      ? out
      : Response.json(out, { status, headers });
  } catch (e) {
    if (e instanceof ZodError)
      return Response.json(
        { error: explain(e.issues[0]), issues: e.issues },
        { status: 422, headers },
      );
    if (e instanceof Problem)
      return Response.json({ error: e.message }, { status: e.status, headers });
    console.error(
      JSON.stringify({
        id,
        error: e instanceof Error ? e.name : "unknown",
        code: (e as { code?: string })?.code,
      }),
    );
    return Response.json(
      { error: "Service unavailable. Retry shortly.", id },
      { status: 503, headers },
    );
  }
}
