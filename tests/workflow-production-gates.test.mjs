import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../.github/workflows/bundle-hub-api.yml", import.meta.url), "utf8");

test("live production checks require a manual dispatch and explicit opt-in", () => {
  assert.match(workflow, /run_live_checks:[\s\S]*?default: false[\s\S]*?type: boolean/);
  assert.match(workflow, /run_admin_live_checks:[\s\S]*?default: false[\s\S]*?type: boolean/);
  for (const name of [
    "Verify live ADMIN setup status and fail-closed session routes",
    "Verify live Core health and public plan catalogue before browser tests",
    "Measure progressive read-only Core and Finance edge load",
    "Smoke-test the live Southstabr Core API",
    "Smoke-test authenticated membership boundaries",
    "Smoke-test registration, payment and cookie safety boundaries",
    "Smoke-test central Core product authorisation",
    "Smoke-test published Southstabr pages",
    "Browser-check the published legal documents"
  ]) {
    const start = workflow.indexOf("      - name: " + name + "\n");
    assert.notEqual(start, -1, "Missing live production step: " + name);
    const next = workflow.indexOf("\n      - name:", start + 1);
    const block = workflow.slice(start, next > -1 ? next : workflow.length);
    assert.match(block, /if: github\.event_name == 'workflow_dispatch' && inputs\.run_live_checks == true/,
      name + " must not run on automatic pushes");
    if (name.startsWith("Verify live ADMIN")) {
      assert.match(block, /inputs\.run_admin_live_checks == true/,
        "Legacy ADMIN diagnostics require their own opt-in");
    }
  }
  for (const job of ["live-data-infrastructure:", "live-language-preference-route:"]) {
    const start = workflow.indexOf(job);
    assert.notEqual(start, -1, "Missing gated job: " + job);
    const rest = workflow.slice(start);
    const nextJob = /\n  [A-Za-z0-9_-]+:\n/.exec(rest.slice(job.length));
    const block = rest.slice(0, nextJob ? job.length + nextJob.index : rest.length);
    assert.match(block, /if: github\.event_name == 'workflow_dispatch' && inputs\.run_live_checks == true/);
  }
});

test("the manual load probe targets Obsidian D1 and never the retired Neon endpoint script", () => {
  assert.match(workflow, /node scripts\/obsidian-load-smoke\.mjs/);
  assert.doesNotMatch(workflow, /neon-load-smoke/);
  assert.doesNotMatch(workflow, /Check live Neon DIRECTORY and all three account shards/);
});
