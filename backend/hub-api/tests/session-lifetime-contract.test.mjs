import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../index.mjs", import.meta.url), "utf8");

test("authenticated sessions use a 30-day rolling idle window and a 90-day absolute lifetime", () => {
  assert.match(api, /const SESSION_DAYS = 30;/);
  assert.match(api, /const SESSION_ABSOLUTE_DAYS = 90;/);
  assert.doesNotMatch(api, /INTERVAL '365 days'/);
  assert.match(api, /created_at>NOW\(\)-\(\$2::int\*INTERVAL '1 day'\)/);
});

test("session creation and renewal use parameterised lifetimes", () => {
  assert.match(api, /INSERT INTO public\.sessions\(user_id,token_hash,expires_at\) VALUES\(\$1,\$2,NOW\(\)\+\(\$3::int\*INTERVAL '1 day'\)\)/);
  assert.match(api, /UPDATE public\.sessions SET expires_at=NOW\(\)\+\(\$2::int\*INTERVAL '1 day'\) WHERE id=\$1 AND revoked_at IS NULL AND created_at>NOW\(\)-\(\$3::int\*INTERVAL '1 day'\)/);
});

test("pending registration sessions remain limited to 48 hours", () => {
  assert.match(api, /expires_at\) VALUES\(\$1,\$2,NOW\(\)\+INTERVAL '48 hours'\)/);
});
