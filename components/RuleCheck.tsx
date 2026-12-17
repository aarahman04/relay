import { useState } from "react";
import { Item } from "../lib/workflow";

type Result = { status: number; error?: string };
type Check = {
  label: string;
  expect: number;
  run: (t: Targets) => Promise<Result> | null;
};
type Targets = { draft?: Item; submitted?: Item; approved?: Item };

/** Calls the real API as a demo account (see `actingAs` in shared.tsx). */
async function as(who: string, path: string, method = "GET", body?: unknown) {
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Relay-As": who,
      ...(method === "POST" ? { "Idempotency-Key": crypto.randomUUID() } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, error: json.error as string | undefined };
}
const act = (who: string, item: Item | undefined, action: string) =>
  item ? as(who, "requests", "PATCH", { id: item.id, action }) : null;

// Each check tries something the PRD forbids. The UI never offers these,
// so this is the only place to watch the server refuse them.
const checks: Check[] = [
  {
    label: "Reviewer creates a request",
    expect: 403,
    run: () =>
      as("jamie", "requests", "POST", { title: "Test", description: "Test" }),
  },
  {
    label: "Creator approves their own submitted request",
    expect: 403,
    run: (t) => act("alex", t.submitted, "approve"),
  },
  {
    label: "Reviewer cancels the creator's request",
    expect: 403,
    run: (t) => act("jamie", t.submitted, "cancel"),
  },
  {
    label: "Reviewer opens a private draft",
    expect: 404,
    run: (t) => (t.draft ? as("jamie", "requests?id=" + t.draft.id) : null),
  },
  {
    label: "Submit a request that is already submitted",
    expect: 409,
    run: (t) => act("alex", t.submitted, "submit"),
  },
  {
    label: "Approve a request that is already approved",
    expect: 409,
    run: (t) => act("jamie", t.approved, "approve"),
  },
  {
    label: "Cancel a request that is already approved",
    expect: 409,
    run: (t) => act("alex", t.approved, "cancel"),
  },
  {
    label: "Create a request with a blank title",
    expect: 422,
    run: () =>
      as("alex", "requests", "POST", { title: " ", description: "Test" }),
  },
  {
    label: "Reject without giving a reason",
    expect: 422,
    run: (t) => act("jamie", t.submitted, "reject"),
  },
];

export function RuleCheck() {
  const [results, setResults] = useState<(Result | null)[]>([]),
    [busy, setBusy] = useState(false);
  async function runAll() {
    setBusy(true);
    setResults([]);
    const first = async (status: string) =>
      ((await (await fetch("/api/requests?size=1&status=" + status, {
        headers: { "X-Relay-As": "alex" },
      })).json()).items?.[0] as Item | undefined);
    const targets = {
      draft: await first("Draft"),
      submitted: await first("Submitted"),
      approved: await first("Approved"),
    };
    const out: (Result | null)[] = [];
    for (const c of checks) {
      out.push(await c.run(targets));
      setResults([...out]);
    }
    setBusy(false);
  }
  return (
    <>
      <p>
        The screens hide actions a role may not take. These checks send those
        actions straight to the API, as Alex or Jamie, and show how the server
        answers. Nothing here should change any data.
      </p>
      <ol className="rules">
        {checks.map((c, i) => {
          const r = results[i];
          const ok = r && r.status === c.expect;
          return (
            <li key={c.label}>
              <span>
                {c.label}
                {r && <small>{r.error || "No error message"}</small>}
                {r === null && <small>Skipped: no matching request</small>}
              </span>
              <b className={r ? (ok ? "pass" : "fail") : ""}>
                {r
                  ? (ok ? "✓ " : "✗ ") + r.status
                  : "expects " + c.expect}
              </b>
            </li>
          );
        })}
      </ol>
      <button className="primary" disabled={busy} onClick={runAll}>
        {busy ? "Running…" : "Run checks"}
      </button>
    </>
  );
}
