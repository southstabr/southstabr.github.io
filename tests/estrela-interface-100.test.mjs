import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ESTRELA_CATALOGUE, getEstrelaDefinition } from "../assets/js/estrela/interface-100.mjs";

test("Interface 100 contains exactly one immutable definition for every identifier",()=>{
  assert.equal(ESTRELA_CATALOGUE.length,100);
  assert.equal(new Set(ESTRELA_CATALOGUE.map(item=>item.id)).size,100);
  assert.equal(ESTRELA_CATALOGUE[0].id,"ER-001");
  assert.equal(ESTRELA_CATALOGUE.at(-1).id,"ER-100");
  for(let i=1;i<=100;i++) assert.ok(getEstrelaDefinition("ER-"+String(i).padStart(3,"0")));
  assert.equal(getEstrelaDefinition("ER-101"),null);
  assert.ok(ESTRELA_CATALOGUE.every(item=>Object.isFrozen(item)));
});

test("catalogue models success, pending, error, restriction and security as distinct visual states",()=>{
  for(const kind of ["success","pending","error","restriction","security","warning","information"])
    assert.ok(ESTRELA_CATALOGUE.some(item=>item.kind===kind),kind);
  assert.ok(ESTRELA_CATALOGUE.some(item=>item.key==="login_processing"&&item.presentation==="screen"));
  assert.ok(ESTRELA_CATALOGUE.some(item=>item.key==="operation_completed"&&item.kind==="success"));
  assert.ok(ESTRELA_CATALOGUE.some(item=>item.key==="navigation_processing"&&item.kind==="pending"));
});

test("each definition has valid priority, presentation and group metadata",()=>{
  assert.equal(new Set(ESTRELA_CATALOGUE.map(item=>item.group)).size,10);
  for(const item of ESTRELA_CATALOGUE){
    assert.match(item.priority,/^P[0-4]$/);
    assert.ok(["screen","notice"].includes(item.presentation));
    assert.ok(["error","success","pending","restriction","security","warning","information"].includes(item.kind));
  }
});

test("shared ESTRELA runtime is exposed as one instance for importing areas",async()=>{
  const source = await readFile(new URL("../assets/js/estrela/interface-100.mjs",import.meta.url),"utf8");
  assert.match(source,/export function getEstrela\(/);
  assert.match(source,/windowRef\.SouthstabrEstrela = sharedInstance/);
});
