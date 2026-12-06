import { AbortTaskRunError, schemaTask } from "@trigger.dev/sdk";
import { z } from "zod";

const amount = z.string().regex(/^\d{1,12}(\.\d{1,12})?$/);
const shortText = z.string().trim().min(1).max(80);
const conditions = z.record(z.union([shortText, z.number().finite(), z.boolean()]));
const scope = z.object({
  operation: shortText,
  resolution: shortText,
  duration: z.number().finite().nonnegative(),
  unit: shortText,
  when: conditions,
});
const input = scope.extend({
  model: z.string().regex(/^[A-Za-z0-9._-]{1,80}$/),
  currency: z.string().regex(/^[A-Z]{3}$/),
  maximum: amount,
}).strict();
const model = z.object({
  slug: z.string(),
  generationAvailable: z.boolean(),
  prices: z.array(scope.extend({ amount, when: conditions.nullish().transform((value) => value ?? {}) })),
});
const catalogUrl = "https://gikyapi.com/api/catalog";

function comparableDecimal(value) {
  const [integer, fractional = ""] = value.split(".");
  return BigInt(integer + fractional.padEnd(12, "0"));
}

function matchesScope(row, requested) {
  const fields = ["operation", "resolution", "duration", "unit"];
  if (fields.some((field) => row[field] !== requested[field])) return false;
  const entries = Object.entries(row.when);
  return entries.length === Object.keys(requested.when).length &&
    entries.every(([key, value]) => Object.hasOwn(requested.when, key) && requested.when[key] === value);
}

export const gikyRateCeiling = schemaTask({
  id: "giky-rate-ceiling",
  schema: input,
  retry: { maxAttempts: 3, minTimeoutInMs: 2000, maxTimeoutInMs: 15000, factor: 2, randomize: true },
  maxDuration: 30,
  run: async (requested) => {
    const response = await fetch(catalogUrl, {
      headers: { accept: "application/json" },
      credentials: "omit",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 429 || response.status >= 500) {
      throw new Error("The public catalog is temporarily unavailable.");
    }
    if (!response.ok) throw new AbortTaskRunError("The public catalog request was rejected.");
    const raw = await response.json().catch(() => null);
    const header = z.object({ currency: z.string(), models: z.array(z.unknown()) }).safeParse(raw);
    if (!header.success || header.data.currency !== requested.currency) {
      throw new AbortTaskRunError("The catalog currency or format changed. Request a new quote.");
    }
    const candidates = header.data.models.filter((item) => item?.slug === requested.model);
    const selected = model.safeParse(candidates[0]);
    if (candidates.length !== 1 || !selected.success || !selected.data.generationAvailable) {
      throw new AbortTaskRunError("The selected model is unavailable or ambiguous.");
    }
    const rows = selected.data.prices.filter((row) => matchesScope(row, requested));
    if (rows.length !== 1) throw new AbortTaskRunError("The selected price row is missing or ambiguous.");
    const { amount: current } = rows[0];
    return {
      model: requested.model,
      currency: requested.currency,
      unit: requested.unit,
      current,
      maximum: requested.maximum,
      decision: comparableDecimal(current) <= comparableDecimal(requested.maximum) ? "within_ceiling" : "hold_for_review",
    };
  },
});
