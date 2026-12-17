import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
let cookie = "";
async function request(path, status, method = "GET", body, key) {
  const res = await fetch("http://localhost:3013/api/" + path, {
    method,
    headers: {
      cookie,
      "Content-Type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: JSON.stringify(body),
  });
  const raw = await res.text();
  assert.equal(res.status, status, path + " " + raw.slice(0, 120));
  const header = res.headers.get("set-cookie");
  if (header) cookie = header.split(";")[0];
  return raw.startsWith("{") ? JSON.parse(raw) : raw;
}
await request("health", 200);
await request("requests", 401);
await request("session", 403, "POST", { person: "alex", password: "invalid" });
await request("session", 200, "POST", {
  person: "alex",
  password: process.env.CREATOR_PASSWORD,
});
const sample = { title: "Hardware", description: "Two replacement keyboards" };
const key = randomUUID();
const created = await request("requests", 201, "POST", sample, key);
const id = created.id;
assert.equal(created.status, "Draft");
assert.equal(
  (await request("requests", 422, "POST", { title: "Only a title" })).error,
  "Description is required.",
);
assert.equal((await request("requests", 201, "POST", sample, key)).id, id);
await request("requests", 422, "POST", { ...sample, role: "Reviewer" });
await request("files", 200, "POST", {
  id,
  name: "invoice.txt",
  content: "dGVzdA==",
});
assert.equal(await request("files?id=" + id, 200), "test");
await request("requests", 403, "PATCH", { id, action: "approve" });
// Full workflow over HTTP: submit, block repeat submit, cancel a draft.
const sent = await request(
  "requests?submit=true",
  201,
  "POST",
  { title: "Monitor", description: "Second screen for QA" },
  randomUUID(),
);
assert.equal(sent.status, "Submitted");
assert.equal(
  (await request("requests", 409, "PATCH", { id: sent.id, action: "submit" }))
    .error,
  "Cannot submit a request that is submitted.",
);
const spare = await request("requests", 201, "POST", sample, randomUUID());
assert.equal(
  (await request("requests", 200, "PATCH", { id: spare.id, action: "cancel" }))
    .status,
  "Cancelled",
);
const old = cookie;
await request("session", 200, "DELETE");
cookie = old;
await request("requests", 401);
await request("session", 200, "POST", {
  person: "jamie",
  password: process.env.REVIEWER_PASSWORD,
});
await request("files?id=" + id, 404);
await request("requests?id=" + id, 404);
await request("requests", 403, "POST", sample);
await request("requests", 403, "PATCH", { id: sent.id, action: "cancel" });
await request("requests", 422, "PATCH", { id: sent.id, action: "reject" });
assert.equal(
  (await request("requests", 200, "PATCH", { id: sent.id, action: "approve" }))
    .status,
  "Approved",
);
await request("requests", 409, "PATCH", {
  id: sent.id,
  action: "reject",
  comment: "Too late",
});
await request("session", 200, "POST", {
  person: "alex",
  password: process.env.CREATOR_PASSWORD,
});
assert.equal(
  (await request("requests", 409, "PATCH", { id: sent.id, action: "cancel" }))
    .error,
  "Cannot cancel a request that is approved.",
);
console.log(
  "Passed session revocation, permissions, attachments, retries, strict validation and the full workflow",
);
