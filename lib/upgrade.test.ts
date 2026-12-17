import test from "node:test";
import assert from "node:assert/strict";
import { change, draft, transition } from "./workflow";
test("decisions require reasons on rejection", () => {
  assert(!change.safeParse({ id: 1, action: "reject", comment: " " }).success);
  assert(
    change.safeParse({
      id: 1,
      action: "reject",
      comment: "Insufficient detail",
    }).success,
  );
});
test("owners are distinct from roles", () => {
  const item = {
    id: 1,
    status: "Draft" as const,
    updated: "",
    createdBy: "alice",
    title: "Sample",
    description: "Details",
  };
  assert.throws(() => transition("Creator", item, "submit", "bob"));
  assert.equal(transition("Creator", item, "submit", "alice"), "Submitted");
});
test("typed details", () => {
  const data = {
    title: "Sample",
    description: "Details",
    priority: "High",
    category: "Travel",
  };
  assert(draft.safeParse(data).success);
  assert(!draft.safeParse({ ...data, due: "2026-02-30" }).success);
});
