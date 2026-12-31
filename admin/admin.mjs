import { coreRequest as api } from "../assets/js/shared/core-api.js?v=southstabr-core-api-v7";
import { initialiseLanguage, resolveInitialLanguage } from "../assets/js/shared/language-runtime.js?v=southstabr-first-paint-r2";
import { readSharedPreferences } from "../assets/js/shared/preferences-cookie.js?v=southstabr-cookie-preferences-v3";

const ADMIN_CATALOGS = {
  "pt-BR": "../assets/js/shared/language-catalog.pt-BR.js?v=southstabr-home-copy-r4",
  "es-AR": "../assets/js/shared/language-catalog.es-AR.js?v=southstabr-home-copy-r4",
  "en-CA": "../assets/js/shared/language-catalog.en-CA.js?v=southstabr-home-copy-r4"
};
const initialAdminLocale = resolveInitialLanguage(readSharedPreferences()?.language);
const initialAdminModule = await import(ADMIN_CATALOGS[initialAdminLocale]);
const initialAdminCatalog = initialAdminModule.LANGUAGE_CATALOG[initialAdminLocale];
const ADMIN_COPY = {
  "es-AR": {
    "AMBIENTE PRIVADO":"ENTORNO PRIVADO","Sair da conta":"Cerrar sesión","Central do proprietário":"Centro del propietario","Visão geral":"Resumen general","Contas":"Cuentas","Planos e áreas":"Planes y áreas","Infraestrutura":"Infraestructura","Comercial":"Comercial","Contestações":"Reclamos","Registro de auditoria":"Registro de auditoría","ADMINISTRADOR":"ADMINISTRADOR","Contas mapeadas":"Cuentas asignadas","Contas ativas":"Cuentas activas","Usuários cadastrados":"Usuarios registrados","Usuários ativos":"Usuarios activos","Usuários online agora":"Usuarios en línea ahora","Telemetria de presença não conectada":"Telemetría de presencia no conectada","Assinaturas ativas":"Suscripciones activas","Contestações pendentes":"Reclamos pendientes","Cobranças em aberto":"Cargos pendientes","Eventos de auditoria":"Eventos de auditoría","Distribuição atual de usuários":"Distribución actual de usuarios","Distribuição dos bancos":"Distribución de las bases de datos","Resumo por banco de contas":"Resumen por base de cuentas","Dados recebidos do Obsidian/Core. Valores não disponíveis não são estimados.":"Datos recibidos de Obsidian/Core. Los valores no disponibles no se estiman.","Carregando dados verificados pelo servidor…":"Cargando datos verificados por el servidor…","AGUARDANDO DADOS":"ESPERANDO DATOS","Dados parciais":"Datos parciales","Nenhum registro disponível.":"No hay registros disponibles.","Nenhuma contestação pendente.":"No hay reclamos pendientes.","Estado operacional das áreas":"Estado operativo de las áreas","Políticas de capacidade":"Políticas de capacidad","Usuário":"Usuario","Nome de exibição":"Nombre visible","Papel":"Rol","Estado":"Estado","Tipo":"Tipo","Banco":"Base","Criada em":"Creada el","Plano":"Plan","Código":"Código","Preço":"Precio","Intervalo":"Intervalo","Ativo":"Activo","Disponível para compra":"Disponible para comprar","Vagas família":"Cupos familiares","Áreas":"Áreas"
  },
  "en-CA": {
    "AMBIENTE PRIVADO":"PRIVATE ENVIRONMENT","Sair da conta":"Log out","Central do proprietário":"Owner workspace","Visão geral":"Overview","Contas":"Accounts","Planos e áreas":"Plans and areas","Infraestrutura":"Infrastructure","Comercial":"Commercial","Contestações":"Disputes","Registro de auditoria":"Audit log","ADMINISTRADOR":"ADMINISTRATOR","Contas mapeadas":"Mapped accounts","Contas ativas":"Active accounts","Usuários cadastrados":"Registered users","Usuários ativos":"Active users","Usuários online agora":"Users online now","Telemetria de presença não conectada":"Presence telemetry not connected","Assinaturas ativas":"Active subscriptions","Contestações pendentes":"Pending disputes","Cobranças em aberto":"Open charges","Eventos de auditoria":"Audit events","Distribuição atual de usuários":"Current user distribution","Distribuição dos bancos":"Database distribution","Resumo por banco de contas":"Account database summary","Dados recebidos do Obsidian/Core. Valores não disponíveis não são estimados.":"Data received from Obsidian/Core. Unavailable values are not estimated.","Carregando dados verificados pelo servidor…":"Loading server-verified data…","AGUARDANDO DADOS":"WAITING FOR DATA","Dados parciais":"Partial data","Nenhum registro disponível.":"No records available.","Nenhuma contestação pendente.":"No pending disputes.","Estado operacional das áreas":"Area operating status","Políticas de capacidade":"Capacity policies","Usuário":"User","Nome de exibição":"Display name","Papel":"Role","Estado":"Status","Tipo":"Type","Banco":"Database","Criada em":"Created","Plano":"Plan","Código":"Code","Preço":"Price","Intervalo":"Interval","Ativo":"Active","Disponível para compra":"Available to purchase","Vagas família":"Family seats","Áreas":"Areas"
  }
};
const adminCatalog = (locale, catalog) => ({ ...(catalog.hub || {}), ...(ADMIN_COPY[locale] || {}) });
initialiseLanguage({ hub: { [initialAdminLocale]: adminCatalog(initialAdminLocale, initialAdminCatalog) } }, "hub");
const loadedAdminCatalogs = new Map([[initialAdminLocale, initialAdminCatalog]]);
window.SouthstarLanguage.setCatalogLoader(async locale => {
  if (!loadedAdminCatalogs.has(locale)) {
    const module = await import(ADMIN_CATALOGS[locale]);
    const catalog = module.LANGUAGE_CATALOG[locale];
    if (!catalog) throw new Error("O catálogo de idioma não está disponível.");
    loadedAdminCatalogs.set(locale, catalog);
    window.SouthstarLanguage.registerCatalog("hub", Object.fromEntries([...loadedAdminCatalogs].map(([key, value]) => [key, adminCatalog(key, value)])));
  }
});

