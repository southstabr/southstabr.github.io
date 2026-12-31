import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, script, css] = await Promise.all([
  readFile(new URL("../admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../admin/admin.mjs", import.meta.url), "utf8"),
  readFile(new URL("../admin/admin.css", import.meta.url), "utf8")
]);

test("administrator workspace has exactly three icon-only navigation areas", () => {
  const views = [...html.matchAll(/data-view="(overview|monitoring|settings)"/g)].map(match => match[1]);
  assert.deepEqual(views, ["overview", "monitoring", "settings"]);
  assert.match(html, /aria-label="Navegação administrativa"/);
  assert.match(html, /class="bottom-nav"/);
  assert.match(css, /\.bottom-nav\{\s*position:fixed/);
  assert.match(css, /\.nav-item\.is-active/);
  assert.match(css, /\.nav-item\.is-active svg\{transform:scale/);
  assert.doesNotMatch(html, /<span>(?:Visão geral|Monitoramento|Configurações)<\/span>/);
});

test("the workspace preserves the shared header, theme, language and handheld layout", () => {
  assert.match(html, /tv-access-guard\.js/);
  assert.match(html, /public-page-motion-boot\.js/);
  assert.match(html, /adaptive-layout\.css/);
  assert.match(html, /foundation\.css/);
  assert.match(html, /root\.dataset\.deviceClass = "handheld"/);
  assert.match(html, /id="alerts-toggle"/);
  assert.match(html, /id="logout-button"/);
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /\.topbar\{\s*position:sticky/);
});

test("the interface uses Braille-inspired numeric readouts with accessible Arabic numerals", () => {
  assert.match(script, /function brailleDigits/);
  assert.match(script, /"0":"⠚"/);
  assert.match(script, /"9":"⠊"/);
  assert.match(script, /class="braille-glyphs"/);
  assert.match(script, /is-updated/);
  assert.match(script, /metric-value--braille/);
  assert.match(script, /index === 1 \|\| index === 2/);
  assert.match(script, /metric-latin--large/);
  assert.match(script, /aria-label="/);
});

test("all browser data requests use the existing Core ingress client", () => {
  assert.match(script, /import \{ coreRequest as api \}/);
  assert.match(script, /api\("\/admin\/metrics"/);
  assert.match(script, /api\("\/admin\/overview"/);
  assert.match(script, /api\("\/admin\/contests\?status=pending"/);
  assert.match(script, /api\("\/admin\/audit"/);
  assert.match(script, /api\("\/admin\/plans"/);
  assert.match(script, /api\("\/admin\/areas"/);
  assert.doesNotMatch(script, /\bfetch\s*\(/);
  assert.doesNotMatch(script, /DATABASE_URL|postgres:\/\/|d1_query|\.prepare\(/i);
});

test("dashboard values and charts come only from returned data and missing values remain missing", () => {
  assert.match(script, /data\.registeredUsers/);
  assert.match(script, /data\.onlineUsers/);
  assert.match(script, /data\.concurrentSessions/);
  assert.match(script, /Array\.isArray\(data\?\.history\)/);
  assert.match(script, /dailyHistory/);
  assert.match(script, /mergeDailyTrends/);
  assert.match(script, /data-client-range/);
  assert.match(script, /new_profiles/);
  assert.match(script, /chartMarkup\("Multas por dia"/);
  assert.match(script, /chartMarkup\("Decisões aprovadas por dia"/);
  assert.match(script, /chartMarkup\("Decisões rejeitadas por dia"/);
  assert.match(script, /acceptedContests/);
  assert.match(script, /rejectedContests/);
  assert.match(script, /safeCount/);
  assert.match(script, /A interface não estima, completa ou inventa valores ausentes/);
  assert.doesNotMatch(script, /Math\.random|faker|mockOnline|onlineUsers\s*=\s*\d/);
});

test("partial or denied Obsidian readings are never silently completed", () => {
  assert.match(script, /requestErrorMessage/);
  assert.match(script, /QUEUE_WAIT_EXPIRED/);
  assert.match(script, /DECISION_TIMEOUT/);
  assert.match(script, /Obsidian temporariamente limitado/);
  assert.doesNotMatch(script, /\[429,503,504\]/);
  assert.match(script, /function disclosureState/);
  assert.match(script, /Dados retidos pelo Obsidian/);
  assert.match(script, /Campos não disponibilizados/);
  assert.match(script, /partialFields/);
  assert.match(script, /dailyPresent/);
  assert.match(script, /hasHistoricalData/);
  assert.match(script, /metric-partial/);
  assert.match(script, /chart-partial/);
  assert.match(script, /Leitura bloqueada/);
  assert.match(script, /A resposta contém apenas parte dos campos esperados/);
});

test("monitoring exposes only aggregate customer and superficial infrastructure indicators", () => {
  assert.match(script, /function renderMonitoring/);
  assert.match(script, /function renderFlowLine/);
  assert.match(script, /CORE GATEWAY/);
  assert.match(script, /OBSIDIAN/);
  assert.match(script, /function databaseRows/);
  assert.match(script, /D1 \/ FINANCE/);
  assert.match(script, /D1-6 \/ TELEMETRIA/);
  assert.match(script, /aggregateMetric\(metrics, "registeredUsers"\)/);
  assert.match(script, /metrics\?\.disclosure\?\.level === "partial"/);
  assert.match(script, /aggregateMetric\(metrics, "activeCustomerProfiles"\)/);
  assert.match(script, /aggregateMetric\(metrics, "penaltiesTotal"\)/);
  assert.match(script, /aggregateMetric\(metrics, "penaltiesOpen"\)/);
  assert.match(script, /aggregateMetric\(metrics, "contests30d"\)/);
  assert.doesNotMatch(script, /account_username.*input|search.*account/i);
});

test("settings has dedicated tool interfaces and a review cart that cannot execute a final contest decision", () => {
  assert.match(script, /\["contests","Contestações"/);
  assert.match(script, /\["audit","Histórico administrativo"/);
  assert.match(script, /\["plans","Planos e catálogo"/);
  assert.match(script, /\["areas","Áreas e capacidade"/);
  assert.match(script, /function renderCartReview/);
  assert.match(script, /occurrence_number/);
  assert.match(script, /occurrence_type/);
  assert.match(script, /buildIncidentTimeline/);
  assert.match(script, /high_consumption/);
  assert.match(script, /temporarily_limited/);
  assert.match(script, /Enviar para reavaliação/);
  assert.match(script, /disabled aria-disabled="true"/);
  assert.doesNotMatch(script, /api\("\/admin\/contests\/review"/);
});

test("the visual system is flat, responsive and does not use generic cards", () => {
  assert.match(css, /--line:/);
  assert.match(css, /\.metric-grid/);
  assert.match(css, /\.chart-section/);
  assert.match(css, /\.database-list/);
  assert.match(css, /\.tool-index/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /@media\(max-width:380px\)/);
  assert.match(css, /width:min\(680px,100%\)/);
  assert.doesNotMatch(css, /chart-grid\{display:grid;grid-template-columns:repeat\(2/);
  assert.match(css, /overflow-x:hidden/);
  assert.doesNotMatch(css, /box-shadow:0 18px 50px/);
  assert.doesNotMatch(html, /class="card|class="dashboard-card/);
});

test("the administrator workspace stays fail-closed when the admin session cannot be verified", () => {
  assert.match(script, /api\("\/admin\/auth\/me"\)/);
  assert.match(script, /result\.user\?\.role === "admin"/);
  assert.match(script, /window\.location\.replace\("\/account\/\?mode=login&next=%2Fadmin%2F"\)/);
  assert.match(script, /dashboardLayout\.hidden = true/);
  assert.match(script, /bottomNav\.hidden = true/);
});
