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
  assert.ok(html.includes("public-page-motion-boot.js"));
  assert.ok(html.includes("adaptive-layout.css"));
  assert.ok(html.includes("foundation.css"));
  assert.ok(html.includes('class="workspace-page"'));
  assert.match(html, /root\.dataset\.deviceClass = "handheld"/);
  assert.match(script, /window\.location\.replace\("\/account\/\?mode=login&next=%2Fadmin%2F"/);
});

test("administrator workspace exposes logout, theme and language controls", () => {
  assert.match(html, /id="logout-button"/);
  assert.match(html, /Área administrativa/);
  assert.match(html, /Administrador <span aria-hidden="true">·<\/span> Obsidian/);
  assert.match(html, /SOUTHSTABR · ÁREA ADMINISTRATIVA/);
  assert.doesNotMatch(html, /proprietário|Proprietário/);
  assert.doesNotMatch(script, /Owner workspace|Owner dashboard|Sole owner|Central do proprietário|Painel do proprietário|Proprietário único/);
  assert.doesNotMatch(html, /id="theme-toggle"|id="language-select"|<select/);
  assert.match(script, /api\("\/admin\/auth\/logout", \{ method: "POST" \}\)/);
  assert.match(script, /result\?\.ok !== true/);
  assert.match(script, /window\.__southstabrReleasePreloader\?\.\(\)/);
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

test("administrator workspace stays responsive with matching chart hierarchy and both themes", () => {
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /@media\(max-width:680px\)/);
  assert.match(css, /html\[data-device-class="handheld"\]/);
  assert.match(css, /grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /\.topbar\{min-height:64px;flex-wrap:nowrap/);
  assert.match(css, /\.topbar-right \{display:flex;align-items:center;justify-content:flex-end/);
  assert.match(css, /\.workspace-presence \{display:none\}/);
  assert.match(css, /language-transition__exchange/);
  assert.match(css, /southstar-theme-fade-out/);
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

test("owner preference controls reuse the homepage switcher and transition runtime", async () => {
  const runtime = await readFile(new URL("../assets/js/shared/language-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /const ownerWorkspace = normalisePathname\(window\.location\.pathname\) === "\/admin"/);
  assert.match(runtime, /"\/admin":".topbar-right"/);
  assert.match(runtime, /host\.insertBefore\(switcher, logoutControl\)/);
});