const dashboardLayout = document.querySelector("#dashboard-layout");
const dashboardMessage = document.querySelector("#dashboard-message");
const dashboardContent = document.querySelector("#dashboard-content");
const themeToggle = document.querySelector("#theme-toggle");
const languageSelect = document.querySelector("#language-select");
const logoutButton = document.querySelector("#logout-button");

let dashboardUser = null;
let activePanel = "overview";
let panelRequestId = 0;

const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

const displayValue = value => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const dateValue = value => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium", timeStyle: "short"
  }).format(date);
};

const moneyValue = (cents, currency = "BRL") => {
  const value = Number(cents);
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(value / 100);
};

function setDashboardMessage(message, kind = "") {
  dashboardMessage.textContent = message;
  dashboardMessage.dataset.kind = kind;
  dashboardMessage.hidden = !message;
}

function metric(label, value) {
  return '<article class="metric-card"><span>' + escapeHTML(label) + '</span><strong>' + escapeHTML(displayValue(value)) + '</strong></article>';
}

function table(rows, columns, emptyMessage = "Nenhum registro disponível.") {
  if (!Array.isArray(rows) || rows.length === 0) {
    return '<div class="data-empty">' + escapeHTML(emptyMessage) + '</div>';
  }
  const head = columns.map(column => '<th scope="col">' + escapeHTML(column.label) + '</th>').join("");
  const body = rows.map(row => '<tr>' + columns.map(column => {
    const value = typeof column.value === "function" ? column.value(row) : row[column.key];
    return '<td>' + escapeHTML(displayValue(value)) + '</td>';
  }).join("") + '</tr>').join("");
  return '<div class="table-wrap"><table class="data-table"><thead><tr>' + head +
    '</tr></thead><tbody>' + body + '</tbody></table></div>';
}

function panel(title, content) {
  return '<section class="panel-card"><h2>' + escapeHTML(title) + '</h2>' + content + '</section>';
}

