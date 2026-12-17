import { api, body, session, mode, limit } from "../../../lib/http";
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
export const GET = () => api(async () => ({ mode: mode() }));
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
        email: z.email().optional(),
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
    limit("login:ip:" + ip, 30);
    // Per account regardless of address, so rotating IPs cannot brute-force
    // one password. Shortcut: an attacker can briefly slow one account's
    // sign-in; a distributed gateway limit is the upgrade (see README).
    limit("login:acct:" + (input.email || input.person || ""), 20);
    let id: string,
      ttl = 28800;
    if (auth === "supabase") {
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
  });
