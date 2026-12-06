import { defineConfig } from "@trigger.dev/sdk";

const project = process.env.TRIGGER_PROJECT_REF;
if (!project?.startsWith("proj_")) {
  throw new Error("Set TRIGGER_PROJECT_REF to the reference of your Trigger.dev project.");
}

export default defineConfig({
  project,
  dirs: ["./src/trigger"],
  runtime: "node-24",
  maxDuration: 30,
  ttl: "10m",
  retries: { enabledInDev: true },
});