function renderShardDistribution(shards) {
  const entries = Object.entries(shards || {}).filter(([, value]) => value?.state === "connected" && Number.isFinite(Number(value.total_users)));
  if (!entries.length) return '<div class="data-empty">Distribuição indisponível: nenhum banco forneceu uma contagem verificável.</div>';
  const max = Math.max(1, ...entries.map(([, value]) => Number(value.total_users)));
  const rows = entries.map(([id, value]) => {
    const total = Number(value.total_users);
    const active = Number(value.active_users || 0);
    const width = Math.max(0, Math.min(100, total / max * 100));
    const activeWidth = total > 0 ? Math.max(0, Math.min(100, active / total * 100)) : 0;
    return '<div class="shard-row"><div class="shard-row__top"><strong>ACCOUNTS ' + escapeHTML(id) + '</strong><span>' + escapeHTML(total.toLocaleString("pt-BR")) + ' contas</span></div><div class="shard-track" role="img" aria-label="Banco ' + escapeHTML(id) + ': ' + escapeHTML(total) + ' contas, ' + escapeHTML(active) + ' ativas"><span style="width:' + width + '%"><i style="width:' + activeWidth + '%"></i></span></div><small>' + escapeHTML(active.toLocaleString("pt-BR")) + ' ativas · ' + escapeHTML(Math.max(0,total-active).toLocaleString("pt-BR")) + ' inativas</small></div>';
  }).join("");
  return '<div class="distribution-chart" aria-label="Distribuição atual de contas por banco">' + rows + '</div><p class="chart-caption">Fotografia atual dos bancos A, B e C. A barra interna representa contas com status ativo; não é uma série histórica.</p>';
}

function renderOverview(data) {
  const shards = data.databases?.accounts || {};
  const shardValues = Object.values(shards);
  const complete = ["A", "B", "C"].every(id => shards[id]?.state === "connected");
  const total = key => complete
    ? shardValues.reduce((sum, shard) => sum + Number(shard[key] || 0), 0)
    : "Dados parciais";
  const directory = data.databases?.directory || {};
  const metrics = directory.metrics || {};
  return '<div class="data-grid">' +
    metric("Contas mapeadas", metrics.mapped_accounts) +
    metric("Contas ativas", metrics.active_accounts) +
    metric("Usuários cadastrados", total("total_users")) +
    metric("Usuários ativos", total("active_users")) +
    '<article class="metric-card metric-card--telemetry"><span>Usuários online agora</span><strong>—</strong><small>Telemetria de presença não conectada</small></article>' +
    metric("Assinaturas ativas", total("active_subscriptions")) +
    metric("Contestações pendentes", total("pending_contests")) +
    metric("Cobranças em aberto", total("open_charges")) +
    metric("Eventos de auditoria", metrics.audit_events) +
  '</div>' +
  panel("Distribuição atual de usuários", renderShardDistribution(shards)) +
  panel("Distribuição dos bancos", table(directory.shards, [
    { key: "shard_id", label: "Banco" },
    { key: "enabled", label: "Ativo" },
    { key: "account_count", label: "Contas" },
    { key: "max_accounts", label: "Capacidade" },
    { key: "connection_limit", label: "Conexões" },
    { key: "updated_at", label: "Atualizado", value: row => dateValue(row.updated_at) }
  ])) +
  panel("Resumo por banco de contas", table(Object.entries(shards).map(([shardId, value]) => ({ shardId, ...value })), [
    { key: "shardId", label: "Banco" },
    { key: "state", label: "Conexão" },
    { key: "total_users", label: "Usuários" },
    { key: "active_users", label: "Ativos" },
    { key: "admin_users", label: "Administradores" },
    { key: "active_subscriptions", label: "Assinaturas" },
    { key: "pending_contests", label: "Contestações" }
  ]));
}

function renderAccounts(data) {
  return panel("Contas registradas", table(data.accounts, [
    { key: "username", label: "Usuário" },
    { key: "display_name", label: "Nome de exibição" },
    { key: "role", label: "Papel" },
    { key: "status", label: "Estado" },
    { key: "account_type", label: "Tipo" },
    { key: "shardId", label: "Banco" },
    { key: "active_subscriptions", label: "Assinaturas" },
    { key: "created_at", label: "Criada em", value: row => dateValue(row.created_at) }
  ]));
}

function renderPlans(data) {
  return panel("Catálogo comercial", table(data.plans, [
    { key: "name", label: "Plano" },
    { key: "code", label: "Código" },
    { key: "price_cents", label: "Preço", value: row => moneyValue(row.price_cents, row.currency) },
    { key: "billing_interval", label: "Intervalo" },
    { key: "is_active", label: "Ativo" },
    { key: "is_purchasable", label: "Disponível para compra" },
    { key: "family_seats", label: "Vagas família" },
    { key: "areas", label: "Áreas", value: row => Array.isArray(row.areas) ? row.areas.length : 0 }
  ]));
}

