# Obsidian Script

**Southstabr Control · linguagem administrativa · versão 1**

Obsidian Script é uma linguagem própria para consultar dados administrativos autorizados, combinar resultados, filtrar listas e construir visualizações dentro do Southstabr Control. A sintaxe lembra JavaScript, mas o interpretador aceita apenas a gramática e as funções documentadas neste arquivo.

Ela não é JavaScript, Python ou Node.js executável. Não há execução de HTML, CSS, SQL, shell, imports, funções arbitrárias ou acesso direto ao navegador.

## Primeiro programa

```js
const system = await obsidian.system.monitoring();
view.panel(system, { title: "Estado operacional" });
console.log("Leitura concluída", system);
```

Selecione o arquivo, pressione **Run** e consulte o painel **TERMINAL**. O resultado usa somente o que o serviço retornou. Um campo ausente continua ausente.

## Sintaxe

- `const`, `let` ou `var` declaram variáveis locais. Não há reatribuição.
- `await` aguarda uma consulta.
- `// comentário` e `/* comentário */` documentam o arquivo.
- Strings usam aspas simples ou duplas.
- Objetos e listas usam a sintaxe familiar: `{ title: "Visão geral" }` e `["A", "B"]`.
- Chamadas são separadas por uma nova linha ou ponto e vírgula.
- Propriedades são lidas por caminho: `system.status`.
- A gramática é deliberadamente limitada: não há loops, condições, funções, classes, operadores, `eval`, `new` ou `import`.

## Catálogo de 42 comandos

### Sistema · 7 comandos

| Comando | Função |
|---|---|
| `obsidian.system.overview()` | Projeção operacional resumida. |
| `obsidian.system.metrics()` | Métricas administrativas disponíveis. |
| `obsidian.system.monitoring()` | Métricas e visão geral combinadas. |
| `obsidian.system.alerts()` | Alertas derivados de estados confirmados. |
| `obsidian.system.refresh()` | Nova leitura de métricas. |
| `obsidian.system.status()` | Estado geral do sistema. |
| `obsidian.system.sample()` | Horário, estado e disponibilidade da amostra. |

### Infraestrutura · 5 comandos

| Comando | Função |
|---|---|
| `obsidian.infrastructure.areas()` | Registo de áreas e políticas. |
| `obsidian.infrastructure.capacity()` | Políticas de capacidade. |
| `obsidian.infrastructure.areaStates()` | Estados das áreas. |
| `obsidian.infrastructure.systems()` | Sistemas publicados por shard. |
| `obsidian.infrastructure.summary()` | Contagem dos estados retornados. |

### Operações · 6 comandos

| Comando | Função |
|---|---|
| `obsidian.operations.contests()` | Fila de contestações pendentes. |
| `obsidian.operations.contestSummary()` | Quantidade de contestações retornadas. |
| `obsidian.operations.quarantine()` | Registos dos recursos de quarentena permitidos. |
| `obsidian.operations.quarantineSummary()` | Contagem por estado da quarentena. |
| `obsidian.operations.audit()` | Histórico administrativo. |
| `obsidian.operations.auditSummary()` | Contagem de resultados do histórico. |

### Comercial · 7 comandos

| Comando | Função |
|---|---|
| `obsidian.commerce.plans()` | Catálogo publicado. |
| `obsidian.commerce.activePlans()` | Planos ativos e disponíveis. |
| `obsidian.commerce.inactivePlans()` | Planos inativos ou indisponíveis. |
| `obsidian.commerce.planByCode(code)` | Um plano pelo código. |
| `obsidian.commerce.planAreas(code)` | Áreas associadas ao plano. |
| `obsidian.commerce.planPricing()` | Preço e periodicidade publicados. |
| `obsidian.commerce.summary()` | Resumo do catálogo. |

### Dados · 11 comandos

