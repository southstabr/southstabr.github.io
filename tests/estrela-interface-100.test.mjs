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

class FakeElement {
  constructor(tagName,ownerDocument){this.tagName=tagName.toUpperCase();this.ownerDocument=ownerDocument;this.children=[];this.childNodes=this.children;this.dataset={};this.attributes={};this.className="";this.textContent="";this.isConnected=false;this.parent=null;this.classList={add:(v)=>{this.className=[this.className,v].filter(Boolean).join(" ");},remove:(v)=>{this.className=this.className.split(" ").filter(x=>x!==v).join(" ");},toggle:(v,on)=>{this.classList[on?"add":"remove"](v);}};}
  setAttribute(k,v){this.attributes[k]=String(v);}
  getAttribute(k){return this.attributes[k]??null;}
  append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this;n.isConnected=this.isConnected;}}
  replaceChildren(...nodes){this.children=[];this.childNodes=this.children;this.append(...nodes);}
  addEventListener(){}
  remove(){if(this.parent){this.parent.children=this.parent.children.filter(x=>x!==this);this.parent.childNodes=this.parent.children;}this.isConnected=false;}
}
function fakeEnvironment(){
  const doc={createElement(tag){return new FakeElement(tag,doc);},body:null,documentElement:null};
  doc.body=new FakeElement("body",doc);doc.body.isConnected=true;
  doc.documentElement=new FakeElement("html",doc);doc.documentElement.isConnected=true;
  const win={setTimeout,clearTimeout};
  return {doc,win};
}
test("notice expiry, dismissal and success completion never strand a pending screen",async()=>{
  const {createEstrela}=await import("../assets/js/estrela/interface-100.mjs");
  const {doc,win}=fakeEnvironment();
  const estrela=createEstrela({documentRef:doc,windowRef:win});
  const operation=estrela.begin("ER-023",{operation:"test-login"});
  assert.equal(estrela.getState().activeScreen,"ER-023");
  assert.equal(await operation.succeed("ER-096","Access confirmed","Sign-in confirmed",5),true);
  assert.equal(estrela.getState().activeScreen,null);
  assert.deepEqual(estrela.getState().notices,[]);
  const token=estrela.notifyMessage("Temporary notice","information",{duration:5});
  assert.ok(estrela.getState().notices.includes("ER-100"));
  await new Promise(resolve=>setTimeout(resolve,15));
  assert.equal(estrela.getState().notices.includes("ER-100"),false);
  assert.equal(estrela.dismiss(token),false);
  estrela.destroy();
});
test("capacity indicators expose normal, regulated and blocked states per area",async()=>{
  const {createEstrela}=await import("../assets/js/estrela/interface-100.mjs");
  const {doc,win}=fakeEnvironment();
  const estrela=createEstrela({documentRef:doc,windowRef:win});
  const mount=doc.createElement("header");
  const finance=estrela.renderCapacityIndicator(mount,{area:"Finance",state:"normal"});
  const dictionary=estrela.renderCapacityIndicator(mount,{area:"PersonalDictionary",state:"regulated"});
  assert.equal(mount.children.length,2);
  assert.equal(finance.element.className,"estrela-capacity estrela-capacity--normal");
  assert.equal(dictionary.element.className,"estrela-capacity estrela-capacity--regulated");
  finance.update("blocked");
  assert.equal(finance.element.className,"estrela-capacity estrela-capacity--blocked");
  finance.destroy();
  assert.equal(mount.children.length,1);
  estrela.destroy();
});

test("ESTRELA keeps only three visible notices and lets critical screens pre-empt lower priority states",async()=>{
  const {createEstrela}=await import("../assets/js/estrela/interface-100.mjs");
  const {doc,win}=fakeEnvironment();
  const estrela=createEstrela({documentRef:doc,windowRef:win});
  estrela.notifyMessage("one","information");
  estrela.notifyMessage("two","information");
  estrela.notifyMessage("three","information");
  estrela.notifyMessage("four","information");
  assert.equal(estrela.getState().visibleNotices.length,3);
  assert.equal(estrela.getState().notices.length,3);
  const ordinary=estrela.begin("ER-023",{operation:"screen-test"});
  const critical=estrela.notify("ER-041",{message:"Critical data dependency unavailable"});
  assert.equal(estrela.getState().activeScreen,"ER-041");
  assert.equal(estrela.clearScreen(critical),true);
  assert.equal(estrela.getState().activeScreen,"ER-023");
  ordinary.cancel();
  estrela.destroy();
});