function renderInfrastructure(data, health) {
  const readiness = health || {};
  const db = readiness.databases || {};
  const states = Object.entries(db).map(([name, value]) => ({
    name, state: typeof value === "object" ? (value.state || value.status || "unknown") : value
  }));
  const stateCards = states.map(item => metric(item.name, item.state)).join("");
  return '<div class="data-grid">' +
    metric("Core", readiness.coreReady === true ? "Normal" : readiness.ok === false ? "Indisponível" : "Sem confirmação") +
    metric("DIRECTORY", db.directory?.state || db.directory || "Sem confirmação") +
    metric("ACCOUNTS A", db.accountsA?.state || db.accountsA || "Sem confirmação") +
    metric("ACCOUNTS B", db.accountsB?.state || db.accountsB || "Sem confirmação") +
    metric("ACCOUNTS C", db.accountsC?.state || db.accountsC || "Sem confirmação") +
    metric("Áreas registradas", Array.isArray(data.areas) ? data.areas.length : 0) +
  '</div>' +
  panel("Estado operacional das áreas", table(data.areas, [
    { key: "display_name", label: "Área" },
    { key: "operational_state", label: "Estado" },
    { key: "status_message", label: "Mensagem" },
    { key: "access_policy", label: "Política" },
    { key: "updated_at", label: "Atualizado", value: row => dateValue(row.updated_at) }
  ])) +
  panel("Políticas de capacidade", table(data.capacityPolicies, [
    { key: "scope_key", label: "Escopo" },
    { key: "enabled", label: "Ativa" },
    { key: "target_state", label: "Estado-alvo" },
    { key: "sample_window_seconds", label: "Janela (s)" },
    { key: "cooldown_seconds", label: "Intervalo (s)" },
    { key: "updated_at", label: "Atualizado", value: row => dateValue(row.updated_at) }
  ]));
}

function renderSignals(rows) {
  const pending = (Array.isArray(rows) ? rows : []).filter(row => row.review_status === "pending");
  if (!pending.length) return '<div class="data-empty">Nenhum sinal de conflito pendente de análise.</div>';
  return '<div class="review-list">' + pending.map(row =>
    '<article class="review-card" data-signal-card data-event-id="' + escapeHTML(row.id) +
    '" data-shard-id="' + escapeHTML(row.shardId) + '">' +
    '<div class="review-card-head"><div><strong>' + escapeHTML(row.username || "Conta principal") +
    '</strong><span>Conflitos verificados: ' + escapeHTML(row.signal_count || 1) + '</span></div>' +
    '<span class="state-chip" data-state="pending">Aguardando análise</span></div>' +
    '<div class="review-meta"><span>Primeiro registro ' + escapeHTML(dateValue(row.created_at)) +
    '</span><span>Último registro ' + escapeHTML(dateValue(row.last_seen_at)) +
    '</span><span>Banco ' + escapeHTML(row.shardId) + '</span></div>' +
    '<label class="review-note-label">Justificativa da análise<textarea data-signal-reason minlength="8" maxlength="1000" rows="2" placeholder="Descreva a evidência usada para confirmar ou descartar o sinal."></textarea></label>' +
    '<div class="review-actions"><button class="review-action review-action--primary" type="button" data-signal-decision="confirmed">Confirmar sinal</button>' +
    '<button class="review-action" type="button" data-signal-decision="dismissed">Descartar sinal</button></div>' +
    '</article>'
  ).join("") + '</div>';
}

