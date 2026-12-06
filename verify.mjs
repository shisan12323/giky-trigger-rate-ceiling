import assert from "node:assert/strict";
import test from "node:test";
import { AbortTaskRunError } from "@trigger.dev/sdk";
import { resourceCatalog } from "@trigger.dev/core/v3";
import { StandardResourceCatalog } from "@trigger.dev/core/v3/workers";

assert.equal(resourceCatalog.setGlobalResourceCatalog(new StandardResourceCatalog()), true);
resourceCatalog.setCurrentFileContext("src/trigger/rate-ceiling.js", "fixture");
const { gikyRateCeiling } = await import("./src/trigger/rate-ceiling.js");
const definition = resourceCatalog.getTask("giky-rate-ceiling");
const { parsePayload, run } = definition.fns;
assert.equal(gikyRateCeiling.id, definition.id);
assert.equal(definition.retry.maxAttempts, 3);
process.env.TRIGGER_PROJECT_REF = "proj_synthetic_giky_fixture";
const { default: config } = await import("./trigger.config.ts");
assert.equal(config.project, "proj_synthetic_giky_fixture");
assert.deepEqual(config.dirs, ["./src/trigger"]);
assert.equal(config.runtime, "node-24");
assert.equal(config.ttl, "10m");


const query = {
  model: "synthetic-video", operation: "image-to-video", resolution: "720p",
  duration: 5, unit: "second", when: { mode: "standard", audio: false },
  currency: "USD", maximum: "0.125",
};
const row = {
  operation: query.operation, resolution: query.resolution, duration: query.duration,
  unit: query.unit, when: { audio: false, mode: "standard" }, amount: "0.125000000000",
};
function catalog(rows = [row], currency = "USD") {
  return { currency, models: [{ slug: query.model, generationAvailable: true, prices: rows }] };
}
test("native Trigger.dev registration, parsing, and rate behavior", async (t) => {
  let reply;
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://gikyapi.com/api/catalog");
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "manual");
    assert.equal("authorization" in options.headers, false);
    assert.equal(options.method, undefined);
    calls++;
    return reply;
  });
  const payload = await parsePayload(query);
  await assert.rejects(async () => parsePayload({ ...query, maximum: "1e3" }));
  assert.equal(calls, 0);
  reply = Response.json(catalog());
  assert.equal((await run(payload)).decision, "within_ceiling");
  reply = Response.json(catalog([{ ...row, amount: "0.125000000001" }]));
  assert.equal((await run(payload)).decision, "hold_for_review");
  reply = Response.json(catalog([row, row]));
  await assert.rejects(run(payload), AbortTaskRunError);
  reply = Response.json(catalog([row], "EUR"));
  await assert.rejects(run(payload), AbortTaskRunError);
  reply = new Response(null, { status: 429 });
  await assert.rejects(run(payload), (error) => !(error instanceof AbortTaskRunError));
  reply = new Response(null, { status: 403 });
  await assert.rejects(run(payload), AbortTaskRunError);
  assert.equal(calls, 6);
  console.log("Trigger.dev SDK 4.9.3 loaded the standalone project and exercised seven synthetic quote checks.");
});
