import { api, body, session, mode, limit } from "../../../lib/http";
import { Problem, User } from "../../../lib/workflow";
import { database } from "../../../lib/store";
import { z } from "zod";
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
    limit("login", 60);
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
          input.password !==
            (id === "alex"
              ? process.env.CREATOR_PASSWORD
              : process.env.REVIEWER_PASSWORD))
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
