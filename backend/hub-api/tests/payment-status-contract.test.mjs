import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const archiveReadme = await readFile(new URL("../README.md", import.meta.url), "utf8");
const accountSource = await readFile(new URL("../../../assets/js/auth/auth-app.mjs", import.meta.url), "utf8");

test("the retired Hub API payment-status implementation is explicitly archival", () => {
  assert.match(archiveReadme, /backend\/hub-api[\s\S]*?historical source/i);
  assert.match(archiveReadme, /not a live endpoint/i);
  assert.match(archiveReadme, /payment availability[\s\S]*?current Obsidian-backed/i);
  assert.match(archiveReadme, /Do not deploy this directory as a Neon Function/i);
});

test("the current account interface never uses the retired payment-status route", () => {
  assert.doesNotMatch(accountSource, /\/payments\/current/);
  assert.doesNotMatch(accountSource, /\/payments\/verify/);
  assert.match(accountSource, /Only the signed Stripe webhook can activate an account/);
  assert.match(accountSource, /This redirect is not proof of payment/);
  assert.match(accountSource, /Try signing in after confirmation/);
});
