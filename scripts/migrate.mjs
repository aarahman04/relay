// Applies migrations/*.sql in order. Every file is safe to run again.
// Usage: node --env-file=<file with POSTGRES_URL_NON_POOLING or DATABASE_URL> scripts/migrate.mjs
import postgres from "postgres";
import { readdir, readFile } from "node:fs/promises";
const raw =
  process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL;
if (!raw) throw new Error("Set POSTGRES_URL_NON_POOLING or DATABASE_URL.");
const url = new URL(raw);
url.searchParams.delete("supa");
const sql = postgres(url.toString(), { max: 1, onnotice: () => {} });
try {
  for (const file of (await readdir("migrations")).sort())
    if (file.endsWith(".sql")) {
      await sql.unsafe(await readFile("migrations/" + file, "utf8"));
      console.log("applied", file);
    }
} finally {
  await sql.end();
}
