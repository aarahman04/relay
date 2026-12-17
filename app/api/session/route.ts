import {
  api,
  body,
  session,
  mode,
  limit,
  refund,
  publicDemo,
} from "../../../lib/http";
import { Problem, User } from "../../../lib/workflow";
import { database } from "../../../lib/store";
import { z } from "zod";
import { headers } from "next/headers";
import { createHash, timingSafeEqual } from "node:crypto";
// Constant-time compare so response timing does not leak the password.
const same = (a = "", b = "") =>
  timingSafeEqual(
    createHash("sha256").update(a).digest(),
    createHash("sha256").update(b).digest(),
  );
export const GET = () =>
  api(async () => ({ mode: mode(), demo: mode() === "demo" || publicDemo() }));
export const DELETE = () =>
  api(async () => {
    await session();
    return { ok: true };
  });
export const POST = (r: Request) =>
  api(async () => {
    const input = z
      .strictObject({
        person: z.enum(["alex", "jamie", "sam"]).optional(),
        // Normalized so the rate-limit key and Supabase see the same value.
        email: z.string().trim().toLowerCase().pipe(z.email()).optional(),
        password: z.string().max(512).optional(),
      })
      .parse(await body(r));
    const auth = mode();
    const denied = new Problem(
      403,
      "Invalid credentials or account not provisioned.",
    );
    // The right-most X-Forwarded-For hop is added by the platform's proxy;
    // earlier hops are client-controlled and must not key a limit.
    const ip =
      (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() ||
      "local";
    // Every attempt reserves a slot before any await, so parallel requests
    // cannot all slip past the check; success gives the slot back, so only
    // failures stay counted. The account bucket ignores address, so rotating
    // IPs cannot brute-force one password. Shortcut: 50 failures a minute
    // from anywhere still pause that account for a minute; a distributed
    // gateway limit is the upgrade (see README).
    const buckets: [string, number][] = [
      ["login:ip:" + ip, 30],
      ["login:acct:" + (input.email || input.person || ""), 50],
    ];
    // Check every bucket first so a rejected request records nothing, then
    // record all of them; both loops are synchronous, so nothing interleaves.
    for (const [key, max] of buckets) limit(key, max, false);
    for (const [key, max] of buckets) limit(key, max);
    const user = await signIn();
    for (const [key] of buckets) refund(key);
    return user;
    async function signIn() {
      let id: string,
        ttl = 28800;
      if (input.person && publicDemo()) {
        // One-click demo sign-in on a hosted site; demo profiles only.
        id = input.person;
      } else if (auth === "supabase") {
        if (!input.email || !input.password) throw denied;
        const res = await fetch(
          process.env.SUPABASE_URL + "/auth/v1/token?grant_type=password",
          {
            method: "POST",
            headers: {
              apikey: process.env.SUPABASE_ANON_KEY!,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: input.email,
              password: input.password,
            }),
            signal: AbortSignal.timeout(10000),
          },
        );
        if (!res.ok) throw denied;
        const data = await res.json();
        id = z.uuid().parse(data.user.id);
        ttl = Math.min(ttl, z.number().positive().parse(data.expires_in));
      } else {
        if (!input.person) throw denied;
        id = input.person;
        if (
          auth === "password" &&
          (id === "sam" ||
            !same(
              input.password,
              id === "alex"
                ? process.env.CREATOR_PASSWORD
                : process.env.REVIEWER_PASSWORD,
            ))
        )
          throw denied;
      }
      const [user] = await (
        await database()
      ).query<User>("select * from relay_profiles where id=$1", [id]);
      if (!user) throw denied;
      await session(id, ttl);
      return user;
    }
  });
