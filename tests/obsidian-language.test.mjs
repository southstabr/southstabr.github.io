import test from "node:test";
import assert from "node:assert/strict";
import {
  LANGUAGE_COMMANDS,
  ObsidianScriptError,
  parseObsidianScript,
  executeObsidianScript
} from "../admin/obsidian-language.mjs";

test("the Obsidian command catalogue contains exactly 42 documented commands", () => {
  assert.equal(LANGUAGE_COMMANDS.length, 42);
  assert.equal(new Set(LANGUAGE_COMMANDS.map(item => item.name)).size, 42);
  for (const command of LANGUAGE_COMMANDS) {
    assert.match(command.name, /^(obsidian\.(system|infrastructure|operations|commerce|config)|data|view)\.[A-Za-z][A-Za-z0-9]*$/);
    assert.ok(command.description.length > 8);
  }
});

test("the parser accepts local variables, awaited commands, objects, arrays and chained data operations", () => {
  const ast = parseObsidianScript([
    "// uma leitura autorizada",
    "const plans = await obsidian.commerce.activePlans();",
    "const options = { type: \"bar\", title: \"Planos\" };",
    "const fields = [\"name\", \"price_cents\"];",
    "const ordered = data.sort(plans, \"price_cents\", \"desc\");",
    "view.chart(ordered, options);"
  ].join("\n"));
  assert.equal(ast.type, "Program");
  assert.equal(ast.body.length, 5);
  assert.equal(ast.body[2].name, "fields");
});

test("one-line interface commands update only the shared theme and language preference APIs", async () => {
  const changes = [];
  const output = [];
  const result = await executeObsidianScript([
    'obsidian.config.theme("dark");',
    'obsidian.config.language("es-AR");'
  ].join("\n"), {
    api: async () => { throw new Error("configuration commands must not call data endpoints"); },
    config: {
      setTheme: async value => { changes.push({type:"theme",value}); return true; },
      setLanguage: async value => { changes.push({type:"language",value}); return true; }
    },
    onOutput: event => output.push(event)
  });
  assert.deepEqual(changes, [
    {type:"theme",value:"dark"},
    {type:"language",value:"es-AR"}
  ]);
  assert.equal(result.calls, 2);
  assert.deepEqual(output.map(event=>event.type),["log","log"]);
  await assert.rejects(
    executeObsidianScript('obsidian.config.theme("purple");', {
      api: async () => ({}),
      config: {setTheme:async()=>true}
    }),
    /Tema inválido/
  );
  await assert.rejects(
    executeObsidianScript('obsidian.config.language("fr-FR");', {
      api: async () => ({}),
      config: {setLanguage:async()=>true}
    }),
    /Idioma inválido/
  );
});

test("script results can communicate between commands and produce terminal charts and tables", async () => {
  const calls = [];
  const output = [];
  const source = [
    "const plans = await obsidian.commerce.activePlans();",
    "const brazil = data.filter(plans, \"currency\", \"eq\", \"BRL\");",
    "const ordered = data.sort(brazil, \"price_cents\", \"desc\");",
    "view.chart(ordered, { type: \"bar\", label: \"name\", value: \"price_cents\", title: \"Preços\" });",
    "view.table(ordered, { title: \"Planos ativos\" });",
    "console.log(\"Consulta concluída\", ordered);"
  ].join("\n");
  const result = await executeObsidianScript(source, {
    api: async (path, options) => {
      calls.push({ path, options });
      assert.ok(!options?.method || options.method === "GET");
      assert.equal(options?.cache, "no-store");
      if (path !== "/admin/plans") throw new Error("unexpected endpoint " + path);
      return {
        ok: true,
        plans: [
          { code: "basic", name: "Basic", currency: "BRL", is_active: true, is_purchasable: true, price_cents: 1500 },
          { code: "family", name: "Family", currency: "BRL", is_active: true, is_purchasable: true, price_cents: 4000 },
          { code: "cad", name: "Canada", currency: "CAD", is_active: true, is_purchasable: true, price_cents: 2200 }
        ]
      };
    },
    onOutput: event => output.push(event)
  });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls.map(call => call.path), ["/admin/plans"]);
  assert.deepEqual(result.variables.get("ordered").map(item => item.code), ["family","basic"]);
  assert.deepEqual(output.map(event => event.type), ["chart","table","log"]);
  assert.equal(output[0].points.length, 2);
  assert.equal(output[0].points[0].value, 4000);
  assert.equal(result.calls, 5);
});

test("the interpreter rejects browser globals, dynamic code, prototype access and unknown commands", async () => {
  for (const source of [
    "const x = window.location;",
    "const x = document.cookie;",
    "const x = globalThis;",
    "const x = eval(\"1+1\");",
    "const x = new Date();",
    "const x = { \"__proto__\": {} };",
    "const x = obsidian.system.runShell();"
  ]) {
    await assert.rejects(
      async () => executeObsidianScript(source, { api: async () => ({}) }),
      error => error instanceof ObsidianScriptError
    );
  }
});

test("unknown functions and unsupported access fail closed", async () => {
  await assert.rejects(
    executeObsidianScript("const result = obsidian.system.makeBelieve();", { api: async () => ({}) }),
    error => error instanceof ObsidianScriptError && error.code === "unknown_command"
  );
  await assert.rejects(
    executeObsidianScript("const result = data.select({}, \"constructor\");", { api: async () => ({}) }),
    error => error instanceof ObsidianScriptError
  );
});

test("Core authentication failures retain the HTTP status for session expiry handling", async () => {
  await assert.rejects(
    executeObsidianScript("const status = await obsidian.system.overview();", {
      api: async () => { throw Object.assign(new Error("session expired"), { status: 401, code: "unauthorized" }); }
    }),
    error => error instanceof ObsidianScriptError && error.status === 401 && error.causeCode === "unauthorized"
  );
});

test("the interpreter enforces source, statement, call and row limits", async () => {
  assert.throws(() => parseObsidianScript(" ".repeat(12001)), error => error.code === "source_too_large");
  const statements = Array.from({length:61},()=>"console.log(1);").join("\n");
  assert.throws(() => parseObsidianScript(statements), error => error.code === "too_many_statements");

  let apiCalls = 0;
  const calls = Array.from({length:25},()=>"obsidian.system.overview();").join("\n");
  await assert.rejects(
    executeObsidianScript(calls,{api:async()=>{apiCalls++;return {ok:true,available:true,status:"normal"};}}),
    error => error instanceof ObsidianScriptError && error.code === "too_many_calls"
  );
  assert.equal(apiCalls,24);

  await assert.rejects(
    executeObsidianScript("const limited = data.limit([], 501);",{api:async()=>({})}),
    error => error instanceof ObsidianScriptError
  );
});
