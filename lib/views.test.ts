import test from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  homeFilters,
  label,
  viewFilters,
} from "../components/views";
test("view presets", () => {
  assert.deepEqual(viewFilters("Pending approvals", "8"), {
    ...defaults,
    view: "Pending approvals",
    status: "Submitted",
    sort: "submitted",
    asc: "true",
  });
  assert.deepEqual(viewFilters("Draft", "25"), {
    ...defaults,
    view: "Draft",
    status: "Draft",
    size: "25",
  });
  assert.equal(viewFilters("All requests", "8").status, "");
  assert.equal(homeFilters("Reviewer").view, "Pending approvals");
  assert.deepEqual(homeFilters("Creator"), defaults);
  assert.equal(label("Submitted"), "Awaiting approval");
  assert.equal(label("Draft"), "Draft");
});
