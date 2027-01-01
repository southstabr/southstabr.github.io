import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, script, css] = await Promise.all([
  readFile(new URL("../admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../admin/admin.mjs", import.meta.url), "utf8"),
  readFile(new URL("../admin/admin.css", import.meta.url), "utf8")
]);

test("administrator workspace uses a lateral folder menu instead of bottom navigation", () => {
  const views = [...html.matchAll(/data-view="(overview|monitoring|settings)"/g)].map(match => match[1]);
  assert.deepEqual(views, ["overview", "monitoring"]);
  assert.match(html, /id="admin-sidebar"/);
  assert.match(html, /id="menu-toggle"/);
  assert.match(html, /class="archive-folder-list"/);
  assert.match(html, /data-tool="contests"/);
  assert.match(html, /data-tool="quarantine"/);
  assert.match(html, /id="account-toggle"/);
  assert.match(html, /id="account-delete"/);
  assert.match(html, /id="account-confirm-logout"/);
  assert.doesNotMatch(html, /class="bottom-nav"/);
  assert.match(css, /\.admin-sidebar\{position:fixed/);
  assert.match(css, /\.archive-folder-trigger/);
  assert.match(css, /\.account-delete/);
  assert.match(script, /function openSidebar\(\)/);
  assert.match(script, /function setSelectedArchiveTool\(tool\)/);
  assert.match(script, /async function endAdministratorSession\(\)/);
  assert.match(script, /accountConfirmLogout.addEventListener/);
  assert.match(html, /nenhum cadastro ou dado será apagado/i);
  assert.match(script, /api\("\/admin\/auth\/logout"/);
  assert.match(script, /function closeSidebar\(\)/);
  assert.doesNotMatch(html, /Configurações/);
});

test("the workspace preserves the shared header, theme, language and handheld layout", () => {
  assert.match(html, /tv-access-guard\.js/);
  assert.match(html, /public-page-motion-boot\.js/);
  assert.match(html, /adaptive-layout\.css/);
  assert.match(html, /foundation\.css/);
  assert.match(html, /root\.dataset\.deviceClass = "handheld"/);
  assert.match(html, /id="alerts-toggle"/);
  assert.match(html, /id="account-toggle"/);
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /\.topbar\{\s*position:sticky/);
});

test("the overview consumes only the server-approved Obsidian projection", () => {
  const start = script.indexOf("function renderOverview(data)");
  const end = script.indexOf("function buildAlerts", start);
  assert.ok(start >= 0 && end > start);
  const view = script.slice(start, end);
  assert.match(view, /data\.ok !== true/);
  assert.match(view, /data\.available/);
  assert.match(view, /data\.status/);
  assert.match(view, /data\.administratorActionRequired/);
  assert.match(view, /data\.sampledAt/);
  assert.match(view, /Dados administrativos mínimos/);
  assert.match(view, /projectionStateMarkup\("Obsidian"/);
  assert.doesNotMatch(view, /registeredUsers|onlineUsers|concurrentSessions|activeOperations|queuedOperations|peakDataOperations/);
  assert.doesNotMatch(view, /history|dailyHistory|chartMarkup|accountId|userId|username/i);
});

test("monitoring displays only platform, Finance and Obsidian status, never internal measurements", () => {
  const start = script.indexOf("function renderMonitoring(metrics, overview)");
  const end = script.indexOf("function renderSettingsHome()", start);
  assert.ok(start >= 0 && end > start);
  const view = script.slice(start, end);
  assert.match(view, /overview\?\.platformStatus/);
  assert.match(view, /overview\?\.financeStatus/);
  assert.match(view, /metrics\?\.status/);
  assert.match(view, /administratorActionRequired/);
  assert.match(view, /projectionStateMarkup/);
  assert.doesNotMatch(view, /history|dailyHistory|registeredUsers|onlineUsers|concurrentSessions|activeOperations|queuedOperations|penalties|contests|accountId|userId|username/i);
  assert.doesNotMatch(view, /chartMarkup|aggregate-grid|incident-list|DIRECTORY|ACCOUNTS [ABC]|D1-6/i);
});

test("projection failure, stale or unknown readings never become fabricated healthy or unhealthy metrics", () => {
  assert.match(script, /function renderUnavailableProjection/);
  assert.match(script, /function normaliseProjectionState/);
  assert.match(script, /Estado não confirmado/);
  assert.match(script, /function projectionNotice/);
  assert.match(script, /A leitura não confirmou um estado operacional/);
  assert.match(script, /administratorActionRequired/);
  assert.match(script, /function requestErrorMessage/);
  assert.match(script, /QUEUE_WAIT_EXPIRED/);
  assert.match(script, /DECISION_TIMEOUT/);
  assert.match(script, /Obsidian temporariamente limitado/);
  assert.doesNotMatch(script, /\[429,503,504\]/);
  assert.doesNotMatch(script, /Math\.random|faker|mockOnline|onlineUsers\s*=\s*\d/);
});

test("the browser uses only the authenticated Core ingress client and no direct database access", () => {
  assert.match(script, /import \{ coreRequest as api \}/);
  assert.match(script, /api\("\/admin\/metrics"/);
  assert.match(script, /api\("\/admin\/overview"/);
  assert.match(script, /api\("\/admin\/contests\?status=pending"/);
  assert.match(script, /api\("\/admin\/audit"/);
  assert.match(script, /api\("\/admin\/plans"/);
  assert.match(script, /api\("\/admin\/areas"/);
  assert.doesNotMatch(script, /\bfetch\s*\(/);
  assert.doesNotMatch(script, /DATABASE_URL|postgres:\/\/|d1_query|\.prepare\(/i);
  assert.doesNotMatch(script, /\/admin\/(?:accounts|commercial)(?:["?])/);
});

test("settings retains dedicated workflows and its review cart cannot execute a final contest decision", () => {
  assert.match(script, /\["contests","Contestações"/);
  assert.match(script, /\["audit","Histórico administrativo"/);
  assert.match(script, /\["plans","Planos e catálogo"/);
  assert.match(script, /\["areas","Áreas e capacidade"/);
  assert.match(script, /function renderCartReview/);
  assert.match(script, /occurrence_number/);
  assert.match(script, /occurrence_type/);
  assert.match(script, /Enviar para reavaliação/);
  assert.match(script, /disabled aria-disabled="true"/);
  assert.doesNotMatch(script, /api\("\/admin\/contests\/review"/);
});

test("the visual system remains flat, responsive and accessible", () => {
  assert.match(css, /--line:/);
  assert.match(css, /\.database-list/);
  assert.match(css, /\.tool-index/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /@media\(max-width:380px\)/);
  assert.match(css, /overflow-x:hidden/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.doesNotMatch(css, /box-shadow:0 18px 50px/);
  assert.doesNotMatch(html, /class="card|class="dashboard-card/);
});

test("the administrator workspace remains locked until the server confirms the ADMIN session", () => {
  assert.match(script, /api\("\/admin\/auth\/me"\)/);
  assert.match(script, /result\.user\?\.role === "admin"/);
  assert.match(script, /window\.location\.replace\("https:\/\/southstabr\.github\.io\/"\)/);
  assert.match(script, /dashboardLayout\.hidden = true/);
  assert.match(script, /sidebar\.hidden = true/);
});
