import { coreRequest as api } from "../assets/js/shared/core-api.js?v=southstabr-core-api-v7";

const identityForm = document.querySelector("#identity-form");
const secondForm = document.querySelector("#second-form");
const authLayout = document.querySelector("#auth-layout");
const dashboardLayout = document.querySelector("#dashboard-layout");
const authStatus = document.querySelector("#auth-status");
const dashboardMessage = document.querySelector("#dashboard-message");
const dashboardContent = document.querySelector("#dashboard-content");
const secondPasswordField = document.querySelector("#admin-extra");
const secondPasswordLabel = document.querySelector("#admin-extra-label");
const secondPasswordHint = document.querySelector("#admin-extra-hint");

let pendingCredentials = null;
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

function setAuthStatus(message, kind = "") {
  authStatus.replaceChildren(document.createTextNode(message));
  authStatus.dataset.kind = kind;
  authStatus.hidden = !message;
}

function showPrimaryRecoveryLink() {
  setAuthStatus("Por segurança, redefina a senha principal da conta administrativa usando o código de recuperação antes de configurar a segunda senha.", "error");
  const link = document.createElement("a");
  link.href = "/account/?mode=recover";
  link.textContent = "Redefinir senha principal";
  link.className = "auth-inline-link";
  authStatus.append(document.createTextNode(" "), link);
}

function setDashboardMessage(message, kind = "") {
  dashboardMessage.textContent = message;
  dashboardMessage.dataset.kind = kind;
  dashboardMessage.hidden = !message;
}

function setBusy(form, busy, label) {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  button.disabled = busy;
  const text = button.querySelector("span");
  if (text && label) text.textContent = label;
}

function showAuth() {
  pendingCredentials = null;
  authLayout.hidden = false;
  dashboardLayout.hidden = true;
  identityForm.hidden = false;
  secondForm.hidden = true;
  identityForm.reset();
  secondForm.reset();
  void refreshAuthStatus();
}

async function refreshAuthStatus() {
  try {
    const state = await api("/admin/auth/status");
    if (state.primaryPasswordRotationRequired) {
      showPrimaryRecoveryLink();
    } else if (state.ownerIdentityReady !== true) {
      setAuthStatus("A identidade administrativa protegida não corresponde à única conta ADMIN ativa. O acesso permanece bloqueado até corrigir a configuração privada no Obsidian.", "error");
    } else if (state.setupAvailable) {
      setAuthStatus("Primeiro acesso: confirme sua conta ADMIN e cadastre uma segunda senha exclusiva, com pelo menos 12 caracteres.");
    } else if (state.ownerConfigured) {
      setAuthStatus("A autenticação administrativa está configurada. Entre com o usuário ADMIN e as duas senhas.");
    } else {
      setAuthStatus("O acesso ainda não pode ser habilitado: é necessário existir exatamente uma conta ADMIN ativa entre ACCOUNTS A, B e C.");
    }
  } catch (error) {
    setAuthStatus(error.message || "Não foi possível verificar o serviço privado de autenticação.", "error");
  }
}

async function beginSecondPasswordStep(username, password) {
  setAuthStatus("");
  try {
    const state = await api("/admin/auth/status");
    if (state.primaryPasswordRotationRequired) {
      pendingCredentials = null;
      identityForm.elements.password.value = "";
      showPrimaryRecoveryLink();
      return;
    }
    if (state.ownerIdentityReady !== true) {
      throw new Error("A identidade administrativa protegida não corresponde à única conta ADMIN ativa. O acesso permanece bloqueado até corrigir a configuração privada no Obsidian.");
    }
    if (!state.ownerConfigured && !state.setupAvailable) {
      throw new Error("A configuração administrativa não está disponível. O serviço precisa localizar exatamente uma conta ADMIN ativa.");
    }
    const setup = state.setupAvailable === true && state.ownerConfigured !== true;
    pendingCredentials = { username, password, setup };
    identityForm.hidden = true;
    secondForm.hidden = false;
    secondPasswordField.value = "";
    secondPasswordField.autocomplete = setup ? "new-password" : "current-password";
    secondPasswordLabel.textContent = setup ? "Defina sua segunda senha" : "Senha adicional";
    secondPasswordField.placeholder = setup ? "Crie uma senha exclusiva" : "Digite sua segunda senha";
    secondPasswordHint.textContent = setup
      ? "Mínimo de 12 caracteres. Ela será armazenada somente como hash no DIRECTORY, sob controle do Obsidian."
      : "Use a segunda senha cadastrada. Ela deve ser diferente da senha principal.";
    setAuthStatus(setup
      ? "Etapa 2 de 2: cadastre a segunda senha da conta ADMIN."
      : "Etapa 2 de 2: confirme a segunda senha da conta ADMIN.");
    secondPasswordField.focus();
  } catch (error) {
    pendingCredentials = null;
    setAuthStatus(error.message || "Não foi possível iniciar a autenticação administrativa.", "error");
  }
}

