import { extract, extractionModel } from "../../../lib/extract";
import { account, api, body, limit } from "../../../lib/http";
import { Problem } from "../../../lib/workflow";
import { creator } from "../../../lib/requests";
import { z } from "zod";
export const POST = (r: Request) =>
  api(async () => {
    const u = await account();
    creator(u);
    limit("extract:" + u.id, 6);
    const { notes } = z
      .strictObject({ notes: z.string().trim().min(1).max(8000) })
      .parse(await body(r));
    const model = extractionModel();
    if (!model)
      throw new Problem(503, "AI is unavailable. Enter the request manually.");
    return extract(notes, model);
  });
