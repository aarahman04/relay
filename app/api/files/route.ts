import { account, api, body } from "../../../lib/http";
import { creator, event, owned, scoped } from "../../../lib/requests";

import { Problem } from "../../../lib/workflow";
import { z } from "zod";
const key = z.coerce.number().int().positive().max(2147483647);
export const POST = (r: Request) =>
  api(async () => {
    const user = await account();
    creator(user);
    const { id, name, content } = z
      .strictObject({
        id: key,
        name: z
          .string()
          .max(120)
          .regex(/^[\w .()-]+\.(pdf|png|jpg|jpeg|txt)$/i),
        content: z.base64().min(4).max(1398104),
      })
      .parse(await body(r, 1400000));
    return scoped(user, async (q) => {
      const item = await owned(q, user, id);
      if (item.status !== "Draft")
        throw new Problem(409, "Only drafts accept attachments.");
      await q(
        "insert into relay_files values($1,$2,$3) on conflict(request) do update set name=$2,content=$3",
        [String(id), name, content],
      );
      await event(q, item, user, "Attached", name);
      return { name };
    });
  });
export const GET = (r: Request) =>
  api(async () => {
    const user = await account(),
      id = key.parse(new URL(r.url).searchParams.get("id"));
    return scoped(user, async (q) => {
      await owned(q, user, id);
      const [file] = await q<{ name: string; content: string }>(
        "select * from relay_files where request=$1",
        [String(id)],
      );
      if (!file) throw new Problem(404, "No attachment.");
      return new Response(new Uint8Array(Buffer.from(file.content, "base64")), {
        headers: {
          "Content-Disposition": 'attachment; filename="' + file.name + '"',
          "Content-Type": "application/octet-stream",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private,no-store",
        },
      });
    });
  });
