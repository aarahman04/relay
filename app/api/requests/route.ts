import { account, api, body } from "../../../lib/http";
import { list, create, update, act } from "../../../lib/requests";
import { randomUUID } from "crypto";
export const GET = (r: Request) =>
  api(async () => list(await account(), new URL(r.url).searchParams));
export const POST = (r: Request) =>
  api(
    async () =>
      create(
        await account(),
        await body(r),
        r.headers.get("Idempotency-Key") ?? randomUUID(),
        new URL(r.url).searchParams.get("submit") === "true",
      ),
    201,
  );
export const PUT = (r: Request) =>
  api(async () =>
    update(
      await account(),
      await body(r),
      new URL(r.url).searchParams.get("submit") === "true",
    ),
  );
export const PATCH = (r: Request) =>
  api(async () => act(await account(), await body(r)));
