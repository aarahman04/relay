// Adds the sample requests to the configured database (e.g. a hosted demo).
// Usage: node --import tsx --env-file=<env file> scripts/seed.mts
// @ts-expect-error -- tsx resolves the .ts path when run directly
import { database, seed } from "../lib/store.ts";
const db = await database();
await seed(db.query);
const [{ n }] = await db.query<{ n: string }>(
  "select count(*)::text n from relay_requests",
);
console.log("requests in database:", n);
process.exit(0);
