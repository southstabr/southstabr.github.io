const MAX_SOURCE_LENGTH = 12000;
const MAX_STATEMENTS = 60;
const MAX_CALLS = 24;
const MAX_ROWS = 500;
const BLOCKED_KEYS = new Set(["__proto__", "prototype", "constructor", "caller", "callee", "arguments"]);
const QUARANTINE_RESOURCES = Object.freeze([
  "finance_d1", "obsidian_metrics_d1", "neon_directory", "neon_accounts_a",
  "neon_accounts_b", "neon_accounts_c", "core_ingress", "studio_policy"
]);

export const LANGUAGE_COMMANDS = Object.freeze([
  ["obsidian.system.overview", "Lê a projeção operacional resumida."],
  ["obsidian.system.metrics", "Lê as métricas administrativas disponibilizadas."],
  ["obsidian.system.monitoring", "Combina métricas e visão geral em uma leitura."],
  ["obsidian.system.alerts", "Deriva alertas somente de estados confirmados."],
  ["obsidian.system.refresh", "Solicita uma nova leitura de métricas."],
  ["obsidian.system.status", "Consulta o estado geral do sistema."],
  ["obsidian.system.sample", "Lê horário e estado da última amostra."],
  ["obsidian.infrastructure.areas", "Lê o registo de áreas e políticas."],
  ["obsidian.infrastructure.capacity", "Extrai as políticas de capacidade."],
  ["obsidian.infrastructure.areaStates", "Extrai os estados operacionais das áreas."],
  ["obsidian.infrastructure.systems", "Lê sistemas publicados por shard."],
  ["obsidian.infrastructure.summary", "Resume somente as áreas retornadas."],
  ["obsidian.operations.contests", "Lê a fila de contestações pendentes."],
  ["obsidian.operations.contestSummary", "Resume a fila de contestações."],
  ["obsidian.operations.quarantine", "Lê a quarentena nos recursos permitidos."],
  ["obsidian.operations.quarantineSummary", "Resume os registros de quarentena."],
  ["obsidian.operations.audit", "Lê o histórico administrativo."],
  ["obsidian.operations.auditSummary", "Resume os eventos retornados pelo histórico."],
  ["obsidian.commerce.plans", "Lê o catálogo comercial publicado."],
  ["obsidian.commerce.activePlans", "Filtra planos ativos e disponíveis."],
  ["obsidian.commerce.inactivePlans", "Filtra planos inativos ou indisponíveis."],
  ["obsidian.commerce.planByCode", "Localiza um plano pelo código publicado."],
  ["obsidian.commerce.planAreas", "Lista áreas autorizadas para um plano."],
  ["obsidian.commerce.planPricing", "Projeta preços e periodicidade publicados."],
  ["obsidian.commerce.summary", "Resume quantidades do catálogo publicado."],
  ["data.select", "Seleciona um campo por caminho seguro."],
  ["data.filter", "Filtra registros por comparação permitida."],
  ["data.sort", "Ordena uma cópia dos registros."],
  ["data.group", "Agrupa registros e conta cada grupo."],
  ["data.count", "Conta itens ou propriedades."],
  ["data.sum", "Soma valores numéricos."],
  ["data.average", "Calcula a média de valores numéricos."],
  ["data.first", "Seleciona o primeiro item."],
  ["data.limit", "Limita a quantidade de itens exibidos."],
  ["data.unique", "Retorna valores ou registros distintos."],
  ["data.search", "Pesquisa texto em um campo específico."],
  ["view.panel", "Mostra um resumo visual dos dados."],
  ["view.table", "Mostra uma tabela de registros."],
  ["view.metric", "Mostra um indicador numérico."],
  ["view.chart", "Mostra gráfico de barras, linha ou setores."],
  ["obsidian.config.theme", "Define e persiste o tema da interface: dark ou light."],
  ["obsidian.config.language", "Define e persiste o idioma da interface: pt-BR, es-AR ou en-CA."]
].map(([name, description]) => Object.freeze({ name, description })));

export class ObsidianScriptError extends Error {
  constructor(message, token = null, code = "script_error") {
    super(message);
    this.name = "ObsidianScriptError";
    this.code = code;
    this.line = token?.line || 1;
    this.column = token?.column || 1;
  }
}