function renderOccurrences(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return '<div class="data-empty">Nenhuma ocorrência registrada.</div>';
  }
  return '<div class="review-list">' + rows.map(row => {
    const isClosed = row.status === "void";
    const canVoid = !isClosed && row.occurrence_type === "simultaneous_profile_use";
    const paid = row.charge_status === "paid";
    const amount = row.charge_amount_cents == null
      ? "Sem cobrança vinculada"
      : moneyValue(row.charge_amount_cents, row.charge_currency);
    const action = isClosed
      ? '<span class="state-chip" data-state="closed">Ocorrência encerrada</span>'
      : canVoid
        ? '<label class="review-note-label">Motivo administrativo<textarea data-occurrence-reason minlength="8" maxlength="1000" rows="2" placeholder="Explique por que esta ocorrência e suas consequências devem ser canceladas."></textarea></label>' +
          '<button class="review-action review-action--danger" type="button" data-void-occurrence>Cancelar ocorrência e multa</button>'
        : '<span class="state-chip" data-state="review">Este tipo de ocorrência não aceita cancelamento por esta ação.</span>';
    return '<article class="review-card" data-occurrence-card data-occurrence-id="' + escapeHTML(row.id) +
      '" data-shard-id="' + escapeHTML(row.shardId) + '">' +
      '<div class="review-card-head"><div><strong>' + escapeHTML(row.username || "Conta") +
      '</strong><span>Ocorrência ' + escapeHTML(row.occurrence_number) + ' · ' +
      escapeHTML(row.occurrence_type || "uso simultâneo") + '</span></div><span class="state-chip" data-state="' +
      escapeHTML(row.status || "unknown") + '">' + escapeHTML(row.status || "Estado indisponível") + '</span></div>' +
      '<div class="review-meta"><span>Detectada em ' + escapeHTML(dateValue(row.detected_at)) +
      '</span><span>Banco ' + escapeHTML(row.shardId) + '</span></div>' +
      '<p class="review-charge">Multa: <strong>' + escapeHTML(amount) + '</strong> · Estado: ' +
      escapeHTML(row.charge_status || "não emitida") + '</p>' +
      (paid ? '<p class="review-warning">Esta multa já foi paga. O cancelamento encaminha o caso para análise manual de reembolso; nenhum estorno automático será feito.</p>' : '') +
      (row.review_note ? '<p class="review-reason">' + escapeHTML(row.review_note) + '</p>' : '') +
      action + '</article>';
  }).join("") + '</div>';
}

function renderCommercial(data) {
  return '<div class="data-grid">' +
    metric("Assinaturas", data.subscriptions?.length || 0) +
    metric("Alterações de plano", data.planChanges?.length || 0) +
    metric("Cobranças", data.charges?.length || 0) +
    metric("Pagamentos", data.payments?.length || 0) +
    metric("Sinais pendentes", (data.signals || []).filter(item => item.review_status === "pending").length) +
    metric("Ocorrências", data.occurrences?.length || 0) +
    metric("Sessões ativas", data.sessions?.length || 0) +
    metric("Checkout Stripe", data.stripeCheckoutAvailable ? "Disponível" : "Não confirmado") +
  '</div>' +
  panel("Assinaturas recentes", table(data.subscriptions?.slice(0, 20), [
    { key: "username", label: "Conta" },
    { key: "plan_name", label: "Plano" },
    { key: "status", label: "Estado" },
    { key: "price_cents", label: "Preço", value: row => moneyValue(row.price_cents, row.currency) },
    { key: "current_period_end", label: "Válida até", value: row => dateValue(row.current_period_end) },
    { key: "shardId", label: "Banco" }
  ])) +
  panel("Cobranças recentes", table(data.charges?.slice(0, 20), [
    { key: "username", label: "Conta" },
    { key: "charge_type", label: "Tipo" },
    { key: "status", label: "Estado" },
    { key: "amount_cents", label: "Valor", value: row => moneyValue(row.amount_cents, row.currency) },
    { key: "created_at", label: "Criada em", value: row => dateValue(row.created_at) },
    { key: "shardId", label: "Banco" }
  ])) +
  panel("Sinais de uso simultâneo", '<p class="panel-intro">Confirme somente quando houver evidência verificável. A confirmação pode avançar a sequência de avisos e, no quarto estágio, gerar multa se a política estiver publicada. Não bloqueia o acesso nem encerra sessões automaticamente.</p>' + renderSignals(data.signals)) +
  panel("Ocorrências e multas", renderOccurrences(data.occurrences)) +
  panel("Pagamentos recentes", table(data.payments?.slice(0, 20), [
    { key: "username", label: "Conta" },
    { key: "status", label: "Estado" },
    { key: "amount_cents", label: "Valor", value: row => moneyValue(row.amount_cents, row.currency) },
    { key: "provider", label: "Provedor" },
    { key: "paid_at", label: "Pago em", value: row => dateValue(row.paid_at) },
    { key: "shardId", label: "Banco" }
  ]));
}

