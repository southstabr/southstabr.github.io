import { coreRequest as api } from "../assets/js/shared/core-api.js?v=southstabr-core-api-v7";

const identityForm = document.querySelector("#identity-form");
const secondForm = document.querySelector("#second-form");
const authLayout = document.querySelector("#auth-layout");
const dashboardLayout = document.querySelector("#dashboard-layout");
const authStatus = document.querySelector("#auth-status");
const dashboardMessage = document.querySelector("#dashboard-message");
const dashboardContent = document.querySelector("#dashboard-content");
const secondPasswordField = document.querySelector("#owner-extra");
const secondPasswordLabel = document.querySelector("#owner-extra-label");
const secondPasswordHint = document.querySelector("#owner-extra-hint");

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
  setAuthStatus("Por segurança, redefina a senha principal da conta usando o código de recuperação antes de configurar o acesso do proprietário.", "error");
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
    } else if (state.ownerIdentityReady !== true && state.ownerConfigured !== true) {
      setAuthStatus("A identidade protegida do proprietário não corresponde à única conta ADMIN ativa. O acesso permanece bloqueado até corrigir a configuração privada no Obsidian.", "error");
    } else if (state.setupAvailable) {
      setAuthStatus("Primeiro acesso: confirme sua conta ADMIN e cadastre uma segunda senha exclusiva, com pelo menos 12 caracteres.");
    } else if (state.ownerConfigured) {
      setAuthStatus("A identidade do proprietário está configurada. Entre com a conta ADMIN e as duas senhas.");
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
    if (state.ownerIdentityReady !== true && state.ownerConfigured !== true) {
      throw new Error("The protected owner identity does not match the sole active ADMIN account. Access remains blocked until the private Obsidian configuration is corrected.");
    }
    if (!state.ownerConfigured && !state.setupAvailable) {
      throw new Error("A configuração do proprietário não está disponível. O serviço precisa localizar exatamente uma conta ADMIN ativa.");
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
      ? "Etapa 2 de 2: cadastre a senha adicional do proprietário."
      : "Etapa 2 de 2: confirme a senha adicional do proprietário.");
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
      if (setup.ownerConfigured !== true) throw new Error("O cadastro da segunda senha não foi confirmado pelo servidor.");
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
    setAuthStatus(error.message || "Não foi possível autenticar o proprietário.", "error");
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
  const shardValues = Object.values(shards).filter(value => value && value.state === "connected");
  const total = key => shardValues.reduce((sum, shard) => sum + Number(shard[key] || 0), 0);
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

function renderCommercial(data) {
  return '<div class="data-grid">' +
    metric("Assinaturas", data.subscriptions?.length || 0) +
    metric("Alterações de plano", data.planChanges?.length || 0) +
    metric("Cobranças", data.charges?.length || 0) +
    metric("Pagamentos", data.payments?.length || 0) +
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
  return panel("Contestações pendentes", table(data.contests, [
    { key: "account_display_name", label: "Conta" },
    { key: "account_username", label: "Usuário" },
    { key: "occurrence_number", label: "Ocorrência" },
    { key: "reason", label: "Motivo" },
    { key: "status", label: "Estado" },
    { key: "submitted_at", label: "Enviada em", value: row => dateValue(row.submitted_at) },
    { key: "shardId", label: "Banco" }
  ]));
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

async function enterDashboard(user) {
  dashboardUser = user;
  authLayout.hidden = true;
  dashboardLayout.hidden = false;
  document.querySelector("#dashboard-username").textContent = user.username || "Proprietário";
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