export function tokenizeObsidianScript(source) {
  const input = String(source ?? "");
  if (input.length > MAX_SOURCE_LENGTH) {
    throw new ObsidianScriptError("O arquivo excede o limite de 12.000 caracteres.", null, "source_too_large");
  }
  const tokens = [];
  let index = 0, line = 1, column = 1;
  const push = (type, value, startLine = line, startColumn = column) =>
    tokens.push({ type, value, line: startLine, column: startColumn });
  const advance = () => {
    const character = input[index++];
    if (character === "\n") { line++; column = 1; }
    else column++;
    return character;
  };

  while (index < input.length) {
    const character = input[index];
    if (character === " " || character === "\t" || character === "\r") { advance(); continue; }
    if (character === "\n") {
      const startLine = line, startColumn = column;
      advance();
      push("newline", "\n", startLine, startColumn);
      continue;
    }
    if (character === "/" && input[index + 1] === "/") {
      while (index < input.length && input[index] !== "\n") advance();
      continue;
    }
    if (character === "/" && input[index + 1] === "*") {
      const start = { line, column };
      advance(); advance();
      let closed = false;
      while (index < input.length) {
        if (input[index] === "*" && input[index + 1] === "/") {
          advance(); advance(); closed = true; break;
        }
        advance();
      }
      if (!closed) throw new ObsidianScriptError("Comentário de bloco não foi fechado.", start, "unterminated_comment");
      continue;
    }
    if (character === '"' || character === "'") {
      const quote = advance(), startLine = line, startColumn = Math.max(1, column - 1);
      let value = "", closed = false;
      while (index < input.length) {
        const next = advance();
        if (next === quote) { closed = true; break; }
        if (next === "\n") throw new ObsidianScriptError("Uma string não pode atravessar linhas.", { line: startLine, column: startColumn }, "newline_in_string");
        if (next === "\\") {
          if (index >= input.length) break;
          const escaped = advance();
          value += ({ n: "\n", r: "\r", t: "\t", "\\": "\\", '"': '"', "'": "'" })[escaped] ?? escaped;
        } else value += next;
      }
      if (!closed) throw new ObsidianScriptError("String não foi fechada.", { line: startLine, column: startColumn }, "unterminated_string");
      push("string", value, startLine, startColumn);
      continue;
    }
    if (/[A-Za-z_$]/.test(character)) {
      const startLine = line, startColumn = column;
      let value = "";
      while (index < input.length && /[A-Za-z0-9_$]/.test(input[index])) value += advance();
      push("identifier", value, startLine, startColumn);
      continue;
    }
    if (/[0-9]/.test(character)) {
      const startLine = line, startColumn = column;
      let value = "";
      while (index < input.length && /[0-9]/.test(input[index])) value += advance();
      if (input[index] === "." && /[0-9]/.test(input[index + 1] || "")) {
        value += advance();
        while (index < input.length && /[0-9]/.test(input[index])) value += advance();
      }
      push("number", value, startLine, startColumn);
      continue;
    }
    if ("(){}[]:,.=;".includes(character)) {
      const startLine = line, startColumn = column;
      push("punctuation", advance(), startLine, startColumn);
      continue;
    }
    throw new ObsidianScriptError("Caractere não permitido: " + character, { line, column }, "invalid_character");
  }
  tokens.push({ type: "eof", value: "", line, column });
  return tokens;
}