function renderContests(data) {
  const contests = Array.isArray(data.contests) ? data.contests : [];
  if (!contests.length) return panel("Contestações pendentes", '<div class="data-empty">Nenhuma contestação pendente.</div>');
  const cards = contests.map(row =>
    '<article class="review-card" data-contest-card data-contest-id="' + escapeHTML(row.id) +
    '" data-shard-id="' + escapeHTML(row.shardId) + '">' +
    '<div class="review-card-head"><div><strong>' + escapeHTML(row.account_display_name || row.account_username || "Conta") +
    '</strong><span>@' + escapeHTML(row.account_username || "—") + ' · Ocorrência ' +
    escapeHTML(row.occurrence_number) + '</span></div><span class="state-chip" data-state="pending">Pendente</span></div>' +
    '<p class="review-reason">' + escapeHTML(row.reason || "A conta não informou um motivo.") + '</p>' +
    '<div class="review-meta"><span>Enviada em ' + escapeHTML(dateValue(row.submitted_at)) +
    '</span><span>Banco ' + escapeHTML(row.shardId) + '</span></div>' +
    '<label class="review-note-label">Nota da análise<textarea data-review-note minlength="8" maxlength="1000" rows="2" placeholder="Registre a justificativa da decisão."></textarea></label>' +
    '<div class="review-actions"><button class="review-action review-action--primary" type="button" data-contest-decision="accepted">Aceitar contestação</button>' +
    '<button class="review-action" type="button" data-contest-decision="rejected">Rejeitar contestação</button></div>' +
    '</article>'
  ).join("");
  return panel("Contestações pendentes", '<p class="panel-intro">Aceitar uma contestação anula a ocorrência, retira avisos, libera restrições e cancela multas ainda não pagas. Multas já pagas seguem para análise manual, sem estorno automático.</p><div class="review-list">' + cards + '</div>');
}

function renderAudit(data) {
  return panel("Eventos recentes", table(data.events, [
    { key: "operation_type", label: "Operação" },
    { key: "entity_type", label: "Entidade" },
    { key: "result", label: "Resultado" },
    { key: "reason", label: "Motivo" },
    { key: "origin", label: "Origem" },
    { key: "created_at", label: "Data", value: row => dateValue(row.created_at) }
  ]));
}

const panels = {
  overview: { title: "Visão geral", path: "/admin/overview", render: renderOverview },
  accounts: { title: "Contas", path: "/admin/accounts", render: renderAccounts },
  plans: { title: "Planos e áreas", path: "/admin/plans", render: renderPlans },
  infrastructure: { title: "Infraestrutura", path: "/admin/areas", render: renderInfrastructure },
  commercial: { title: "Comercial", path: "/admin/commercial", render: renderCommercial },
  contests: { title: "Contestações", path: "/admin/contests?status=pending", render: renderContests },
  audit: { title: "Registro de auditoria", path: "/admin/audit", render: renderAudit }
};

