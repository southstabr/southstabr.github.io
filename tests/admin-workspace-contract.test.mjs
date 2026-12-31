import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, script, css] = await Promise.all([
  readFile(new URL("../admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../admin/admin.mjs", import.meta.url), "utf8"),
  readFile(new URL("../admin/admin.css", import.meta.url), "utf8")
]);

test("ADMIN workspace has no separate sign-in surface", () => {
  assert.doesNotMatch(html, /auth-layout|auth-card|Entre pela sua conta|Ir para entrar/);
  assert.match(script, /window\.location\.replace\("\/account\/\?mode=login&next=%2Fadmin%2F"/);
});

test("ADMIN workspace exposes logout, theme and language controls", () => {
  assert.match(html, /id="logout-button"/);
  assert.match(html, /id="theme-toggle"/);
  assert.match(html, /id="language-select"/);
  assert.match(script, /\/admin\/auth\/logout/);
  assert.match(script, /SouthstarLanguage\.setTheme/);
  assert.match(script, /SouthstarLanguage\.setLanguage/);
});

test("overview visualises only source-backed shard counts and never invents online presence", () => {
  assert.match(script, /renderShardDistribution/);
  assert.match(script, /total_users/);
  assert.match(script, /active_users/);
  assert.match(script, /Telemetria de presença não conectada/);
  assert.doesNotMatch(script, /Math\.random|faker|mockOnline|onlineUsers\s*=\s*\d/);
});

test("workspace has responsive and light/dark theme foundations", () => {
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /:focus-visible/);
});
