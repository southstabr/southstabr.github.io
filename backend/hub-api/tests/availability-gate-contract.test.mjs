import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const shared = new URL("../../../assets/js/shared/", import.meta.url);
const api = await readFile(new URL("core-api.js", shared), "utf8");
const gate = await readFile(new URL("availability-gate.js", shared), "utf8");
const styles = await readFile(new URL("../../../assets/css/availability-gate.css", import.meta.url), "utf8");
const admin = await readFile(new URL("../../../admin/admin.mjs", import.meta.url), "utf8");
const dashboard = await readFile(new URL("../../../assets/js/dashboard.js", import.meta.url), "utf8");
const auth = await readFile(new URL("../../../assets/js/auth/auth-app.mjs", import.meta.url), "utf8");
const globalCompatibility = await readFile(new URL("../../../assets/js/global-compatibility.js", import.meta.url), "utf8");

test("Core API opens the shared gate only for an explicitly global availability signal", () => {
  assert.match(api, /isGlobalAvailabilityResponse\(response, data\)/);
  assert.doesNotMatch(api, /capacityCodes/);
  assert.match(api, /showAvailabilityGate/);
  assert.match(api, /clearAvailabilityGate/);
});

test("the global availability screen is arbitrated by ESTRELA while its own recovery probe stays specialised", () => {
  assert.match(gate, /import \{ getEstrela \} from "\.\.\/estrela\/interface-100\.mjs\?v=20270102-interface100-r4"/);
  assert.match(gate, /claimExternalScreen\("ER-051"/);
  assert.match(gate, /onActivate: lockBackground/);
  assert.match(gate, /onDeactivate: unlockBackground/);
  assert.match(gate, /function isGatePresented\(/);
  assert.match(gate, /function checkRecovery\(/);
  assert.match(gate, /RECOVERY_CONFIRMATION_MS = 7000/);
  assert.match(gate, /externalScreenToken/);
});

test("the shared gate protects all product routes but exempts both legal documents", () => {
  assert.match(gate, /new Set\(\["\/terms", "\/terms\/index\.html", "\/privacy", "\/privacy\/index\.html"\]\)/);
  assert.match(gate, /aria-modal/);
  assert.match(gate, /function scheduleRecoveryCheck\(/);
  assert.match(gate, /Math\.min\(120000/);
  assert.match(gate, /SouthstabrAvailabilityGate/);
});

test("availability screen has responsive, accessible and reduced-motion styling", () => {
  assert.match(styles, /\.availability-gate\[hidden\]/);
  assert.match(styles, /@media \(max-width: 380px\)/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
});

test("the browser availability contract accepts only global scopes and known global 503 reasons", async () => {
  const contract = await readFile(new URL("../../../assets/js/shared/availability-contract.js", import.meta.url), "utf8");
  assert.match(contract, /response\?\.status !== 503/);
  assert.match(contract, /GLOBAL_SCOPES/);
  assert.doesNotMatch(contract, /GLOBAL_CAPACITY_LIMIT|QUEUE_FULL|P1_RATE_LIMIT|neon_unavailable/);
});

test("the administrator workspace resumes its authentication or active view after recovery", () => {
  assert.match(gate, /southstabr:availability-restored/);
  assert.match(admin, /addEventListener\("southstabr:availability-restored"/);
  assert.match(admin, /void refreshActiveView\(\)/);
});

test("Dashboard pauses repeated identity probes during outages and resumes after recovery", () => {
  assert.match(dashboard, /window\.SouthstabrAvailabilityGate\?\.isActive\?\.\(\)/);
  assert.match(dashboard, /southstabr:availability-restored/);
});

test("customer authentication and public route guards resume after recovery", () => {
  assert.match(auth, /addEventListener\("southstabr:availability-restored"/);
  assert.match(globalCompatibility, /addEventListener\("southstabr:availability-restored"/);
});

test("the outage screen is minimal, reloadable, monochrome and follows shared preferences", () => {
  assert.match(gate, /data-availability-title/);
  assert.match(gate, /data-availability-body/);
  assert.match(gate, /data-availability-reload/);
  assert.match(gate, /window\.location\.reload\(\)/);
  assert.doesNotMatch(gate, /data-availability-waiting|data-availability-language|data-availability-theme/);
  assert.match(gate, /Estamos enfrentando problemas\./);
  assert.match(gate, /We’re experiencing problems\./);
  assert.match(gate, /Estamos teniendo problemas\./);
  assert.match(styles, /background: #fff/);
  assert.match(styles, /background: #080808/);
  assert.match(styles, /html\[data-theme="dark"\] \.availability-gate/);
  assert.match(styles, /\.availability-gate__reload/);
  assert.doesNotMatch(styles, /availability-gate__waiting|radial-gradient|#276a4a|#9bd4ae/);
});
test("a hidden outage gate cannot intercept controls when its stylesheet fails to load", () => {
  assert.match(gate, /display:none;pointer-events:none/);
  assert.match(gate, /gate\.style\.display = "grid"/);
  assert.match(gate, /gate\.style\.pointerEvents = "auto"/);
  assert.match(gate, /gate\.style\.display = "none"/);
  assert.match(gate, /gate\.style\.pointerEvents = "none"/);
});
