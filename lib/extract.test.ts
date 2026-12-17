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
      message: { content: JSON.stringify(value) },
    });
test("structured field preview", async () => {
  const preview = await extract("Notes", "test-model", async (url, init) => {
    assert.equal(url, "http://127.0.0.1:11434/api/chat");
    assert.equal(init?.redirect, "error");
    const request = JSON.parse(String(init?.body));
    assert.equal(request.model, "test-model");
    assert.equal(request.stream, false);
    assert.equal(request.format.additionalProperties, false);
    assert.deepEqual(request.messages.at(-1), { role: "user", content: "Notes" });
    return provider(sample)(url, init);
  });
  assert.deepEqual(preview, sample);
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
test("only use a due date written explicitly in the notes", async () => {
  const suggest = provider({ ...sample, due: "2026-12-28" });
  assert.equal((await extract("Due next week", "mock", suggest)).due, "");
  assert.equal(
    (await extract("Due by 2026-12-28", "mock", suggest)).due,
    "2026-12-28",
  );
});
test("provider errors are reported as unavailable, not bad notes", async () => {
  await assert.rejects(
    extract("Notes", "missing", async () => new Response("{}", { status: 404 })),
    {
      status: 502,
      message: "AI service unavailable. Enter the request manually.",
    },
  );
});
test("a provider timeout offers manual entry", async () => {
  await assert.rejects(
    extract("Notes", "mock", async () => {
      throw new DOMException("The operation timed out", "TimeoutError");
    }),
    {
      status: 502,
      message: "AI service unavailable. Enter the request manually.",
    },
  );
});
