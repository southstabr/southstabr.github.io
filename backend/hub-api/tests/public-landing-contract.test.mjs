import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../../../index.html", import.meta.url), "utf8");
const script = await readFile(new URL("../../../assets/js/main.js", import.meta.url), "utf8");

test("the public project showcase identifies LEXORA and links to its published product", () => {
  assert.match(page, /class="ecosystem-feature"/);
  assert.match(page, /<h3>LEXORA/);
  assert.match(page, /href="\\/dictionary\\/"/);
  assert.doesNotMatch(page, /DICTIONARY/);
});

test("the public landing page redirects authenticated visitors to their account destination", () => {
  assert.match(script, /hubRequest\\("\/auth\/me"\\)/);
  assert.match(script, /accessStatus === "active"[\\s\\S]*?\\/dashboard\\//);
  assert.match(script, /accessStatus === "payment_pending"[\\s\\S]*?\\/account\\/\\?payment=pending/);
  assert.match(script, /\\/renewal\\//);
});
