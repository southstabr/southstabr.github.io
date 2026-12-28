import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../index.mjs", import.meta.url), "utf8");

test("health reports account and content database status separately", () => {
  assert.match(api, /const \[accounts,content\]=await Promise\.all\(\[/);
  assert.match(api, /pool\.query\("SELECT 1"\)/);
  assert.match(api, /contentPool\.query\("SELECT 1"\)/);
  assert.match(api, /databases:\{accounts,content\}/);
  assert.match(api, /\},ok\?200:503,origin\)/);
});
