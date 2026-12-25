import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");

test("backend documentation explains unsigned negative webhook review",()=>{
  assert.match(readme,/webhook is unsigned/i);
  assert.match(readme,/manual_review/);
  assert.match(readme,/paid: false/);
});

test("backend documentation describes username privacy and session behaviour",()=>{
  assert.match(readme,/dummy Scrypt hash/i);
  assert.match(readme,/HttpOnly/i);
  assert.match(readme,/Partitioned/i);
});