export function parseObsidianScript(source) {
  const tokens = tokenizeObsidianScript(source);
  let cursor = 0;
  const current = () => tokens[cursor];
  const at = value => current().value === value;
  const take = () => tokens[cursor++];
  const expect = value => {
    if (!at(value)) throw new ObsidianScriptError("Esperado " + value + ".", current(), "expected_token");
    return take();
  };
  const skipSeparators = () => { while (at(";") || current().type === "newline") take(); };
  const skipLineBreaks = () => { while (current().type === "newline") take(); };
  const parsePrimary = () => {
    const token = take();
    if (token.type === "string") return { type: "Literal", value: token.value, token };
    if (token.type === "number") return { type: "Literal", value: Number(token.value), token };
    if (token.type === "identifier") {
      if (token.value === "true") return { type: "Literal", value: true, token };
      if (token.value === "false") return { type: "Literal", value: false, token };
      if (token.value === "null") return { type: "Literal", value: null, token };
      if (["function", "class", "new", "this", "window", "document", "globalThis", "import", "return", "while", "for", "if", "else", "eval"].includes(token.value)) {
        throw new ObsidianScriptError("A linguagem Obsidian não permite a instrução " + token.value + ".", token, "restricted_syntax");
      }
      return { type: "Identifier", name: token.value, token };
    }
    if (token.value === "[") {
      const elements = [];
      skipLineBreaks();
      while (!at("]")) {
        elements.push(parseExpression());
        skipLineBreaks();
        if (!at(",")) break;
        take();
        skipLineBreaks();
      }
      expect("]");
      return { type: "ArrayExpression", elements, token };
    }
    if (token.value === "{") {
      const properties = [];
      skipLineBreaks();
      while (!at("}")) {
        const key = take();
        if (!["identifier", "string"].includes(key.type)) throw new ObsidianScriptError("Chave de objeto inválida.", key, "invalid_object_key");
        if (BLOCKED_KEYS.has(key.value)) throw new ObsidianScriptError("Esta propriedade é protegida.", key, "blocked_property");
        expect(":");
        skipLineBreaks();
        properties.push({ key: key.value, value: parseExpression(), token: key });
        skipLineBreaks();
        if (!at(",")) break;
        take();
        skipLineBreaks();
      }
      expect("}");
      return { type: "ObjectExpression", properties, token };
    }
    throw new ObsidianScriptError("Expressão inválida.", token, "invalid_expression");
  };
  const parseExpression = () => {
    let awaited = false;
    if (current().type === "identifier" && current().value === "await") { take(); awaited = true; }
    let expression = parsePrimary();
    while (true) {
      if (at(".")) {
        take();
        const property = take();
        if (property.type !== "identifier" || BLOCKED_KEYS.has(property.value)) {
          throw new ObsidianScriptError("Acesso de propriedade não permitido.", property, "blocked_property");
        }
        expression = { type: "MemberExpression", object: expression, property: property.value, token: property };
        continue;
      }
      if (at("(")) {
        const token = take(), args = [];
        skipLineBreaks();
        while (!at(")")) {
          args.push(parseExpression());
          skipLineBreaks();
          if (!at(",")) break;
          take();
          skipLineBreaks();
        }
        expect(")");
        expression = { type: "CallExpression", callee: expression, arguments: args, token };
        continue;
      }
      break;
    }
    return awaited ? { type: "AwaitExpression", argument: expression } : expression;
  };
  const parseStatement = () => {
    const token = current();
    if (token.type === "identifier" && ["const", "let", "var"].includes(token.value)) {
      take();
      const identifier = take();
      if (identifier.type !== "identifier" || BLOCKED_KEYS.has(identifier.value)) {
        throw new ObsidianScriptError("Nome de variável inválido.", identifier, "invalid_variable");
      }
      expect("=");
      return { type: "VariableDeclaration", name: identifier.value, init: parseExpression(), token };
    }
    return { type: "ExpressionStatement", expression: parseExpression(), token };
  };
  const body = [];
  skipSeparators();
  while (current().type !== "eof") {
    body.push(parseStatement());
    if (body.length > MAX_STATEMENTS) throw new ObsidianScriptError("O arquivo excede o limite de 60 instruções.", current(), "too_many_statements");
    if (current().type !== "eof" && !at(";") && current().type !== "newline") {
      throw new ObsidianScriptError("Cada instrução deve terminar com uma nova linha ou ponto e vírgula.", current(), "statement_terminator_required");
    }
    skipSeparators();
  }
  return { type: "Program", body };
}

