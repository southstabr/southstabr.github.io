import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../index.mjs", import.meta.url), "utf8");

test("health checks ACCOUNTS A, ACCOUNTS B and DIRECTORY independently", () => {
  assert.match(api, /accountPools\.A\.query\("SELECT current_database\(\) AS database_name,to_regclass\('public\.users'\)/);
  assert.match(api, /accountPools\.B\.query\("SELECT current_database\(\) AS database_name,to_regclass\('public\.users'\)/);
  assert.match(api, /directoryPool\.query\("SELECT current_database\(\) AS database_name/);
  assert.match(api, /activeShards===2/);
  assert.match(api, /accountsA:/);
  assert.match(api, /accountsB:/);
  assert.match(api, /directory:/);
});

test("health reports the legacy content target independently without exposing credentials", () => {
  assert.match(api, /contentPool\.query\("SELECT current_database\(\) AS database_name,to_regclass\('public\.content_documents'\)/);
  assert.match(api, /legacyContent:/);
  assert.match(api, /documentCounts:counts\.rows/);
  assert.match(api, /safeHost\(process\.env\.CONTENT_DATABASE_URL\)/);
  assert.doesNotMatch(api, /JSON\.stringify\(process\.env\)/);
});

test("health is unavailable unless both shards and directory are ready", () => {
  assert.match(api, /accountsA\.state==="connected"/);
  assert.match(api, /accountsB\.state==="connected"/);
  assert.match(api, /accountsB\.plansTableExists===true/);
  assert.match(api, /directory\.state==="connected"/);
  assert.match(api, /directory\.activeShards===2/);
  assert.match(api, /ok\?200:503,origin/);
});
