import test from "node:test";
import assert from "node:assert/strict";
import { create, list, act, update } from "./requests";
import { randomUUID } from "node:crypto";
process.env.RELAY_DATA = "memory://";
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
const a = { id: "alex", role: "Creator", name: "Alex" } as const,
  b = { id: "jamie", role: "Reviewer", name: "Jamie" } as const;
const draft = { title: "Sample", description: "Description" };
test("database workflow, retry, visibility, stale edits and competing decisions", async () => {
  const k = randomUUID(),
    r = await create(a, draft, k);
  assert.equal((await create(a, draft, k)).id, r.id);
  const params = new URLSearchParams("id=" + r.id);
  await assert.rejects(list(b, params), { status: 404 });
  await update(a, {
    id: r.id,
    version: 1,
    draft: { ...draft, title: "New title" },
  });
  await assert.rejects(update(a, { id: r.id, version: 1, draft }), {
    status: 409,
  });
  await act(a, { id: r.id, action: "submit" });
  const results = await Promise.allSettled(
    ["approve", "reject"].map((action) =>
      act(b, { id: r.id, action, comment: "Decision" }),
    ),
  );
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await list(a, params)).activity?.length, 4);
  assert.equal((await list(b, new URLSearchParams("q=New+title"))).total, 1);
});
test("two distinct reviewers and private drafts under RLS", async () => {
  process.env.APPROVAL_STAGES = "2";
  const { id } = await create(a, draft, randomUUID());
  const { scoped } = await import("./requests");
  assert.equal(
    (
      await scoped(b, (q) =>
        q("select * from relay_requests where id=$1", [String(id)]),
      )
    ).length,
    0,
  );
  await act(a, { id, action: "submit" });
  assert.equal((await act(b, { id, action: "approve" })).status, "Submitted");
  await assert.rejects(act(b, { id, action: "approve" }), { status: 409 });
  assert.equal(
    (await act({ ...b, id: "sam" }, { id, action: "approve" })).status,
    "Approved",
  );
  delete process.env.APPROVAL_STAGES;
});
test("one-step submit records draft creation and submission exactly once", async () => {
  const key = randomUUID();
  const item = await create(a, draft, key, true);
  assert.equal(item.status, "Submitted");
  assert.equal((await create(a, draft, key, true)).id, item.id);
  const events = (await list(b, new URLSearchParams("id=" + item.id)))
    .activity!;
  assert.deepEqual(
    events.map((e) => e.action),
    ["Submitted", "Created"],
  );
  const other = await create(a, draft, randomUUID());
  assert.equal(
    (await update(a, { id: other.id, version: 1, draft }, true)).status,
    "Submitted",
  );
  await assert.rejects(create(b, draft, randomUUID(), true), { status: 403 });
});
