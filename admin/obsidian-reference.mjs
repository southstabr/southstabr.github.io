import { LANGUAGE_COMMANDS } from "./obsidian-language.mjs?v=obsidian-script-r5";

export const SCRIPT_EXAMPLES = Object.freeze({
  "main-script": [
    "// Southstabr Control · Obsidian Script",
    "// Edite este arquivo e pressione RUN para consultar o serviço.",
    "",
    "const overview = await obsidian.system.overview();",
    "view.panel(overview, {",
    "  title: \"Visão geral\"",
    "});",
    "",
    "console.log(\"Leitura concluída\", overview);"
  ].join("\n"),
  "system-example": [
    "// A leitura combinada preserva a origem de cada resposta.",
    "const system = await obsidian.system.monitoring();",
    "",
    "view.panel(system, {",
    "  title: \"Estado operacional do Southstabr\"",
    "});",
    "",
    "console.log(\"Leitura concluída\", system);"
  ].join("\n"),
  "plans-example": [
    "// Consulta o catálogo e transforma a cópia em memória.",
    "const plans = await obsidian.commerce.activePlans();",
    "const brazilPlans = data.filter(plans, \"currency\", \"eq\", \"BRL\");",
    "const ordered = data.sort(brazilPlans, \"price_cents\", \"desc\");",
    "",
    "view.chart(ordered, {",
    "  type: \"bar\",",
    "  label: \"name\",",
    "  value: \"price_cents\",",
    "  title: \"Preço publicado por plano\",",
    "  unit: \"centavos\"",
    "});",
    "",
    "view.table(ordered, {",
    "  title: \"Planos ativos\"",
    "});"
  ].join("\n"),
  "areas-example": [
    "// Conta as áreas por estado usando apenas as linhas retornadas.",
    "const areas = await obsidian.infrastructure.areaStates();",
    "const totals = data.group(areas, \"operational_state\");",
    "",
    "view.chart(totals, {",
    "  type: \"bar\",",
    "  label: \"key\",",
    "  value: \"count\",",
    "  title: \"Áreas por estado\"",
    "});",
    "",
    "view.table(totals, {",
    "  title: \"Contagem por estado\"",
    "});"
  ].join("\n"),
  "interface-example": [
    "// Tema visual: dark ou light.",
    "obsidian.config.theme(\"dark\");",
    "",
    "// Idioma da interface: pt-BR, es-AR ou en-CA.",
    "obsidian.config.language(\"pt-BR\");",
    "",
    "console.log(\"Preferências da interface atualizadas.\");"
  ].join("\n")
});

export const LANGUAGE_REFERENCE = [
  "OBSIDIAN SCRIPT · REFERÊNCIA DA LINGUAGEM",
  "",
  "Esta é a linguagem administrativa do Southstabr Control. Ela consulta dados autorizados, transforma cópias locais e desenha visualizações. Não executa JavaScript arbitrário, HTML, CSS, SQL, shell ou comandos de sistema.",
  "",
  "SINTAXE",
  "const nome = await namespace.comando();",
  "let outra = data.filter(nome, \"campo\", \"eq\", true);",
  "view.panel(outra, { title: \"Resultado\" });",
  "console.log(outra);",
  "",
  "CATÁLOGO DE 42 COMANDOS",
  ...LANGUAGE_COMMANDS.flatMap((command,index) => [
    String(index + 1).padStart(2,"0") + "  " + command.name,
    "    " + command.description
  ]),
  "",
  "PREFERÊNCIAS DA INTERFACE",
  "obsidian.config.theme(\"dark\");",
  "obsidian.config.theme(\"light\");",
  "obsidian.config.language(\"pt-BR\");",
  "obsidian.config.language(\"es-AR\");",
  "obsidian.config.language(\"en-CA\");",
  "Os comandos acima alteram e guardam as preferências compartilhadas da interface. O tema inicial é dark quando nenhuma preferência anterior existe.",
  "",
  "SAÍDA NATIVA",
  "console.log(value)",
  "console.warn(value)",
  "console.error(value)",
  "",
  "GRÁFICOS",
  "view.chart(rows, { type: \"bar\", label: \"name\", value: \"price_cents\", title: \"Preços\" })",
  "Tipos aceitos: bar, line, pie. O campo value precisa conter números reais retornados pela consulta ou calculados pelas funções data. Gráficos de setores não aceitam valores negativos.",
  "",
  "LIMITES",
  "12.000 caracteres por arquivo · 60 instruções · 24 chamadas de função · 500 linhas por transformação · 40 pontos por gráfico.",
  "Somente consultas GET documentadas. Nenhuma ação de escrita, exclusão, pagamento ou decisão final está disponível na linguagem."
].join("\n");
