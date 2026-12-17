import { api, mode } from "../../../lib/http";
import { database } from "../../../lib/store";
export const GET = () =>
  api(async () => {
    mode();
    await (
      await database()
    ).query("select version from relay_requests limit 1");
    return { ok: true };
  });