identityForm.addEventListener("submit", async event => {
  event.preventDefault();
  const username = identityForm.elements.username.value.trim().toLowerCase();
  const password = identityForm.elements.password.value;
  if (!/^[a-z0-9._-]{3,50}$/.test(username) || password.length < 1 || password.length > 128) {
    setAuthStatus("Confira o nome de usuário e a senha principal.", "error");
    return;
  }
  setAuthStatus("");
  setBusy(identityForm, true, "Verificando…");
  await beginSecondPasswordStep(username, password);
  setBusy(identityForm, false, "Continuar");
});

secondForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!pendingCredentials) {
    showAuth();
    return;
  }
  const secondPassword = secondPasswordField.value;
  if (secondPassword.length < 12 || secondPassword.length > 128 ||
      secondPassword === pendingCredentials.password) {
    setAuthStatus("A segunda senha precisa ter pelo menos 12 caracteres e ser diferente da senha principal.", "error");
    secondPasswordField.focus();
    return;
  }

  setBusy(secondForm, true, "Validando…");
  setAuthStatus("");
  const credentials = pendingCredentials;
  try {
    if (credentials.setup) {
      const setup = await api("/admin/auth/bootstrap", {
        method: "POST",
        body: JSON.stringify({
          username: credentials.username,
          password: credentials.password,
          secondPassword
        })
      });
      if (setup.ownerConfigured !== true) throw new Error("O cadastro da segunda senha administrativa não foi confirmado pelo servidor.");
    }

    const result = await api("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify({
        username: credentials.username,
        password: credentials.password,
        secondPassword
      })
    });
    if (result?.user?.role !== "admin" || typeof result.user.username !== "string") {
      throw new Error("O servidor não confirmou uma sessão administrativa válida.");
    }
    pendingCredentials = null;
    identityForm.reset();
    secondForm.reset();
    await enterDashboard(result.user);
  } catch (error) {
    pendingCredentials = null;
    identityForm.reset();
    secondForm.reset();
    identityForm.hidden = false;
    secondForm.hidden = true;
    setAuthStatus(error.message || "Não foi possível autenticar a conta ADMIN.", "error");
    identityForm.elements.username.focus();
  } finally {
    setBusy(secondForm, false, "Verificar acesso");
  }
});

document.querySelector("#back-button").addEventListener("click", () => {
  pendingCredentials = null;
  secondForm.reset();
  secondForm.hidden = true;
  identityForm.hidden = false;
  setAuthStatus("A autenticação foi cancelada. As senhas digitadas não foram mantidas.");
  identityForm.elements.password.value = "";
  identityForm.elements.username.focus();
});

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
    metric("Assinaturas ativas", total("active_subscriptions")) +
    metric("Contestações pendentes", total("pending_contests")) +
    metric("Cobranças em aberto", total("open_charges")) +
    metric("Eventos de auditoria", metrics.audit_events) +
  '</div>' +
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
  authLayout.hidden = true;
  dashboardLayout.hidden = false;
  document.querySelector("#dashboard-username").textContent = user.username || "Administrador";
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
    panelRequestId += 1;
    showAuth();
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
      authLayout.hidden = false;
      dashboardLayout.hidden = true;
      setAuthStatus(error.message || "O serviço privado está indisponível.", "error");
      return;
    }
  }
  showAuth();
}

void start();