test("ESTRELA arbitrates external blocking screens without rendering duplicate overlays",async()=>{
  const {createEstrela}=await import("../assets/js/estrela/interface-100.mjs");
  const {doc,win}=fakeEnvironment();
  const estrela=createEstrela({documentRef:doc,windowRef:win});
  const lifecycle=[];
  const ordinary=estrela.begin("ER-023",{operation:"login"});
  const external=estrela.claimExternalScreen("ER-051",{
    dedupeKey:"availability:global",
    onActivate:state=>lifecycle.push("activate:"+state.reason),
    onDeactivate:state=>lifecycle.push("deactivate:"+state.reason)
  });
  assert.equal(estrela.getState().activeScreen,"ER-051");
  assert.equal(estrela.getState().activeScreenToken,external);
  assert.equal(estrela.getState().activeScreenExternal,true);
  assert.deepEqual(estrela.getState().queuedScreens,["ER-023"]);
  assert.deepEqual(lifecycle,["activate:preempted"]);
  const host=doc.body.children[0];
  assert.equal(host.children.length,0,"ESTRELA must not render a second screen for an externally presented gate.");

  assert.equal(estrela.clearScreen(external),true);
  assert.equal(estrela.getState().activeScreen,"ER-023");
  assert.equal(estrela.getState().activeScreenExternal,false);
  assert.deepEqual(lifecycle,["activate:preempted","deactivate:cleared"]);
  ordinary.cancel();
  estrela.destroy();
});

test("external blocking screen claims are idempotent and queued presenters activate only when promoted",async()=>{
  const {createEstrela}=await import("../assets/js/estrela/interface-100.mjs");
  const {doc,win}=fakeEnvironment();
  const estrela=createEstrela({documentRef:doc,windowRef:win});
  const lifecycle=[];
  const first=estrela.claimExternalScreen("ER-051",{
    dedupeKey:"availability:global",
    onActivate:state=>lifecycle.push("global:activate:"+state.reason),
    onDeactivate:state=>lifecycle.push("global:deactivate:"+state.reason)
  });
  const repeated=estrela.claimExternalScreen("ER-051",{
    dedupeKey:"availability:global",
    onActivate:()=>lifecycle.push("duplicate:activate"),
    onDeactivate:()=>lifecycle.push("duplicate:deactivate")
  });
  assert.equal(repeated,first);
  const queued=estrela.claimExternalScreen("ER-056",{
    dedupeKey:"area:finance",
    onActivate:state=>lifecycle.push("finance:activate:"+state.reason),
    onDeactivate:state=>lifecycle.push("finance:deactivate:"+state.reason)
  });
  assert.equal(estrela.getState().activeScreen,"ER-051");
  assert.deepEqual(estrela.getState().queuedScreens,["ER-056"]);
  assert.deepEqual(lifecycle,["global:activate:claimed"]);
  assert.equal(estrela.clearScreen(first),true);
  assert.equal(estrela.getState().activeScreen,"ER-056");
  assert.equal(estrela.getState().activeScreenToken,queued);
  assert.deepEqual(lifecycle,["global:activate:claimed","global:deactivate:cleared","finance:activate:promoted"]);
  assert.equal(estrela.clearScreen(queued),true);
  assert.deepEqual(lifecycle,["global:activate:claimed","global:deactivate:cleared","finance:activate:promoted","finance:deactivate:cleared"]);
  estrela.destroy();
});

test("newer operations invalidate stale asynchronous results and inline messages carry accessible state",async()=>{
  const {createEstrela}=await import("../assets/js/estrela/interface-100.mjs");
  const {doc,win}=fakeEnvironment();
  const estrela=createEstrela({documentRef:doc,windowRef:win});
  const first=estrela.begin("ER-023",{operation:"same-login"});
  const second=estrela.begin("ER-023",{operation:"same-login"});
  assert.equal(await first.succeed("ER-096","stale","stale",0),false);
  assert.equal(await second.succeed("ER-096","current","current",0),true);
  const node=doc.createElement("p");
  assert.equal(estrela.setInline(node,"Credentials were rejected","error","ER-024"),true);
  assert.equal(node.getAttribute("role"),"alert");
  assert.equal(node.getAttribute("aria-live"),"assertive");
  assert.equal(node.dataset.estrelaState,"ER-024");
  estrela.destroy();
});
