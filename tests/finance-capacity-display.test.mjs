import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { formatFinanceCapacity } from "../assets/js/shared/finance-capacity-presentation.mjs";

test("Finance capacity presentation shows coordinator state, percentage and admission permissions", () => {
  const result = formatFinanceCapacity({
    state:"pressure",loadScore:92,newSessionsAllowed:false,readsAllowed:true,writesAllowed:true
  },"en-CA");
  assert.equal(result.state,"pressure");
  assert.match(result.text,/Under pressure/);
  assert.match(result.text,/92\/100/);
  assert.match(result.text,/New sessions: paused/);
  assert.match(result.text,/Reads: allowed/);
  assert.match(result.text,/Writes: allowed/);
});

test("Finance capacity presentation localizes Portuguese and Argentine Spanish", () => {
  assert.match(formatFinanceCapacity({state:"critical",loadScore:100,newSessionsAllowed:false,readsAllowed:false,writesAllowed:false},"pt-BR").text,/Crítico/);
  assert.match(formatFinanceCapacity({state:"pressure",loadScore:85,newSessionsAllowed:false,readsAllowed:true,writesAllowed:true},"es-AR").text,/Bajo presión/);
});

test("Finance capacity clamps untrusted values and never infers database failure from missing telemetry", () => {
  const result=formatFinanceCapacity({state:"normal",loadScore:999,newSessionsAllowed:null,readsAllowed:null,writesAllowed:null},"en-CA");
  assert.match(result.text,/100\/100/);
  assert.match(result.text,/unverified/);
  const missing=formatFinanceCapacity(null,"en-CA");
  assert.equal(missing.state,"unknown");
  assert.match(missing.text,/does not, by itself, mean the database is unavailable/);
});

test("dashboard binds the Finance capacity indicator only to the Obsidian Finance status", async () => {
  const html=await readFile(new URL("../dashboard/index.html",import.meta.url),"utf8");
  const js=await readFile(new URL("../assets/js/dashboard.js",import.meta.url),"utf8");
  const css=await readFile(new URL("../assets/css/system/dashboard.css",import.meta.url),"utf8");
  assert.match(html,/id="storage-finance-capacity"/);
  assert.match(js,/item\.capacity/);
  assert.match(js,/formatFinanceCapacity/);
  assert.match(css,/storage-capacity-indicator\[hidden\]\{display:none;\}/);
  assert.match(css,/storage-capacity-indicator/);
  assert.match(js,/renderCapacityIndicator\(capacityNode/);
  assert.match(js,/presentation\.state===\"critical\"\?\"blocked\"/);
});
