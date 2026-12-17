import test from "node:test";
import assert from "node:assert/strict";
import { limit, refund } from "./http";
test("rate limit blocks after max and survives key flooding", () => {
  for (let i = 0; i < 3; i++) limit("victim", 3);
  assert.throws(() => limit("victim", 3), { status: 429 });
  // Flooding with new keys evicts the oldest keys, but the victim's
  // counter was just used, so it is not reset by a mass clear.
  for (let i = 0; i < 4990; i++) limit("flood" + i, 1);
  assert.throws(() => limit("victim", 3), { status: 429 });
});
test("checking without recording never uses up the allowance", () => {
  for (let i = 0; i < 10; i++) limit("check-only", 2, false);
  limit("check-only", 2);
  limit("check-only", 2);
  assert.throws(() => limit("check-only", 2, false), { status: 429 });
});
test("refund gives back a reserved slot", () => {
  limit("refunded", 1);
  refund("refunded");
  limit("refunded", 1);
  assert.throws(() => limit("refunded", 1), { status: 429 });
});
