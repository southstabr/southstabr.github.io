import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../../../index.html", import.meta.url), "utf8");
const script = await readFile(new URL("../../../assets/js/main.js", import.meta.url), "utf8");

test("the public project showcase keeps its card presentation but never links directly into DICTIONARY", () => {
  assert.match(page, /class="project-card project-card-featured"/);
  assert.match(page, /Create an account to access DICTIONARY/);
  assert.match(page, /href="\/register\/" aria-label="Create an account to access DICTIONARY"/);
  assert.doesNotMatch(page, /href="\/dictionary\//);
});

test("the public landing page redirects authenticated visitors to their account destination", () => {
  assert.match(script, /hubRequest\("\/auth\/me"\)/);
  assert.match(script, /accessStatus === "active"[\s\S]*?\/dashboard\//);
  assert.match(script, /accessStatus === "payment_pending"[\s\S]*?\/account\/\?payment=pending/);
  assert.match(script, /\/renewal\//);
});
