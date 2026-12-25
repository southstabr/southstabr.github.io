import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../index.mjs", import.meta.url), "utf8");

test("login runs a scrypt verification even when the username is absent",()=>{
  assert.match(source,/DUMMY_PASSWORD_HASH/);
  assert.match(source,/passwordMatches\\(password,user\\?\\.password_hash \\|\\| DUMMY_PASSWORD_HASH\\)/);
  assert.match(source,/timingSafeEqual/);
});
