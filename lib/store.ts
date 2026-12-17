import { readFile } from "node:fs/promises";
import type { Item } from "./workflow";
export type Query = <T = Item>(sql: string, args?: string[]) => Promise<T[]>;
type Db = { query: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T> };
const g = globalThis as typeof globalThis & { relayDB?: Promise<Db> };
/**
 * DATABASE_URL, or the POSTGRES_URL that Vercel's Supabase integration sets.
 * Drops its "supa" marker, which Postgres rejects as a startup parameter.
 */
export function databaseUrl() {
  const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!raw) return undefined;
  const url = new URL(raw);
  url.searchParams.delete("supa");
  return url.toString();
}
export function database() {
  return (g.relayDB ??= connect().catch((e) => {
    delete g.relayDB;
    throw e;
  }));
}
async function connect(): Promise<Db> {
  const url = databaseUrl();
  if (url) {
    const client = (await import("postgres")).default(url, {
      prepare: false,
      max: 4,
    });
    const make =
      (c: Pick<typeof client, "unsafe">): Query =>
      async <T>(s: string, a?: string[]) =>
        Array.from(await c.unsafe<T[]>(s, a));
    return {
      query: make(client),
      tx: async <T>(fn: (q: Query) => Promise<T>) =>
        (await client.begin((c) => fn(make(c)))) as T,
    };
  }
  const db = new (await import("@electric-sql/pglite")).PGlite(
    process.env.RELAY_DATA || ".data",
  );
  const make =
    (c: Pick<typeof db, "query">): Query =>
    async <T>(s: string, a?: string[]) =>
      (await c.query<T>(s, a)).rows;
  await db.exec(await readFile("migrations/001_workspace.sql", "utf8"));
  await db.exec(await readFile("migrations/002_access.sql", "utf8"));
  await db.exec(await readFile("migrations/003_supabase.sql", "utf8"));
  const query = make(db);
  if (process.env.SEED !== "false") await seed(query);
  return { query, tx: (fn) => db.transaction((c) => fn(make(c))) };
}
/** Sample requests for alex. Safe to run again: it never overwrites edits. */
export async function seed(query: Query) {
  {
    const examples = [
      [
        "Design software subscription",
        "Renew our annual Figma licenses for the product design team.",
        "Submitted",
      ],
      [
        "Home office equipment",
        "Purchase an adjustable desk and monitor arm for remote work.",
        "Approved",
      ],
      [
        "Q3 marketing budget",
        "Allocate funds for the autumn campaign and creative production.",
        "Draft",
      ],
      [
        "Conference travel expenses",
        "Reimburse travel and lodging for the annual design conference.",
        "Submitted",
      ],
      [
        "Team offsite catering",
        "Order lunch for 18 people for our quarterly planning session.",
        "Rejected",
      ],
      [
        "New laptop for engineering",
        "Provision a development laptop for our incoming engineer.",
        "Approved",
      ],
      [
        "Research participant incentives",
        "Provide gift cards for ten usability study participants.",
        "Draft",
      ],
      [
        "Cloud storage upgrade",
        "Increase shared storage to 2 TB.",
        "Cancelled",
      ],
      [
        "Training workshop",
        "Book an accessibility course for the web team.",
        "Approved",
      ],
      [
        "Studio lighting",
        "Buy two lamps for product photography.",
        "Submitted",
      ],
      [
        "Office supplies",
        "Restock notebooks and whiteboard markers.",
        "Approved",
      ],
      [
        "Customer analytics license",
        "Extend the analytics subscription for one year.",
        "Approved",
      ],
    ];
    for (const [i, row] of examples.entries())
      await query(
        // Decided examples were submitted a day before their decision, so queue order and decision time look real.
        `insert into relay_requests(id,title,description,status,"createdBy",updated,created,submitted,reviewed,details) values($1,$2,$3,$4,'alex',now()-$5::interval,now()-$5::interval-interval '1 day',
         case when $4='Submitted' then now()-$5::interval when $4 in ('Approved','Rejected') then now()-$5::interval-interval '1 day' end,
         case when $4 in ('Approved','Rejected') then now()-$5::interval end,$6::text::jsonb) on conflict(id) do update set details=excluded.details
         where relay_requests.details='{}'::jsonb and relay_requests.nonce is null
         and relay_requests.title=excluded.title and relay_requests.description=excluded.description
         and relay_requests."createdBy"='alex'`,
        [
          String(1042 - i),
          ...row,
          [
            12, 125, 255, 1440, 1600, 2800, 4300, 6000, 7000, 9000, 12000,
            14500,
          ][i] + " minutes",
          JSON.stringify({
            category:
              [
                "Software",
                "Equipment",
                "Marketing",
                "Travel",
                "Events",
                "Equipment",
              ][i] || "General",
          }),
        ],
      );
  }
}
