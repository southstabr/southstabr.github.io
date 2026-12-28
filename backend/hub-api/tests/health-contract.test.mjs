import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../index.mjs", import.meta.url), "utf8");

test("health identifies the account database and the legacy content database separately", () => {
  assert.match(api, /pool\.query\("SELECT current_database\(\) AS database_name,to_regclass\('public\.users'\)/);
  assert.match(api, /contentPool\.query\("SELECT current_database\(\) AS database_name,to_regclass\('public\.content_documents'\)/);
  assert.match(api, /documentCounts:counts\.rows/);
  assert.match(api, /legacyContent:/);
  assert.match(api, /ok\?200:503,origin/);
});
