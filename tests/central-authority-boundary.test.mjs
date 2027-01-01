import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("browser identity requests use the Obsidian Core ingress", async () => {
  const source = await read("../assets/js/shared/core-api.js");
  assert.match(source, /CORE_API_BASE\s*=\s*["']https:\/\/southstabr-core-ingress\.southstabr-api\.workers\.dev["']/);
  assert.match(source, /fetch\(CORE_API_BASE\s*\+/);
  assert.doesNotMatch(source, /@neondatabase|DATABASE_URL|\.prepare\(/i);
});

test("Studio API is an alias of the shared Core client", async () => {
  const source = await read("../assets/js/shared/studio-api.js");
  assert.match(source, /coreRequest/);
  assert.match(source, /CORE_API_BASE/);
  assert.doesNotMatch(source, /fetch\s*\(/);
});

test("retired Finance Worker cannot authenticate or access a database", async () => {
  const source = await read("../backend/finance-api/index.js");
  assert.match(source, /status:\s*410/);
  assert.match(source, /legacy_finance_worker_retired/);
  assert.doesNotMatch(source, /@neondatabase|DATABASE_URL|HUB_VERIFY_URL|verifySignedFinanceToken|FINANCE_DB/);
});
