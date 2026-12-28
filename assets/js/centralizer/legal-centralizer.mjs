/**
 * Legal-page Centralizer.
 * The Essential document is always present; only measured, optional CSS is selected here.
 */
import { createRegistry } from "./registry.mjs?v=20261228-centralizer-v16";
import { selectExtensions } from "./evaluator.mjs?v=20261228-centralizer-v16";
import { createPresentationObserver } from "./observer.mjs?v=20261228-centralizer-v16";
import { createLegalExtensionDefinitions } from "./legal-catalogue.mjs?v=20261228-legal-catalogue-r2";

const root=document.documentElement;
const body=document.body;
const kind=body?.dataset.legalDocument;
const page=document.querySelector(".legal-document");
const region=page;
const registry=createRegistry();
const disabled=new Set();
const failed=new Set();
const loaded=new Map();
let generation=0;
let scheduled=false;
let currentSelection=null;

const extensionDefinitions=createLegalExtensionDefinitions(kind);

registry.registerGroup("A",{exclusive:true,priority:90,minScore:42,switchMargin:7});
registry.registerGroup("B",{exclusive:true,priority:45,minScore:38,switchMargin:5});
for(const definition of extensionDefinitions)registry.registerExtension(definition);

function measure(){
  const bounds=region.getBoundingClientRect();
  const width=Math.max(0,Math.min(root.clientWidth||innerWidth,bounds.width||root.clientWidth||innerWidth));
  const viewportHeight=Math.max(0,window.visualViewport?.height||innerHeight);
  const height=Math.max(0,Math.min(viewportHeight,root.clientHeight||viewportHeight));
  const coarse=window.matchMedia?.("(pointer: coarse)")?.matches===true;
  return {
    width,height,viewportHeight,
    viewportRatio:width/Math.max(1,height),
    deviceClass:root.dataset.deviceClass||"unknown",
    viewportProfile:root.dataset.viewportProfile||"unknown",
    orientation:root.dataset.viewportOrientation||(width>=height?"landscape":"portrait"),
    interactionMode:coarse?"coarse":"fine",
    theme:root.dataset.theme||"light",
    language:root.lang||"en-CA",
    kind,
    page
  };
}

function loadStylesheet(definition,run){
  if(failed.has(definition.id))return Promise.resolve(false);
  if(loaded.has(definition.id))return loaded.get(definition.id);
  return new Promise(resolve=>{
    const link=document.createElement("link");
    let settled=false;
    const finish=ok=>{
      if(settled)return;
      settled=true;
      clearTimeout(timer);
      if(ok){link.dataset.state="loaded";loaded.set(definition.id,Promise.resolve(true));}
      else{link.remove();failed.add(definition.id);}
      resolve(ok);
    };
    link.rel="stylesheet";
    link.href=definition.stylesheet;
    link.dataset.legalExtension=definition.id;
    link.dataset.state="loading";
    link.onload=()=>finish(true);
    link.onerror=()=>finish(false);
    const timer=setTimeout(()=>finish(false),6500);
    document.head.append(link);
    if(run!==generation){link.remove();finish(false);}
  });
}

function applySelection(selection){
  const selected=new Set(selection.activeIds);
  for(const definition of extensionDefinitions){
    if(selected.has(definition.id))continue;
    document.querySelector('link[data-legal-extension="'+definition.id+'"]')?.remove();
    loaded.delete(definition.id);
  }
  return Promise.all(extensionDefinitions.filter(item=>selected.has(item.id)).map(item=>loadStylesheet(item,generation)));
}

async function evaluate(){
  scheduled=false;
  const run=++generation;
  const context=measure();
  const previous=currentSelection?.groupSelections||{};
  const selection=selectExtensions(registry.getGroups(),registry.getExtensions(),context,previous,disabled);
  const results=await applySelection(selection);
  if(run!==generation)return;
  const active=selection.activeIds.filter((id,index)=>results[index]!==false);
  currentSelection={...selection,activeIds:active};
  body.dataset.legalCentralizer="ready";
  body.dataset.legalExtensions=active.join(" ");
  body.dataset.legalCentralizerFallback=active.length===selection.activeIds.length?"none":"essential";
  body.dataset.legalCentralizerRevision=String(Number(body.dataset.legalCentralizerRevision||0)+1);
  const diagnostics={
    context,
    selected:active,
    rejected:extensionDefinitions.filter(item=>!active.includes(item.id)).map(item=>({
      id:item.id,
      reason:selection.diagnostics?.[item.group]?.candidates?.find(candidate=>candidate.id===item.id)?.reason||"not-selected"
    })),
    essentialIndependent:true,
    horizontalOverflow:root.scrollWidth>root.clientWidth+1
  };
  if(root.dataset.centralizerAudit==="true")console.info("Southstabr legal presentation evaluation",diagnostics);
  window.__SOUTHSTABR_LEGAL_CENTRALIZER__={
    getDiagnostics:()=>({...diagnostics,context:{...context},selected:[...active]}),
    retryFailedStylesheets:()=>{failed.clear();scheduled=false;return evaluate();},
    setExtensionEnabled:(id,enabled)=>{
      if(!extensionDefinitions.some(item=>item.id===id))return false;
      if(enabled)disabled.delete(id);else disabled.add(id);
      schedule();
      return true;
    },
    validate:()=>({
      essentialIndependent:document.querySelectorAll(".legal-content > section").length>0,
      horizontalOverflow:root.scrollWidth>root.clientWidth+1,
      missingSelectedStylesheets:active.filter(id=>!document.querySelector('link[data-legal-extension="'+id+'"][data-state="loaded"]'))
    })
  };
}

function schedule(){
  if(scheduled)return;
  scheduled=true;
  (window.requestAnimationFrame||((callback)=>setTimeout(callback,16)))(()=>void evaluate());
}

const observer=createPresentationObserver({
  region,
  footer:document.querySelector(".legal-page footer"),
  windowRef:window,
  documentRef:document,
  onChange:schedule
});
observer.start();
schedule();
