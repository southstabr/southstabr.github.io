import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, script, css, language, reference] = await Promise.all([
  readFile(new URL("../admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../admin/admin.mjs", import.meta.url), "utf8"),
  readFile(new URL("../admin/admin.css", import.meta.url), "utf8"),
  readFile(new URL("../admin/obsidian-language.mjs", import.meta.url), "utf8"),
  readFile(new URL("../admin/obsidian-reference.mjs", import.meta.url), "utf8")
]);

test("administrator workspace is a protected file explorer with an editable Obsidian Script IDE", () => {
  assert.match(html, /id="admin-sidebar"/);
  assert.match(html, /id="menu-toggle"/);
  assert.match(html, /data-folder-toggle="workspace"/);
  assert.match(html, /data-file="main-script"/);
  assert.match(html, /data-file="language-reference"/);
  assert.match(html, /data-file="system-example"/);
  assert.match(html, /data-file="plans-example"/);
  assert.match(html, /data-file="areas-example"/);
  assert.match(html, /id="obsidian-editor"/);
  assert.match(script, /obsidian\.config\.theme/);
  assert.match(script, /obsidian\.config\.language/);
  assert.match(script, /setTheme:value=>window\.SouthstarLanguage/);
  assert.match(script, /setLanguage:value=>window\.SouthstarLanguage/);
  assert.match(html, /id="console-run"/);
  assert.match(html, /id="console-output"/);
  assert.match(html, /id="console-problems"/);
  assert.match(html, /id="console-history"/);
  assert.match(html, /data-terminal-tab="history"/);
  assert.match(html, /data-console-pane="explorer"/);
  assert.match(html, /data-console-pane="editor"/);
  assert.match(html, /data-console-pane="terminal"/);
  assert.match(html, /data-console-pane="preview"/);
  assert.match(html, /data-active-pane="editor"/);
  assert.match(html, /class="tree-file is-selected"[^>]*data-file="main-script"/);
  assert.doesNotMatch(html, /class="bottom-nav"/);
  assert.doesNotMatch(html, /class="archive-folder-list"/);
  assert.match(script, /function updateConsoleSelection\(fileId\)/);
  assert.match(script, /async function runObsidianScript\(file\)/);
  assert.match(script, /executeObsidianScript\(source/);
  assert.match(script, /function renderScriptEditor\(\)/);
  assert.match(script, /function renderScriptSuggestions\(\)/);
  assert.match(script, /function validateObsidianSource\(source\)/);
  assert.match(script, /function renderConsoleHistory\(\)/);
  assert.match(script, /function renderConsoleChart\(event\)/);
  assert.match(script, /function renderConsolePanel\(event\)/);
  assert.match(script, /function renderConsoleMetric\(event\)/);
  assert.match(script, /async function endAdministratorSession\(\)/);
  assert.match(script, /accountConfirmLogout.addEventListener/);
  assert.match(html, /Nenhum cadastro ou dado será apagado/i);
  assert.match(script, /api\("\/admin\/auth\/logout"/);
});

test("the mobile workspace has dedicated Explorer, Editor, Preview and Terminal panes", () => {
  assert.match(html, /class="console-mobile-tabs"/);
  assert.match(css, /\.console-body\[data-active-pane="explorer"\]/);
  assert.match(css, /\.console-body\[data-active-pane="editor"\]/);
  assert.match(css, /\.console-body\[data-active-pane="terminal"\]/);
  assert.match(css, /\.console-body\[data-active-pane="preview"\]/);
  assert.match(css, /\.script-editor-shell/);
  assert.match(css, /\.script-editor-highlight/);
  assert.match(css, /html\[data-device-class="handheld"\]/);
  assert.match(css, /script-editor-shell textarea\{[\s\S]*font-size:14px!important/);
  assert.match(css, /terminal-event pre\{font-size:12px!important/);
  assert.match(css, /--ide-bg:#050709/);
  assert.match(css, /zoom:var\(--adaptive-ui-scale,1\)/);
  assert.match(css, /var\(--adaptive-screen-height,100dvh\)/);
  assert.match(html, /data-theme="dark"/);
  assert.match(html, /content="#080a0b"/);
  assert.match(css, /\.script-suggestions/);
  assert.match(css, /\.console-terminal/);
  assert.match(css, /\.console-statusbar/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /@media\(max-width:380px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});

test("the admin is an immersive full-screen IDE with no website header or footer", () => {
  assert.match(html, /class="ide-root"/);
  assert.match(html, /class="ide-titlebar"/);
  assert.match(html, /class="ide-editor-tabs"/);
  assert.match(html, /class="console-mobile-tabs"/);
  assert.match(html, /class="console-tree"/);
  assert.match(html, /class="console-terminal"/);
  assert.match(html, /class="console-statusbar"/);
  assert.match(html, /id="console-preview-pane"/);
  assert.doesNotMatch(html, /class="topbar"/);
  assert.doesNotMatch(html, /class="sidebar-footer"/);
  assert.doesNotMatch(html, /<footer\b/);
  assert.doesNotMatch(html, /class="page-shell"/);
  assert.match(css, /\.ide-root\{[\s\S]*position:fixed/);
  assert.match(css, /grid-template-columns:44px 218px minmax\(0,1fr\)/);
  assert.match(css, /grid-template-columns:40px minmax\(0,1fr\)/);
});

test("the workspace preserves colour themes, language and device guards", () => {
  assert.match(html, /tv-access-guard\.js/);
  assert.match(html, /public-page-motion-boot\.js/);
  assert.match(html, /adaptive-layout\.css/);
  assert.match(html, /foundation\.css/);
  assert.match(html, /root\.dataset\.deviceClass = "handheld"/);
  assert.match(html, /id="alerts-toggle"/);
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /--ide-editor/);
  assert.match(script, /southstar:languagechange/);
  assert.match(script, /SouthstarLanguage/);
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
  assert.match(script, /api\("\/admin\/contests\?status=" \+ encodeURIComponent\(contestStatusFilter\)/);
  assert.match(script, /api\("\/admin\/audit"/);
  assert.match(script, /api\("\/admin\/plans"/);
  assert.match(script, /api\("\/admin\/areas"/);
  assert.doesNotMatch(script, /\bfetch\s*\(/);
  assert.doesNotMatch(script, /DATABASE_URL|postgres:\/\/|d1_query|\.prepare\(/i);
  assert.doesNotMatch(script, /\/admin\/(?:accounts|commercial)(?:["?])/);
});

test("contest review requires a reasoned opinion and sends a scoped decision through Core", () => {
  assert.match(script, /function renderCartReview/);
  assert.match(script, /occurrenceId/);
  assert.match(script, /source_session_event_id/);
  assert.match(script, /data-contest-proposal/);
  assert.match(script, /lines\.length < 10/);
  assert.match(script, /proposal\.length < 100/);
  assert.match(script, /proposal\.includes\(item\.occurrence_id\)/);
  assert.match(script, /proposal\.includes\(item\.source_session_event_id\)/);
  assert.match(script, /\["support_customer","reject_customer"\]/);
  assert.match(script, /api\("\/admin\/contests\/review"/);
  assert.match(script, /O Obsidian fará a reavaliação independente/);
});

test("Obsidian Script language and reference stay coupled", () => {
  assert.match(language, /export const LANGUAGE_COMMANDS/);
  assert.match(language, /export async function executeObsidianScript/);
  assert.match(language, /export function parseObsidianScript/);
  assert.match(language, /MAX_SOURCE_LENGTH = 12000/);
  assert.match(language, /MAX_STATEMENTS = 60/);
  assert.match(language, /MAX_CALLS = 24/);
  assert.match(language, /MAX_ROWS = 500/);
  assert.match(language, /obsidian\.config\.theme/);
  assert.match(language, /obsidian\.config\.language/);
  assert.match(reference, /CATÁLOGO DE 42 COMANDOS/);
  assert.match(reference, /obsidian\.config\.theme/);
  assert.match(reference, /obsidian\.config\.language/);
  assert.match(reference, /LANGUAGE_COMMANDS\.flatMap/);
  assert.match(reference, /OBSIDIAN SCRIPT · REFERÊNCIA DA LINGUAGEM/);
  assert.doesNotMatch(language, /\beval\s*\(|new Function\s*\(/);
  assert.doesNotMatch(language, /\bfetch\s*\(/);
  assert.doesNotMatch(language, /DATABASE_URL|postgres:\/\/|\.prepare\(/i);
});

test("the administrator workspace remains locked until the server confirms the ADMIN session", () => {
  assert.match(script, /api\("\/admin\/auth\/me"/);
  assert.match(script, /result\.user\?\.role === "admin"/);
  assert.match(script, /window\.location\.replace\("https:\/\/southstabr\.github\.io\/"\)/);
  assert.match(script, /dashboardLayout\.hidden = true/);
  assert.match(script, /sidebar\.hidden = true/);
  assert.match(script, /async function verifyAdminSession\(\)/);
  assert.match(script, /let sessionCheckInFlight = null/);
  assert.match(script, /refreshTimer = setInterval\(\(\) => \{/);
  assert.match(script, /void verifyAdminSession\(\)\.then\(valid => \{/);
  assert.match(script, /if \(valid\) void refreshActiveView\(\)/);
  assert.match(script, /document\.visibilityState === "visible" && !dashboardLayout\.hidden/);
  assert.match(script, /function lockAdminWorkspace\(error\)/);
  assert.match(script, /if \(refreshTimer\) clearInterval\(refreshTimer\)/);
  assert.doesNotMatch(script, /setInterval\(\(\) => void refreshActiveView\(\),60000\)/);
});

test("administrator session failure renders a dedicated accessible recovery screen", () => {
  assert.match(script, /function renderAdminAccessError\(error\)/);
  assert.match(script, /access-error__panel/);
  assert.match(script, /access-error__mark/);
  assert.match(script, /access-error__assurance/);
  assert.match(script, /access-error__retry/);
  assert.match(script, /retry\.addEventListener\("click"/);
  assert.match(script, /startInProgress/);
  assert.match(script, /accessError\.replaceChildren\(panel\)/);
  assert.match(script, /assuranceDetail\.textContent/);
  assert.match(script, /The workspace is locked until the administrator session can be confirmed/);
  assert.doesNotMatch(script, /assurance\.innerHTML/);
  assert.doesNotMatch(script, /No administrative content was opened or exposed/);
  assert.match(css, /\.access-error\{[\s\S]*min-height:100dvh/);
  assert.match(css, /\.access-error__panel/);
  assert.match(css, /\.access-error__assurance/);
  assert.match(css, /\.access-error__retry:focus-visible/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.doesNotMatch(script, /accessError\.textContent = isCapacityDenial/);
});

test("administrator operation feedback is routed through the shared ESTRELA message controller", async () => {
  const source = await readFile(new URL("../admin/admin.mjs", import.meta.url), "utf8");
  assert.match(source,/window\.SouthstabrEstrela/);
  assert.match(source,/estrela\.notifyMessage\(value/);
  assert.match(source,/admin-dashboard-message/);
});
