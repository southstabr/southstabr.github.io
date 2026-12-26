import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../../../index.html", import.meta.url), "utf8");
const script = await readFile(new URL("../../../assets/js/main.js", import.meta.url), "utf8");

test("the public project showcase identifies Personal Dictionary and links to its published product", () => {
  assert.ok(page.includes('class="ecosystem-feature"'));
  assert.ok(page.includes("<h3>Personal Dictionary"));
  assert.ok(!page.includes('class="main-nav"'));
  assert.ok(page.includes('href="/dictionary/"'));
  assert.ok(page.includes("Explore Personal Dictionary"));
});

test("the public landing page redirects authenticated visitors to their account destination", () => {
  assert.ok(script.includes('hubRequest("/auth/me")'));
  assert.ok(script.includes('accessStatus === "active"'));
  assert.ok(script.includes("/dashboard/"));
  assert.ok(script.includes('accessStatus === "payment_pending"'));
  assert.ok(script.includes("/account/?payment=pending"));
  assert.ok(script.includes("/renewal/"));
});