function ownPath(value, path) {
  const parts = String(path || "").split(".").filter(Boolean);
  let current = value;
  for (const part of parts) {
    if (BLOCKED_KEYS.has(part)) throw new Error("Acesso a propriedade protegida.");
    if (current == null || (typeof current !== "object" && typeof current !== "string")) return undefined;
    if (!Object.prototype.hasOwnProperty.call(Object(current), part)) return undefined;
    current = current[part];
  }
  return current;
}
function rowsOf(value) {
  if (Array.isArray(value)) return value.slice(0, MAX_ROWS);
  if (value && Array.isArray(value.rows)) return value.rows.slice(0, MAX_ROWS);
  if (value && Array.isArray(value.events)) return value.events.slice(0, MAX_ROWS);
  if (value && Array.isArray(value.plans)) return value.plans.slice(0, MAX_ROWS);
  if (value && Array.isArray(value.areas)) return value.areas.slice(0, MAX_ROWS);
  if (value && Array.isArray(value.contests)) return value.contests.slice(0, MAX_ROWS);
  return [];
}
function normalState(value, available = true) {
  if (available === false || String(value || "").toLowerCase() === "unavailable") return "unavailable";
  const state = String(value || "").toLowerCase();
  if (state === "normal") return "normal";
  if (["attention", "pressure", "critical", "high_consumption", "limited", "temporarily_limited", "degraded"].includes(state)) return "attention";
  return "unknown";
}
function requireApi(api) {
  if (typeof api !== "function") throw new TypeError("A ponte autenticada do Southstabr Core não está disponível.");
  return api;
}
function defineCommand(registry, name, description, handler) {
  registry.set(name, Object.freeze({ description, handler }));
}
function createRegistry(api, emit, config = {}) {
  const registry = new Map();
  const request = requireApi(api);
  const get = path => request(path, { headers: { "Accept": "application/json" }, cache: "no-store" });
  const areas = () => get("/admin/areas");
  const plans = async () => {
    const result = await get("/admin/plans");
    return Array.isArray(result?.plans) ? result.plans : [];
  };
  const interfaceThemes = new Set(["dark","light"]);
  const interfaceLanguages = new Map([
    ["pt-br","pt-BR"],["pt","pt-BR"],["português","pt-BR"],["portugues","pt-BR"],["portuguese","pt-BR"],
    ["es-ar","es-AR"],["es","es-AR"],["español","es-AR"],["espanol","es-AR"],["spanish","es-AR"],
    ["en-ca","en-CA"],["en","en-CA"],["english","en-CA"]
  ]);
  defineCommand(registry,"obsidian.config.theme","Define e persiste o tema da interface: dark ou light.",async value=>{
    const theme = String(value ?? "").trim().toLowerCase();
    if (!interfaceThemes.has(theme)) throw new TypeError("Tema inválido. Use dark ou light.");
    if (typeof config.setTheme !== "function") throw new Error("O serviço de preferências de tema não está disponível.");
    const applied = await config.setTheme(theme);
    if (applied !== true) throw new Error("O tema não foi confirmado pelo serviço de preferências.");
    emit({type:"log",values:["Tema da interface aplicado: " + theme]});
    return {theme,applied:true};
  });
  defineCommand(registry,"obsidian.config.language","Define e persiste o idioma da interface: pt-BR, es-AR ou en-CA.",async value=>{
    const requested = String(value ?? "").trim().toLowerCase();
    const language = interfaceLanguages.get(requested);
    if (!language) throw new TypeError("Idioma inválido. Use pt-BR, es-AR ou en-CA.");
    if (typeof config.setLanguage !== "function") throw new Error("O serviço de preferências de idioma não está disponível.");
    const applied = await config.setLanguage(language);
    if (applied !== true) throw new Error("O idioma não foi confirmado pelo serviço de preferências.");
    emit({type:"log",values:["Idioma da interface aplicado: " + language]});
    return {language,applied:true};
  });

  const quarantine = async () => {
    const settled = await Promise.allSettled(QUARANTINE_RESOURCES.map(async resourceKey => ({
      resourceKey,
      ...(await get("/admin/security/quarantine?resourceKey=" + encodeURIComponent(resourceKey) + "&limit=100"))
    })));
    const records = [], unavailable = [];
    for (let index = 0; index < settled.length; index++) {
      const result = settled[index];
      if (result.status === "fulfilled") {
        if (Array.isArray(result.value.records)) records.push(...result.value.records);
      } else unavailable.push(QUARANTINE_RESOURCES[index]);
    }
    records.sort((a, b) => Number(b.occurredAt || 0) - Number(a.occurredAt || 0));
    return { records: records.slice(0, 800), unavailable };
  };

  defineCommand(registry, "obsidian.system.overview", "Lê a projeção operacional resumida.", () => get("/admin/overview"));
  defineCommand(registry, "obsidian.system.metrics", "Lê as métricas administrativas disponibilizadas.", () => get("/admin/metrics"));
  defineCommand(registry, "obsidian.system.monitoring", "Combina métricas e visão geral em uma leitura.", async () => {
    const [metrics, overview] = await Promise.allSettled([get("/admin/metrics"), get("/admin/overview")]);
    if (metrics.status === "rejected" && overview.status === "rejected") throw metrics.reason || overview.reason;
    return { metrics: metrics.status === "fulfilled" ? metrics.value : null, overview: overview.status === "fulfilled" ? overview.value : null };
  });
  defineCommand(registry, "obsidian.system.alerts", "Deriva alertas somente de estados confirmados.", async () => {
    const result = await registry.get("obsidian.system.monitoring").handler();
    const metrics = result.metrics, overview = result.overview, alerts = [];
    for (const [name, raw, available] of [
      ["Obsidian", metrics?.status, metrics?.available],
      ["Plataforma", overview?.platformStatus, overview?.available],
      ["Finance", overview?.financeStatus, overview?.available]
    ]) {
      const state = normalState(raw, available);
      if (state !== "normal") alerts.push({ name, state, sourceStatus: raw ?? null, available: available ?? null });
    }
    return { alerts, confirmedSources: [metrics?.ok === true ? "metrics" : null, overview?.ok === true ? "overview" : null].filter(Boolean) };
  });
  defineCommand(registry, "obsidian.system.refresh", "Solicita uma nova leitura de métricas.", () => get("/admin/metrics"));
  defineCommand(registry, "obsidian.system.status", "Consulta o estado geral do sistema.", () => get("/admin/overview"));
  defineCommand(registry, "obsidian.system.sample", "Lê horário e estado da última amostra.", async () => {
    const result = await get("/admin/metrics");
    return { sampledAt: result?.sampledAt ?? null, status: result?.status ?? null, available: result?.available ?? null };
  });

  defineCommand(registry, "obsidian.infrastructure.areas", "Lê o registo de áreas e políticas.", areas);
  defineCommand(registry, "obsidian.infrastructure.capacity", "Extrai as políticas de capacidade.", async () => {
    const result = await areas();
    return Array.isArray(result?.capacityPolicies) ? result.capacityPolicies : [];
  });
  defineCommand(registry, "obsidian.infrastructure.areaStates", "Extrai os estados operacionais das áreas.", async () => {
    const result = await areas();
    return Array.isArray(result?.areas) ? result.areas : [];
  });
  defineCommand(registry, "obsidian.infrastructure.systems", "Lê sistemas publicados por shard.", async () => {
    const result = await areas(), systems = result?.shardSystems;
    if (!systems || typeof systems !== "object") return [];
    return Object.entries(systems).flatMap(([shardId, list]) =>
      (Array.isArray(list) ? list : []).map(item => ({ ...item, shardId }))
    );
  });
  defineCommand(registry, "obsidian.infrastructure.summary", "Resume somente as áreas retornadas.", async () => {
    const result = await areas(), list = Array.isArray(result?.areas) ? result.areas : [];
    const states = Object.create(null);
    for (const item of list) {
      const key = String(item?.operational_state || "unknown");
      states[key] = (states[key] || 0) + 1;
    }
    return { totalReturned: list.length, states: Object.entries(states).map(([state, count]) => ({ state, count })) };
  });

  defineCommand(registry, "obsidian.operations.contests", "Lê a fila de contestações pendentes.", () => get("/admin/contests?status=pending"));
  defineCommand(registry, "obsidian.operations.contestSummary", "Resume a fila de contestações.", async () => {
    const result = await get("/admin/contests?status=pending");
    const list = Array.isArray(result?.contests) ? result.contests : [];
    return { status: result?.status ?? null, totalReturned: list.length };
  });
  defineCommand(registry, "obsidian.operations.quarantine", "Lê a quarentena nos recursos permitidos.", quarantine);
  defineCommand(registry, "obsidian.operations.quarantineSummary", "Resume os registros de quarentena.", async () => {
    const result = await quarantine(), records = result.records;
    const states = Object.create(null);
    for (const record of records) {
      const key = String(record?.reviewState || "unknown");
      states[key] = (states[key] || 0) + 1;
    }
    return { totalReturned: records.length, unavailableResources: result.unavailable, states: Object.entries(states).map(([state, count]) => ({ state, count })) };
  });
  defineCommand(registry, "obsidian.operations.audit", "Lê o histórico administrativo.", () => get("/admin/audit"));
  defineCommand(registry, "obsidian.operations.auditSummary", "Resume os eventos retornados pelo histórico.", async () => {
    const result = await get("/admin/audit"), events = Array.isArray(result?.events) ? result.events : [];
    const outcomes = Object.create(null);
    for (const event of events) {
      const key = String(event?.result || "unknown");
      outcomes[key] = (outcomes[key] || 0) + 1;
    }
    return { totalReturned: events.length, outcomes: Object.entries(outcomes).map(([result, count]) => ({ result, count })) };
  });

  defineCommand(registry, "obsidian.commerce.plans", "Lê o catálogo comercial publicado.", async () => ({ plans: await plans() }));
  defineCommand(registry, "obsidian.commerce.activePlans", "Filtra planos ativos e disponíveis.", async () =>
    (await plans()).filter(item => item?.is_active === true && item?.is_purchasable === true));
  defineCommand(registry, "obsidian.commerce.inactivePlans", "Filtra planos inativos ou indisponíveis.", async () =>
    (await plans()).filter(item => item?.is_active !== true || item?.is_purchasable !== true));
  defineCommand(registry, "obsidian.commerce.planByCode", "Localiza um plano pelo código publicado.", async code => {
    if (typeof code !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(code)) throw new TypeError("Informe um código de plano válido.");
    return (await plans()).find(item => String(item?.code || "").toLowerCase() === code.toLowerCase()) || null;
  });
  defineCommand(registry, "obsidian.commerce.planAreas", "Lista áreas autorizadas para um plano.", async code => {
    if (typeof code !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(code)) throw new TypeError("Informe um código de plano válido.");
    const plan = (await plans()).find(item => String(item?.code || "").toLowerCase() === code.toLowerCase());
    return { plan: plan?.code ?? null, areas: Array.isArray(plan?.areas) ? plan.areas : [] };
  });
  defineCommand(registry, "obsidian.commerce.planPricing", "Projeta preços e periodicidade publicados.", async () =>
    (await plans()).map(item => ({
      code: item?.code ?? null, name: item?.name ?? null, price_cents: item?.price_cents ?? null,
      currency: item?.currency ?? null, billing_interval: item?.billing_interval ?? null,
      billing_mode: item?.billing_mode ?? null, is_active: item?.is_active === true,
      is_purchasable: item?.is_purchasable === true
    })));
  defineCommand(registry, "obsidian.commerce.summary", "Resume quantidades do catálogo publicado.", async () => {
    const list = await plans();
    return {
      totalReturned: list.length,
      activeAndPurchasable: list.filter(item => item?.is_active === true && item?.is_purchasable === true).length,
      unavailable: list.filter(item => item?.is_active !== true || item?.is_purchasable !== true).length
    };
  });

  defineCommand(registry, "data.select", "Seleciona um campo por caminho seguro.", (value, path) => {
    if (typeof path !== "string") throw new TypeError("O caminho do campo deve ser texto.");
    return ownPath(value, path);
  });
  defineCommand(registry, "data.filter", "Filtra registros por comparação permitida.", (value, path, operator, expected) => {
    if (typeof path !== "string" || typeof operator !== "string") throw new TypeError("Informe campo e operador.");
    const allowed = new Set(["eq", "ne", "gt", "gte", "lt", "lte", "contains", "includes", "truthy", "falsey"]);
    if (!allowed.has(operator)) throw new TypeError("Operador não permitido: " + operator);
    return rowsOf(value).filter(row => {
      const actual = ownPath(row, path);
      switch (operator) {
        case "eq": return actual === expected;
        case "ne": return actual !== expected;
        case "gt": return Number(actual) > Number(expected);
        case "gte": return Number(actual) >= Number(expected);
        case "lt": return Number(actual) < Number(expected);
        case "lte": return Number(actual) <= Number(expected);
        case "contains": return String(actual ?? "").toLowerCase().includes(String(expected ?? "").toLowerCase());
        case "includes": return Array.isArray(actual) ? actual.includes(expected) : false;
        case "truthy": return Boolean(actual);
        case "falsey": return !actual;
        default: return false;
      }
    });
  });
  defineCommand(registry, "data.sort", "Ordena uma cópia dos registros.", (value, path, direction = "asc") => {
    if (typeof path !== "string" || !["asc", "desc"].includes(String(direction).toLowerCase())) throw new TypeError("Informe campo e direção asc ou desc.");
    const sign = String(direction).toLowerCase() === "desc" ? -1 : 1;
    return rowsOf(value).sort((a, b) => {
      const left = ownPath(a, path), right = ownPath(b, path);
      if (left == null && right == null) return 0;
      if (left == null) return -sign;
      if (right == null) return sign;
      if (typeof left === "number" && typeof right === "number") return (left - right) * sign;
      return String(left).localeCompare(String(right), "pt-BR", { numeric: true, sensitivity: "base" }) * sign;
    });
  });
  defineCommand(registry, "data.group", "Agrupa registros e conta cada grupo.", (value, path) => {
    if (typeof path !== "string") throw new TypeError("Informe o campo de agrupamento.");
    const groups = new Map();
    for (const row of rowsOf(value)) {
      const raw = ownPath(row, path), key = raw == null ? "(sem valor)" : String(raw);
      groups.set(key, (groups.get(key) || 0) + 1);
    }
    return [...groups].map(([key, count]) => ({ key, count })).slice(0, 100);
  });
  defineCommand(registry, "data.count", "Conta itens ou propriedades.", (value, path) => {
    const target = typeof path === "string" ? ownPath(value, path) : value;
    if (Array.isArray(target)) return target.length;
    if (target && typeof target === "object") return Object.keys(target).length;
    return target == null ? 0 : 1;
  });
  defineCommand(registry, "data.sum", "Soma valores numéricos.", (value, path) => {
    if (typeof path !== "string") throw new TypeError("Informe o campo numérico.");
    return rowsOf(value).reduce((total, row) => {
      const number = Number(ownPath(row, path));
      return total + (Number.isFinite(number) ? number : 0);
    }, 0);
  });
  defineCommand(registry, "data.average", "Calcula a média de valores numéricos.", (value, path) => {
    if (typeof path !== "string") throw new TypeError("Informe o campo numérico.");
    const values = rowsOf(value).map(row => Number(ownPath(row, path))).filter(Number.isFinite);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  });
  defineCommand(registry, "data.first", "Seleciona o primeiro item.", (value, path) => {
    const target = typeof path === "string" ? ownPath(value, path) : value;
    return Array.isArray(target) ? target[0] ?? null : target && typeof target === "object" ? Object.values(target)[0] ?? null : null;
  });
  defineCommand(registry, "data.limit", "Limita a quantidade de itens exibidos.", (value, count = 50) => {
    const amount = Number(count);
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_ROWS) throw new TypeError("O limite deve estar entre 1 e 500.");
    return rowsOf(value).slice(0, amount);
  });
  defineCommand(registry, "data.unique", "Retorna valores ou registros distintos.", (value, path) => {
    if (typeof path !== "string") throw new TypeError("Informe o campo de unicidade.");
    const seen = new Set(), output = [];
    for (const row of rowsOf(value)) {
      const key = ownPath(row, path);
      const signature = key == null ? "(null)" : String(key);
      if (seen.has(signature)) continue;
      seen.add(signature); output.push(row);
    }
    return output;
  });
  defineCommand(registry, "data.search", "Pesquisa texto em um campo específico.", (value, path, query) => {
    if (typeof path !== "string" || typeof query !== "string") throw new TypeError("Informe o campo e o texto de pesquisa.");
    const term = query.toLocaleLowerCase();
    return rowsOf(value).filter(row => String(ownPath(row, path) ?? "").toLocaleLowerCase().includes(term));
  });

  defineCommand(registry, "view.panel", "Mostra um resumo visual dos dados.", (value, options = {}) => {
    emit({ type: "panel", title: typeof options?.title === "string" ? options.title : "Resultado", value });
    return value;
  });
  defineCommand(registry, "view.table", "Mostra uma tabela de registros.", (value, options = {}) => {
    emit({ type: "table", title: typeof options?.title === "string" ? options.title : "Tabela", rows: rowsOf(value) });
    return rowsOf(value);
  });
  defineCommand(registry, "view.metric", "Mostra um indicador numérico.", (value, path, options = {}) => {
    if (typeof path !== "string") throw new TypeError("Informe o caminho do indicador.");
    const metric = ownPath(value, path);
    if (typeof metric !== "number" || !Number.isFinite(metric)) throw new TypeError("O campo selecionado não contém um número confirmado.");
    emit({ type: "metric", title: typeof options?.title === "string" ? options.title : path, value: metric, unit: typeof options?.unit === "string" ? options.unit : "" });
    return metric;
  });
  defineCommand(registry, "view.chart", "Mostra gráfico de barras, linha ou setores.", (value, options = {}) => {
    const rows = rowsOf(value);
    const type = String(options?.type || "bar");
    const labelField = String(options?.label || "name");
    const valueField = String(options?.value || "value");
    if (!["bar", "line", "pie"].includes(type)) throw new TypeError("Gráfico permitido: bar, line ou pie.");
    if (!rows.length) throw new TypeError("Não há registros para desenhar este gráfico.");
    const points = rows.slice(0, 40).map(row => ({
      label: String(ownPath(row, labelField) ?? "—").slice(0, 80),
      value: Number(ownPath(row, valueField))
    }));
    if (points.some(point => !Number.isFinite(point.value))) throw new TypeError("O campo " + valueField + " precisa conter números confirmados.");
    if (type === "pie" && points.some(point => point.value < 0)) throw new TypeError("Gráficos de setores não aceitam valores negativos.");
    emit({
      type: "chart",
      chartType: type,
      title: typeof options?.title === "string" ? options.title : "Gráfico",
      unit: typeof options?.unit === "string" ? options.unit : "",
      points
    });
    return { chartType: type, points: points.length };
  });

  return registry;
}

