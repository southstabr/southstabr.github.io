import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("customer-facing requests use the Obsidian Core ingress, never the retired Neon API", async () => {
  const core = await read("../assets/js/shared/core-api.js");
  const auth = await read("../assets/js/auth/auth-app.mjs");
  assert.match(core, /CORE_API_BASE\s*=\s*["']https:\/\/southstabr-core-ingress\.southstabr-api\.workers\.dev["']/);
  assert.match(core, /fetch\(CORE_API_BASE\s*\+/);
  assert.match(auth, /coreRequest/);
  assert.doesNotMatch(core + auth, /DATABASE_URL|@neondatabase|HUB_VERIFY_URL|STRIPE_SECRET_KEY/);
});

test("ADMIN visibility is based on the private Obsidian session endpoint and handles expired sessions", async () => {
  const admin = await read("../admin/admin.mjs");
  assert.match(admin, /api\(["']\/admin\/auth\/me["']/);
  assert.match(admin, /setInterval\(\(\)\s*=>/);
  assert.match(admin, /window\.location\.replace\(["']https:\/\/southstabr\.github\.io\//);
  assert.match(admin, /error\?\.status === 401 \|\| error\?\.status === 403/);
  assert.doesNotMatch(admin, /localStorage/);
});

test("the old Hub backend is explicitly historical and is not executed by the active site workflow", async () => {
  const readme = await read("../backend/hub-api/README.md");
  const workflow = await read("../.github/workflows/bundle-hub-api.yml");
  assert.match(readme, /historical source and test material/i);
  assert.match(readme, /not a second production authentication backend/i);
  assert.match(readme, /No deployment bundle is produced from this historical source/i);
  assert.match(workflow, /tests\/active-core-contract\.test\.mjs/);
  assert.doesNotMatch(workflow, /working-directory:\s*backend\/hub-api[\s\S]{0,500}?npm (?:install|test)/);
  assert.doesNotMatch(workflow, /backend\/hub-api\/tests\/(?:commercial-operations|admin-commercial-control|recurring-billing|recurring-registration|area-access-contract)/);
  assert.match(workflow, /permissions:\s*\n\s+contents:\s*read/);
});

test("public source code contains no Stripe API secret key or server credential", async () => {
  const files = [
    "../assets/js/auth/auth-app.mjs",
    "../assets/js/dashboard.js",
    "../admin/admin.mjs",
    "../assets/js/shared/core-api.js"
  ];
  const contents = await Promise.all(files.map(read));
  for (const source of contents) {
    assert.doesNotMatch(source, /STRIPE_SECRET_KEY|sk_live_[A-Za-z0-9]+|rk_live_[A-Za-z0-9]+/);
    assert.doesNotMatch(source, /DATABASE_URL|NEON_DATABASE_URL/);
  }
});