| Comando | Função |
|---|---|
| `data.select(value, path)` | Seleciona uma propriedade. |
| `data.filter(rows, path, operator, expected)` | Filtra por `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `includes`, `truthy` ou `falsey`. |
| `data.sort(rows, path, direction)` | Ordena por campo, `asc` ou `desc`. |
| `data.group(rows, path)` | Agrupa e conta ocorrências. |
| `data.count(value, path)` | Conta itens ou propriedades. |
| `data.sum(rows, path)` | Soma valores numéricos. |
| `data.average(rows, path)` | Média numérica. |
| `data.first(value, path)` | Primeiro item ou valor. |
| `data.limit(rows, amount)` | Limita de 1 a 500 itens. |
| `data.unique(rows, path)` | Registos distintos por campo. |
| `data.search(rows, path, query)` | Pesquisa texto em um campo. |

### Visualização · 4 comandos

| Comando | Função |
|---|---|
| `view.panel(value, options)` | Painel de resumo. |
| `view.table(rows, options)` | Tabela de dados. |
| `view.metric(value, path, options)` | Indicador numérico. |
| `view.chart(rows, options)` | Gráfico `bar`, `line` ou `pie`. |

### Configuração da interface · 2 comandos

| Comando | Função |
|---|---|
| `obsidian.config.theme(value)` | Define e persiste `dark` ou `light`. |
| `obsidian.config.language(value)` | Define e persiste `pt-BR`, `es-AR` ou `en-CA`. |

São comandos de uma linha. Eles chamam o serviço compartilhado de preferências do Southstabr, e não alteram o DOM ou cookies diretamente pelo script.

```js
obsidian.config.theme("dark");
obsidian.config.language("pt-BR");
```

Valores aceitos para tema: `dark`, `light`. Idiomas: `pt-BR` (português), `es-AR` (espanhol), `en-CA` (inglês).

### Saída do terminal

`console.log(value)`, `console.warn(value)` e `console.error(value)` escrevem no terminal. Eles são instruções nativas da linguagem e não fazem parte dos 42 comandos do catálogo.

## Exemplos

### Ver a situação geral

```js
const system = await obsidian.system.monitoring();
view.panel(system, { title: "Estado operacional" });
console.log("Leitura do Obsidian", system);
```

### Desenhar preços publicados

```js
const plans = await obsidian.commerce.activePlans();
const brazilPlans = data.filter(plans, "currency", "eq", "BRL");
const ordered = data.sort(brazilPlans, "price_cents", "desc");
view.chart(ordered, {
  type: "bar",
  label: "name",
  value: "price_cents",
  title: "Preço publicado por plano",
  unit: "centavos"
});
view.table(ordered, { title: "Planos ativos" });
```

### Comparar estados das áreas

```js
const areas = await obsidian.infrastructure.areaStates();
const totals = data.group(areas, "operational_state");
view.chart(totals, {
  type: "bar",
  label: "key",
  value: "count",
  title: "Áreas por estado"
});
view.table(totals, { title: "Contagem por estado" });
```

## Regras de execução e segurança

1. As consultas de origem usam somente a ponte autenticada `coreRequest` do Southstabr Core e caminhos `GET` aprovados no interpretador.
2. Não existe função de escrita, exclusão, pagamento, decisão final, edição de plano ou alteração de conta nesta versão da linguagem.
3. A quarentena consulta somente a lista fixa de recursos aprovada pelo próprio painel.
4. Dados são transformados localmente em memória. Os métodos de ordenação, filtro e agrupamento não alteram o servidor.
5. O interpretador rejeita propriedades perigosas, comandos desconhecidos e sintaxe não documentada.
6. Limites atuais: 12.000 caracteres, 60 instruções, 24 chamadas de função e 500 registos por transformação. Os gráficos mostram no máximo 40 pontos.
7. O gráfico exige campos numéricos reais. Não cria valores para preencher lacunas; setores não aceitam números negativos.
8. A autorização administrativa continua a ser validada pelo servidor em cada pedido. A linguagem não substitui a autenticação nem concede permissões.

## Diagnósticos comuns

- **Comando desconhecido:** confira a grafia no catálogo.
- **Variável não declarada:** declare o resultado com `const` ou `let` antes de usá-lo.
- **Campo inexistente:** confira a estrutura real retornada pelo serviço com `console.log(value)`.
- **Campo não numérico:** `view.chart` exige um campo numérico real.
- **Sem registos:** confirme se o filtro deixou algum elemento.
- **Leitura recusada ou indisponível:** o serviço não confirmou a consulta. O terminal mostra a falha; nenhum valor é presumido.

A documentação é parte do workspace. Consulte também os exemplos na pasta `examples/`.


### Exemplo de preferências

O arquivo `examples/interface-preferences.obs` demonstra as duas instruções de configuração em um script executável. O tema padrão da interface é `dark` quando nenhuma preferência anterior foi guardada; uma escolha `light` já existente é preservada.