function staticPath(node) {
  if (node?.type === "Identifier") return node.name;
  if (node?.type === "MemberExpression") {
    const base = staticPath(node.object);
    return base ? base + "." + node.property : null;
  }
  return null;
}
function readMember(value, property, token) {
  if (BLOCKED_KEYS.has(property)) throw new ObsidianScriptError("Acesso a propriedade protegida.", token, "blocked_property");
  if (value == null || (typeof value !== "object" && typeof value !== "string")) {
    throw new ObsidianScriptError("Não é possível ler " + property + " deste valor.", token, "invalid_member_access");
  }
  if (!Object.prototype.hasOwnProperty.call(Object(value), property)) {
    throw new ObsidianScriptError("A propriedade " + property + " não existe neste resultado.", token, "unknown_property");
  }
  return value[property];
}

export async function executeObsidianScript(source, { api, onOutput = null, config = {} } = {}) {
  const startedAt = Date.now();
  const ast = parseObsidianScript(source);
  const variables = new Map();
  const results = [];
  const outputs = [];
  let calls = 0;
  const registry = createRegistry(api, event => { outputs.push(event); onOutput?.(event); }, config);

  async function evaluate(node) {
    switch (node.type) {
      case "Literal": return node.value;
      case "Identifier":
        if (!variables.has(node.name)) throw new ObsidianScriptError("Variável " + node.name + " não foi declarada.", node.token, "unknown_variable");
        return variables.get(node.name);
      case "MemberExpression": return readMember(await evaluate(node.object), node.property, node.token);
      case "ArrayExpression": return Promise.all(node.elements.map(evaluate));
      case "ObjectExpression": {
        const object = Object.create(null);
        for (const property of node.properties) object[property.key] = await evaluate(property.value);
        return object;
      }
      case "AwaitExpression": return evaluate(node.argument);
      case "CallExpression": {
        const name = staticPath(node.callee);
        if (!name) throw new ObsidianScriptError("Somente funções documentadas podem ser chamadas.", node.token, "restricted_call");
        const args = [];
        for (const argument of node.arguments) args.push(await evaluate(argument));
        if (name === "console.log" || name === "console.warn" || name === "console.error") {
          const event = { type: name.slice(8), values: args };
          outputs.push(event); onOutput?.(event);
          return args.length === 1 ? args[0] : args;
        }
        const command = registry.get(name);
        if (!command) throw new ObsidianScriptError("Comando desconhecido: " + name + ".", node.token, "unknown_command");
        calls++;
        if (calls > MAX_CALLS) throw new ObsidianScriptError("O arquivo excedeu o limite de 24 chamadas.", node.token, "too_many_calls");
        try { return await command.handler(...args); }
        catch (error) {
          if (error instanceof ObsidianScriptError) throw error;
          const wrapped = new ObsidianScriptError(error?.message || "A operação não pôde ser concluída.", node.token, "command_failed");
          wrapped.status = Number(error?.status) || 0;
          wrapped.causeCode = String(error?.code || "");
          throw wrapped;
        }
      }
      default: throw new ObsidianScriptError("Tipo de expressão não suportado.", node.token, "unsupported_expression");
    }
  }

  for (const statement of ast.body) {
    try {
      if (statement.type === "VariableDeclaration") {
        if (variables.has(statement.name)) throw new ObsidianScriptError("A variável " + statement.name + " já existe.", statement.token, "duplicate_variable");
        const value = await evaluate(statement.init);
        variables.set(statement.name, value);
        results.push({ type: "variable", name: statement.name, value });
      } else {
        const value = await evaluate(statement.expression);
        results.push({ type: "expression", value });
      }
    } catch (error) {
      if (error instanceof ObsidianScriptError) throw error;
      const wrapped = new ObsidianScriptError(error?.message || "Falha ao executar a instrução.", statement.token, "execution_failed");
      wrapped.status = Number(error?.status) || 0;
      wrapped.causeCode = String(error?.code || "");
      throw wrapped;
    }
  }
  return { results, outputs, variables, calls, durationMs: Date.now() - startedAt };
}