async function loadPanel(name) {
  const config = panels[name];
  if (!config) return;
  activePanel = name;
  const requestId = ++panelRequestId;
  document.querySelectorAll("[data-panel]").forEach(button => {
    button.classList.toggle("is-active", button.dataset.panel === name);
    button.setAttribute("aria-current", button.dataset.panel === name ? "page" : "false");
  });
  document.querySelector("#dashboard-title").textContent = config.title;
  setDashboardMessage("Carregando dados verificados pelo servidor…");
  dashboardContent.replaceChildren();
  try {
    if (name === "infrastructure") {
      const [data, health] = await Promise.all([api(config.path), api("/health")]);
      if (requestId !== panelRequestId) return;
      dashboardContent.innerHTML = config.render(data, health);
    } else {
      const data = await api(config.path);
      if (requestId !== panelRequestId) return;
      dashboardContent.innerHTML = config.render(data);
    }
    setDashboardMessage("Dados recebidos do Obsidian/Core. Valores não disponíveis não são estimados.");
    const updated = document.querySelector("#last-updated");
    if (updated) updated.textContent = "ATUALIZADO " + new Intl.DateTimeFormat(window.SouthstarLanguage?.getLanguage?.() || "pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date());
  } catch (error) {
    if (requestId !== panelRequestId) return;
    setDashboardMessage(error.message || "Não foi possível carregar esta seção.", "error");
    dashboardContent.innerHTML = '<div class="data-empty">Nenhuma alteração foi executada. Atualize a seção após a recuperação do serviço.</div>';
  }
}

dashboardContent.addEventListener("click", async event => {
  const contestButton = event.target.closest("[data-contest-decision]");
  if (contestButton) {
    const card = contestButton.closest("[data-contest-card]");
    const note = card?.querySelector("[data-review-note]")?.value.trim() || "";
    const decision = contestButton.dataset.contestDecision;
    if (!card || note.length < 8) {
      setDashboardMessage("Escreva uma justificativa de pelo menos oito caracteres antes de decidir.", "error");
      card?.querySelector("[data-review-note]")?.focus();
      return;
    }
    const actionLabel = decision === "accepted" ? "aceitar" : "rejeitar";
    if (!window.confirm("Confirmar a decisão de " + actionLabel + " esta contestação? A decisão será registrada na auditoria.")) return;
    contestButton.disabled = true;
    setDashboardMessage("Registrando a decisão administrativa…");
    try {
      const result = await api("/admin/contests/review", {
        method: "POST",
        body: JSON.stringify({
          contestId: card.dataset.contestId,
          shardId: card.dataset.shardId,
          decision,
          note
        })
      });
      await loadPanel("contests");
      setDashboardMessage(
        result.accessRestored
          ? "Contestação aceita. A ocorrência foi anulada, as restrições foram retiradas e a multa não paga foi cancelada."
          : "Contestação rejeitada. A decisão foi registrada e a ocorrência permanece válida.",
        "success"
      );
    } catch (error) {
      contestButton.disabled = false;
      setDashboardMessage(error.message || "A contestação não foi alterada.", "error");
    }
    return;
  }

  const signalButton = event.target.closest("[data-signal-decision]");
  if (signalButton) {
    const card = signalButton.closest("[data-signal-card]");
    const reason = card?.querySelector("[data-signal-reason]")?.value.trim() || "";
    const decision = signalButton.dataset.signalDecision;
    if (!card || reason.length < 8) {
      setDashboardMessage("Escreva uma justificativa de pelo menos oito caracteres.", "error");
      card?.querySelector("[data-signal-reason]")?.focus();
      return;
    }
    const confirmText = decision === "confirmed"
      ? "Confirmar este sinal? A decisão pode avançar a sequência de avisos e, se a política estiver ativa, criar uma multa no quarto estágio. Nenhuma sessão será encerrada nem o acesso será bloqueado automaticamente."
      : "Descartar este sinal? Nenhum aviso ou multa será gerado por ele.";
    if (!window.confirm(confirmText)) return;
    signalButton.disabled = true;
    setDashboardMessage("Registrando a análise do sinal…");
    try {
      const result = await api("/commercial/occurrences/review", {
        method: "POST",
        body: JSON.stringify({
          eventId: card.dataset.eventId,
          shardId: card.dataset.shardId,
          decision,
          reason
        })
      });
      await loadPanel("commercial");
      let message = "Sinal descartado. Nenhuma advertência ou multa foi gerada.";
      if (decision === "confirmed") {
        if (result.penalty?.chargeCreated && result.penalty?.checkoutError) {
          message = "Sinal confirmado no estágio " + result.stage + ". A cobrança foi registrada, mas o checkout falhou e precisa de revisão administrativa. Nenhuma restrição de acesso ou revogação de sessão foi aplicada.";
        } else if (result.penalty?.chargeCreated) {
          message = "Sinal confirmado no estágio " + result.stage + ". A multa foi criada como cobrança pendente. Nenhuma restrição de acesso ou revogação de sessão foi aplicada.";
        } else if (result.stage >= 4) {
          message = "Sinal confirmado no estágio " + result.stage + ", mas a multa não foi criada porque a política aprovada ou o checkout não está disponível. Nenhum bloqueio automático foi aplicado.";
        } else {
          message = "Sinal confirmado no estágio " + result.stage + ". O aviso correspondente foi registrado. O acesso e as sessões permanecem intactos.";
        }
      }
      setDashboardMessage(message, "success");
    } catch (error) {
      signalButton.disabled = false;
      setDashboardMessage(error.message || "O sinal não foi alterado.", "error");
    }
    return;
  }

  const voidButton = event.target.closest("[data-void-occurrence]");
  if (voidButton) {
    const card = voidButton.closest("[data-occurrence-card]");
    const reason = card?.querySelector("[data-occurrence-reason]")?.value.trim() || "";
    if (!card || reason.length < 8) {
      setDashboardMessage("Escreva um motivo administrativo de pelo menos oito caracteres.", "error");
      card?.querySelector("[data-occurrence-reason]")?.focus();
      return;
    }
    if (!window.confirm("Cancelar esta ocorrência e as consequências associadas? A ação será registrada na auditoria.")) return;
    voidButton.disabled = true;
    setDashboardMessage("Validando e cancelando a ocorrência…");
    try {
      const result = await api("/commercial/occurrences/void", {
        method: "POST",
        body: JSON.stringify({
          occurrenceId: card.dataset.occurrenceId,
          shardId: card.dataset.shardId,
          reason
        })
      });
      await loadPanel("commercial");
      setDashboardMessage(
        result.refundReviewRequired
          ? "Ocorrência cancelada e acesso restaurado. A multa paga foi encaminhada para análise manual de reembolso; nenhum estorno foi iniciado."
          : "Ocorrência cancelada. Multa não paga e restrições associadas foram encerradas.",
        "success"
      );
    } catch (error) {
      voidButton.disabled = false;
      setDashboardMessage(error.message || "A ocorrência e a multa não foram alteradas.", "error");
    }
  }
});

async function enterDashboard(user) {
  dashboardUser = user;
  dashboardLayout.hidden = false;
  document.querySelector("#dashboard-username").textContent = user.displayName || "Nicolas";
  logoutButton.hidden = false;
  await loadPanel("overview");
}

document.querySelectorAll("[data-panel]").forEach(button => {
  button.addEventListener("click", () => void loadPanel(button.dataset.panel));
});

document.querySelector("#logout-button").addEventListener("click", async () => {
  const button = document.querySelector("#logout-button");
  button.disabled = true;
  try {
    await api("/admin/auth/logout", { method: "POST", body: JSON.stringify({}) });
    dashboardUser = null;
    logoutButton.hidden = true;
    panelRequestId += 1;
    window.location.replace("/account/?mode=login&next=%2Fadmin%2F");
  } catch (error) {
    setDashboardMessage(error.message || "Não foi possível revogar a sessão administrativa. Ela continua ativa; tente novamente.", "error");
  } finally {
    button.disabled = false;
  }
});

async function start() {
  try {
    const result = await api("/admin/auth/me");
    if (result?.ok === true && result.user?.role === "admin") {
      await enterDashboard(result.user);
      return;
    }
  } catch (error) {
    if (error.status !== 401) {
      dashboardLayout.hidden = true;
      document.querySelector(".page-shell").textContent = error.message || "O serviço privado está indisponível.";
      return;
    }
  }
  window.location.replace("/account/?mode=login&next=%2Fadmin%2F");
}

function updateThemeControl() {
  const current = window.SouthstarLanguage?.getTheme?.() || "dark";
  const locale = window.SouthstarLanguage?.getLanguage?.() || "pt-BR";
  const labels = {
    "pt-BR": { light: "Ativar tema claro", dark: "Ativar tema escuro" },
    "es-AR": { light: "Activar tema claro", dark: "Activar tema oscuro" },
    "en-CA": { light: "Switch to light theme", dark: "Switch to dark theme" }
  };
  const next = current === "dark" ? "light" : "dark";
  themeToggle.setAttribute("aria-label", labels[locale]?.[next] || "Alternar tema");
  themeToggle.title = labels[locale]?.[next] || "Alternar tema";
  themeToggle.textContent = current === "dark" ? "☼" : "◐";
}
themeToggle.addEventListener("click", async () => {
  themeToggle.disabled = true;
  try { await window.SouthstarLanguage.setTheme(window.SouthstarLanguage.getTheme() === "dark" ? "light" : "dark"); }
  catch (error) { setDashboardMessage(error.message || "Não foi possível alterar o tema.", "error"); }
  finally { themeToggle.disabled = false; updateThemeControl(); }
});
languageSelect.value = window.SouthstarLanguage?.getLanguage?.() || initialAdminLocale;
languageSelect.addEventListener("change", async () => {
  languageSelect.disabled = true;
  try {
    const changed = await window.SouthstarLanguage.setLanguage(languageSelect.value);
    if (!changed) throw new Error("Não foi possível carregar o idioma selecionado.");
  } catch (error) {
    setDashboardMessage(error.message || "Não foi possível alterar o idioma.", "error");
    languageSelect.value = window.SouthstarLanguage.getLanguage();
  } finally { languageSelect.disabled = false; updateThemeControl(); }
});
window.addEventListener("southstar:languagechange", () => { languageSelect.value = window.SouthstarLanguage.getLanguage(); updateThemeControl(); });
window.addEventListener("southstar:themechange", updateThemeControl);
updateThemeControl();

void start();
