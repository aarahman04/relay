import test from "node:test";
import assert from "node:assert/strict";
import { extract } from "./extract";
import { start } from "./workflow";
const sample = {
  ...start,
  title: "Subscription",
  description: "License renewal",
  missing: ["Which date?"],
};
const provider =
  (value: unknown): typeof fetch =>
  async () =>
    Response.json({
      choices: [{ message: { content: JSON.stringify(value) } }],
    });
test("structured field preview", async () => {
  assert.deepEqual(await extract("Notes", "mock", provider(sample)), sample);
});
test("reject invalid dates, extra fields and unavailable provider", async () => {
  for (const value of [
    { ...sample, due: "July" },
    { ...sample, status: "Approved" },
    null,
  ])
    await assert.rejects(extract("Notes", "mock", provider(value)), {
      status: 502,
    });
  await assert.rejects(
    extract("Notes", "mock", async () => new Response(null, { status: 429 })),
    { status: 429 },
  );
});
test("provider errors are reported as unavailable, not bad notes", async () => {
  await assert.rejects(
    extract("Notes", "bad", async () => new Response("{}", { status: 401 })),
    { status: 502, message: "AI service unavailable. Enter the request manually." },
  );
});
