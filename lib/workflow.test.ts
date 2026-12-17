import test from "node:test";
import assert from "node:assert/strict";
import { transition, draft, change, Problem, explain, fields } from "./workflow";
const expected: Record<string, string> = {
  "Draft-submit": "Submitted",
  "Draft-cancel": "Cancelled",
  "Submitted-cancel": "Cancelled",
  "Submitted-approve": "Approved",
  "Submitted-reject": "Rejected",
};
for (const role of ["Creator", "Reviewer"] as const)
  for (const status of [
    "Draft",
    "Submitted",
    "Rejected",
    "Approved",
    "Cancelled",
  ] as const)
    for (const action of ["submit", "cancel", "approve", "reject"] as const)
      test([role, status, action].join(" "), () => {
        const next = () =>
          transition(
            role,
            {
              id: 1,
              createdBy: "Creator",
              title: "Test",
              description: "Testing",
              updated: "",
              status,
            },
            action,
          );
        const validRole = ["submit", "cancel"].includes(action)
          ? "Creator"
          : "Reviewer";
        const result = expected[status + "-" + action];
        if (validRole === role && result) assert.equal(next(), result);
        else
          assert.throws(
            next,
            (e) =>
              e instanceof Problem &&
              e.status === (role === validRole ? 409 : 403),
          );
      });
test("reject blank fields and unauthorized changes", () => {
  assert(!draft.safeParse({ title: " ", description: "a" }).success);
  assert(
    !draft.safeParse({ title: "a", description: "b", status: "Approved" })
      .success,
  );
  assert(
    !change.safeParse({ id: 1, action: "approve", role: "Reviewer" }).success,
  );
});
test("validation errors read as plain sentences", () => {
  const first = (input: unknown) =>
    explain(fields.safeParse(input).error!.issues[0]);
  const ok = {
    title: "Laptop",
    description: "For new hire",
    category: "General",
    priority: "Normal",
    due: "",
    amount: "",
    department: "",
    quantity: "",
    justification: "",
  };
  assert.equal(first({ ...ok, title: "  " }), "Title is required.");
  const { description: _, ...noDescription } = ok;
  assert.equal(first(noDescription), "Description is required.");
  assert.equal(first({ ...ok, title: 5 }), "Title has the wrong type.");
  assert.equal(
    first({ ...ok, title: "x".repeat(121) }),
    "Title must be 120 characters or fewer.",
  );
  assert.equal(first({ ...ok, due: "soon" }), "Needed by must be a valid date.");
  assert.equal(
    first({ ...ok, priority: "Urgent" }),
    "Priority must be one of: Low, Normal, High.",
  );
  assert.equal(first({ ...ok, role: "Reviewer" }), "Unexpected field: role.");
  assert.equal(
    explain(change.safeParse({ id: 1, action: "reject" }).error!.issues[0]),
    "Please include a reason or comment.",
  );
});
