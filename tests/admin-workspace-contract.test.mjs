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
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  assert.ok(html.includes("tv-access-guard.js"));
  assert.match(script, /window\.location\.replace\("\/account\/\?mode=login&next=%2Fadmin%2F"/);
});

test("owner workspace exposes logout, theme and language controls", () => {
  assert.match(html, /id="logout-button"/);
  assert.match(html, /id="theme-toggle"/);
  assert.match(html, /id="language-select"/);
  assert.match(script, /\/admin\/auth\/logout/);
  assert.match(script, /SouthstarLanguage\.setTheme/);
  assert.match(script, /SouthstarLanguage\.setLanguage/);
  assert.match(script, /dashboardUsername\.textContent = user\?\.username \|\| "southstabr\.owner"/);
});

test("dashboard shows only Obsidian telemetry placeholders and never fabricates metrics", () => {
  assert.match(script, /Usuários cadastrados/);
  assert.match(script, /Usuários online agora/);
  assert.match(script, /Intensidade do fluxo/);
  assert.match(script, /Aguardando dados do Obsidian/);
  assert.match(script, /rota administrativa autorizada/);
  assert.doesNotMatch(script, /total_users|active_users|Math\.random|faker|mockOnline|onlineUsers\s*=\s*\d/);
  assert.doesNotMatch(script, /api\("\/admin\/overview"/);
});

test("dashboard is chart-only and has no unfinished management navigation", () => {
  assert.match(html, /id="dashboard-content"/);
  assert.doesNotMatch(html, /data-panel=|Contas|Planos e áreas|Infraestrutura|Registro de auditoria/);
  assert.match(script, /chartPanel\("BASE DE USUÁRIOS"/);
  assert.match(script, /chartPanel\("PRESENÇA"/);
  assert.match(script, /chartPanel\("FLUXO OPERACIONAL"/);
});

test("owner workspace stays responsive with matching chart hierarchy and both themes", () => {
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /@media\(max-width:680px\)/);
  assert.match(css, /@media\(max-width:360px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /\.chart-panel--wide/);
  assert.match(css, /\.analytics-grid/);
  assert.match(css, /\.chart-panel,.chart-panel--wide\{grid-column:1\}/);
});

test("dashboard never exposes itself when the owner session cannot be verified", () => {
  assert.match(script, /if \(error\.status === 401 \|\| error\.status === 403\)/);
  assert.match(script, /dashboardLayout\.hidden = true/);
  assert.match(script, /accessError\.hidden = false/);
});
