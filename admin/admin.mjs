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
    "Área administrativa":"Área de administración",
    "Administrador · Obsidian":"Administrador · Obsidian",
    "Visão geral":"Vista general",
    "Administrador":"Administrador",
    "SOUTHSTABR · ÁREA ADMINISTRATIVA":"SOUTHSTABR · ÁREA DE ADMINISTRACIÓN",
    "Southstabr · Área administrativa":"Southstabr · Área de administración",
    "Southstabr, página inicial":"Inicio de Southstabr",
    "Idioma":"Idioma",
    "Uma leitura do movimento da Southstabr, sem interferir na execução da plataforma.":"Una lectura del movimiento de Southstabr, sin interferir en la ejecución de la plataforma.",
    "Aguardando leitura autorizada":"Esperando una lectura autorizada",
    "Presença confirmada pelo Obsidian":"Presencia confirmada por Obsidian",
    "Volume e pressão das operações":"Volumen y presión de las operaciones",
    "BASE DE USUÁRIOS":"BASE DE USUARIOS",
    "PRESENÇA":"PRESENCIA",
    "FLUXO OPERACIONAL":"FLUJO OPERATIVO",
    "Gráficos da plataforma":"Gráficos de la plataforma",
    "Os gráficos estão preparados. Os valores serão exibidos quando a leitura autorizada do Obsidian estiver conectada a esta interface.":"Los gráficos están preparados. Los valores aparecerán cuando la lectura autorizada de Obsidian esté conectada a esta interfaz.",
    "O painel não consulta bancos de dados para montar estes indicadores. As leituras aparecerão quando o Obsidian as disponibilizar por uma rota administrativa autorizada. A frequência de atualização continuará sob controle do Obsidian.":"El panel no consulta bases de datos para construir estos indicadores. Las lecturas aparecerán cuando Obsidian las habilite mediante una ruta administrativa autorizada. Obsidian seguirá controlando la frecuencia de actualización.",
    "Não foi possível validar a sessão administrativa. O painel permanece bloqueado até a autenticação ser confirmada.":"No se pudo validar la sesión administrativa. El panel permanecerá bloqueado hasta confirmar la autenticación.",
    "LEITURA SOB DEMANDA · SEM ATUALIZAÇÃO CONTÍNUA":"LECTURA BAJO DEMANDA · SIN ACTUALIZACIÓN CONTINUA",
    "Indicadores mantidos pelo Obsidian. Esta área apenas apresenta as leituras autorizadas.":"Indicadores mantenidos por Obsidian. Esta área solo presenta las lecturas autorizadas.",
    "Leitura sob demanda":"Lectura bajo demanda",
    "Usuários cadastrados":"Usuarios registrados",
    "Usuários online agora":"Usuarios en línea ahora",
    "Contas ativas":"Cuentas activas",
    "Usuários online":"Usuarios en línea",
    "Sessões simultâneas":"Sesiones simultáneas",
    "Operações em andamento":"Operaciones en curso",
    "Operações na fila":"Operaciones en cola",
    "Pico de solicitações de dados simultâneas":"Pico de solicitudes de datos simultáneas",
    "Pico de requisições simultâneas":"Máximo de solicitudes simultáneas",
    "Intensidade do fluxo":"Intensidad del flujo",
    "Crescimento de usuários":"Crecimiento de usuarios",
    "Série histórica da base registrada":"Serie histórica de la base registrada",
    "Presença online":"Presencia en línea",
    "Presença confirmada no momento":"Presencia confirmada en este momento",
    "Intensidade das operações":"Intensidad de las operaciones",
    "Volume, fila e latência das operações processadas pelo Obsidian":"Volumen, cola y latencia de las operaciones procesadas por Obsidian",
    "Aguardando dados do Obsidian":"Esperando datos de Obsidian",
    "O painel ainda não recebe esta série por uma rota administrativa autorizada.":"El panel todavía no recibe esta serie mediante una ruta administrativa autorizada.",
    "O painel não consulta bancos de dados para montar estes indicadores. As leituras aparecerão quando o Obsidian as disponibilizar por uma rota administrativa autorizada.":"El panel no consulta bases de datos para construir estos indicadores. Las lecturas aparecerán cuando Obsidian las ponga a disposición mediante una ruta administrativa autorizada.",
    "Leitura do Obsidian · sob demanda":"Lectura de Obsidian · bajo demanda",
    "Sem amostra":"Sin muestra",
    "Sair da conta":"Cerrar sesión",
    "Não foi possível encerrar a sessão administrativa. Ela continua ativa; tente novamente.":"No se pudo cerrar la sesión administrativa. Sigue activa; vuelve a intentarlo.",
    "Não foi possível validar a sessão administrativa.":"No se pudo validar la sesión administrativa.",
    "AGUARDANDO TELEMETRIA":"ESPERANDO TELEMETRÍA",
    "SEM AMOSTRA":"SIN MUESTRA",
    "OBSIDIAN · SEM AMOSTRA":"OBSIDIAN · SIN MUESTRA"
  },
  "en-CA": {
    "Área administrativa":"Administrator workspace",
    "Administrador · Obsidian":"Administrator · Obsidian",
    "Visão geral":"Overview",
    "Administrador":"Administrator",
    "SOUTHSTABR · ÁREA ADMINISTRATIVA":"SOUTHSTABR · ADMINISTRATOR WORKSPACE",
    "Southstabr · Área administrativa":"Southstabr · Administrator workspace",
    "Southstabr, página inicial":"Southstabr homepage",
    "Idioma":"Language",
    "Uma leitura do movimento da Southstabr, sem interferir na execução da plataforma.":"A view of Southstabr activity, without intervening in platform execution.",
    "Aguardando leitura autorizada":"Waiting for an authorised reading",
    "Presença confirmada pelo Obsidian":"Presence confirmed by Obsidian",
    "Volume e pressão das operações":"Operational volume and pressure",
    "BASE DE USUÁRIOS":"USER BASE",
    "PRESENÇA":"PRESENCE",
    "FLUXO OPERACIONAL":"OPERATIONAL FLOW",
    "Gráficos da plataforma":"Platform charts",
    "Os gráficos estão preparados. Os valores serão exibidos quando a leitura autorizada do Obsidian estiver conectada a esta interface.":"The charts are ready. Values will appear when the authorised Obsidian reading is connected to this interface.",
    "O painel não consulta bancos de dados para montar estes indicadores. As leituras aparecerão quando o Obsidian as disponibilizar por uma rota administrativa autorizada. A frequência de atualização continuará sob controle do Obsidian.":"This panel does not query databases to build these indicators. Readings will appear when Obsidian makes them available through an authorised administrative route. Obsidian will continue to control the update frequency.",
    "Não foi possível validar a sessão administrativa. O painel permanece bloqueado até a autenticação ser confirmada.":"The administrative session could not be validated. The dashboard will remain locked until authentication is confirmed.",
    "LEITURA SOB DEMANDA · SEM ATUALIZAÇÃO CONTÍNUA":"ON-DEMAND READING · NO CONTINUOUS REFRESH",
    "Indicadores mantidos pelo Obsidian. Esta área apenas apresenta as leituras autorizadas.":"Indicators maintained by Obsidian. This area only presents authorised readings.",
    "Leitura sob demanda":"On-demand reading",
    "Usuários cadastrados":"Registered users",
    "Usuários online agora":"Users online now",
    "Contas ativas":"Active accounts",
    "Usuários online":"Users online",
    "Sessões simultâneas":"Concurrent sessions",
    "Operações em andamento":"Operations in progress",
    "Operações na fila":"Queued operations",
    "Pico de solicitações de dados simultâneas":"Peak simultaneous data requests",
    "Pico de requisições simultâneas":"Peak concurrent requests",
    "Intensidade do fluxo":"Traffic intensity",
    "Crescimento de usuários":"User growth",
    "Série histórica da base registrada":"Historical view of the registered user base",
    "Presença online":"Online presence",
    "Presença confirmada no momento":"Confirmed presence at this time",
    "Intensidade das operações":"Operational intensity",
    "Volume, fila e latência das operações processadas pelo Obsidian":"Volume, queue and latency of operations processed by Obsidian",
    "Aguardando dados do Obsidian":"Waiting for Obsidian data",
    "O painel ainda não recebe esta série por uma rota administrativa autorizada.":"This panel does not yet receive this series through an authorised administrative route.",
    "O painel não consulta bancos de dados para montar estes indicadores. As leituras aparecerão quando o Obsidian as disponibilizar por uma rota administrativa autorizada.":"This panel does not query databases to build these indicators. Readings will appear when Obsidian makes them available through an authorised administrative route.",
    "Leitura do Obsidian · sob demanda":"Obsidian reading · on demand",
    "Sem amostra":"No sample",
    "Sair da conta":"Log out",
    "Não foi possível encerrar a sessão administrativa. Ela continua ativa; tente novamente.":"The administrative session could not be ended. It remains active; try again.",
    "Não foi possível validar a sessão administrativa.":"The administrative session could not be validated.",
    "AGUARDANDO TELEMETRIA":"WAITING FOR TELEMETRY",
    "SEM AMOSTRA":"NO SAMPLE",
    "OBSIDIAN · SEM AMOSTRA":"OBSIDIAN · NO SAMPLE"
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
    window.SouthstarLanguage.registerCatalog(
      "hub",
      Object.fromEntries([...loadedAdminCatalogs].map(([key, value]) => [key, adminCatalog(key, value)]))
    );
  }
});

const dashboardLayout = document.querySelector("#dashboard-layout");
const dashboardMessage = document.querySelector("#dashboard-message");
const dashboardContent = document.querySelector("#dashboard-content");
const dashboardUsername = document.querySelector("#dashboard-username");
const accessError = document.querySelector("#access-error");
const logoutButton = document.querySelector("#logout-button");
const lastUpdated = document.querySelector("#last-updated");

function setDashboardMessage(message, kind = "") {
  dashboardMessage.textContent = message;
  dashboardMessage.dataset.kind = kind;
  dashboardMessage.hidden = !message;
}

function number(value) {
  return new Intl.NumberFormat(initialAdminLocale).format(Number(value || 0));
}

function metric(label, value, detail) {
  return '<article class="signal-metric"><span>' + label + '</span>' +
    '<strong>' + number(value) + '</strong><small>' + detail + '</small></article>';
}

function chartGrid() {
  const horizontal = [48, 96, 144, 192].map(y =>
    '<line class="chart-grid-lines" x1="0" y1="' + y + '" x2="680" y2="' + y + '"></line>'
  ).join("");
  const vertical = [136, 272, 408, 544].map(x =>
    '<line class="chart-grid-lines" x1="' + x + '" y1="0" x2="' + x + '" y2="240"></line>'
  ).join("");
  return horizontal + vertical;
}

function chartPanel(kicker, title, description, history, key) {
  const values = (Array.isArray(history) ? history : []).map(row => { const value = Number(row?.[key]); return Number.isFinite(value) && value >= 0 ? value : 0; });
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => {
    const x = values.length < 2 ? 340 : index * 680 / (values.length - 1);
    const y = 220 - (value / max) * 190;
    return x.toFixed(1) + "," + y.toFixed(1);
  }).join(" ");
  const latest = values.length ? number(values[values.length - 1]) : "—";
  const plot = values.length
    ? '<svg viewBox="0 0 680 240" preserveAspectRatio="none" role="img" aria-label="' + title + ': ' + latest + '">' +
        '<g>' + chartGrid() + '</g><polyline class="metrics-line" points="' + points + '"></polyline>' +
        '<circle class="metrics-point" cx="' + (values.length < 2 ? 340 : 680) + '" cy="' +
        (220 - (values[values.length - 1] / max) * 190) + '" r="5"></circle></svg>'
    : '<svg viewBox="0 0 680 240" preserveAspectRatio="none" aria-hidden="true"><g>' + chartGrid() + '</g></svg>';
  return '<article class="chart-panel"><header class="chart-panel__header"><div class="chart-panel__heading">' +
    '<p class="chart-kicker">' + kicker + '</p><h2>' + title + '</h2><p class="chart-description">' +
    description + '</p></div><span class="chart-status">' + (values.length ? 'ATUALIZADO' : 'SEM AMOSTRA') +
    '</span></header><div class="chart-plot">' + plot +
    (values.length ? '' : '<div class="chart-empty"><strong>Aguardando a primeira amostra</strong><p>O histórico começa a ser formado a partir desta leitura.</p></div>') +
    '</div><footer class="chart-panel__footer"><span>' + latest + '</span><span>ÚLTIMAS 24 HORAS</span></footer></article>';
}

function renderOverview(data) {
  if (data?.available !== true) {
    return '<div class="owner-overview"><div class="overview-intro">' +
      '<p>O Obsidian ainda está preparando a primeira amostra operacional.</p><span class="read-mode">Coleta automática · 60 s</span></div>' +
      '<p class="dashboard-loading">Os primeiros indicadores aparecerão depois da próxima coleta agendada. Nenhum valor é estimado ou preenchido artificialmente.</p></div>';
  }
  const history = Array.isArray(data?.history) ? data.history : [];
  return '<div class="owner-overview"><div class="overview-intro">' +
    '<p>Indicadores agregados pelo Obsidian e registrados no D1-6 uma vez por minuto.</p><span class="read-mode">Amostra automática · 60 s</span></div>' +
    '<section class="signal-strip" aria-label="Indicadores principais">' +
    metric("Contas ativas", data?.registeredUsers, "Contas ativas nos três repertórios de contas") +
    metric("Usuários online", data?.onlineUsers, "Atividade confirmada nos últimos 5 minutos") +
    metric("Sessões simultâneas", data?.concurrentSessions, "Sessões ativas nos últimos 5 minutos") +
    metric("Operações em andamento", data?.activeOperations, "Admissões ativas no Obsidian") +
    metric("Operações na fila", data?.queuedOperations, "Aguardando capacidade") +
    metric("Pico de solicitações de dados simultâneas", data?.peakDataOperations, "Maior concorrência observada no último minuto") +
    '</section><section class="analytics-grid" aria-label="Gráficos operacionais">' +
    chartPanel("PRESENÇA", "Usuários online", "Pessoas distintas com sessão ativa.", history, "online_users") +
    chartPanel("CONCORRÊNCIA", "Sessões simultâneas", "Sessões ativas, incluindo múltiplos dispositivos.", history, "concurrent_sessions") +
    chartPanel("FLUXO", "Operações em andamento", "Trabalho admitido pelo coordenador central.", history, "active_operations") +
    chartPanel("CAPACIDADE", "Operações na fila", "Solicitações aguardando liberação.", history, "queued_operations") +
    chartPanel("DADOS", "Pico de requisições simultâneas", "Maior número de operações do serviço de dados executadas ao mesmo tempo durante um minuto.", history, "peak_data_operations") +
    '</section><p class="overview-footnote">A presença considera uma janela de atividade de cinco minutos. Usuários distintos e sessões simultâneas são contados separadamente. Última leitura: ' +
    new Date(data?.sampledAt || Date.now()).toLocaleString(initialAdminLocale) + '.</p></div>';
}

let metricsRefreshTimer = null;
let metricsRefreshInFlight = false;

async function refreshMetrics() {
  if (metricsRefreshInFlight || dashboardLayout.hidden || document.visibilityState === "hidden") return;
  metricsRefreshInFlight = true;
  try {
    const data = await api("/admin/metrics", { headers: { "Accept": "application/json" }, cache: "no-store" });
    if (data?.ok !== true || typeof data.available !== "boolean" ||
        (data.available && (!Number.isFinite(Date.parse(data.sampledAt)) || !Array.isArray(data.history))) ||
        (!data.available && !Array.isArray(data.history))) {
      throw new Error("A leitura operacional não foi confirmada ou retornou dados inválidos.");
    }
    if (dashboardLayout.hidden) return;
    dashboardContent.innerHTML = renderOverview(data);
    setDashboardMessage("");
    lastUpdated.textContent = data.available
      ? "AMOSTRA " + new Date(data.sampledAt).toLocaleTimeString(initialAdminLocale)
      : "AGUARDANDO PRIMEIRA AMOSTRA";
  } catch (error) {
    setDashboardMessage(error.message || "Não foi possível carregar as métricas operacionais.", "error");
    lastUpdated.textContent = "LEITURA INDISPONÍVEL";
  } finally {
    metricsRefreshInFlight = false;
  }
}

async function enterDashboard(user) {
  accessError.hidden = true;
  dashboardLayout.hidden = false;
  dashboardUsername.textContent = user?.username || "southstabr.owner";
  logoutButton.hidden = false;
  dashboardContent.innerHTML = '<p class="dashboard-loading">Carregando métricas operacionais do Obsidian…</p>';
  await refreshMetrics();
  if (metricsRefreshTimer) clearInterval(metricsRefreshTimer);
  metricsRefreshTimer = setInterval(() => void refreshMetrics(), 60000);
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") void refreshMetrics();
});
window.addEventListener("pagehide", () => {
  if (metricsRefreshTimer) clearInterval(metricsRefreshTimer);
});

async function start() {
  try {
    const result = await api("/admin/auth/me");
    if (result?.ok === true && result.user?.role === "admin") {
      await enterDashboard(result.user);
      return;
    }
    window.location.replace("/account/?mode=login&next=%2Fadmin%2F");
  } catch (error) {
    if (error.status === 401 || error.status === 403) {
      window.location.replace("/account/?mode=login&next=%2Fadmin%2F");
      return;
    }
    dashboardLayout.hidden = true;
    logoutButton.hidden = true;
    accessError.textContent = error.message || "Não foi possível validar a sessão administrativa. O painel permanece bloqueado até a autenticação ser confirmada.";
    accessError.hidden = false;
  } finally {
    window.__southstabrReleasePreloader?.();
  }
}

logoutButton.addEventListener("click", async () => {
  if (logoutButton.disabled) return;
  logoutButton.disabled = true;
  logoutButton.setAttribute("aria-busy", "true");
  try {
    const result = await api("/admin/auth/logout", { method: "POST" });
    if (result?.ok !== true) throw new Error("O servidor não confirmou o encerramento da sessão administrativa.");
    logoutButton.hidden = true;
    dashboardLayout.hidden = true;
    window.location.replace("/account/?mode=login&next=%2Fadmin%2F");
  } catch (error) {
    setDashboardMessage(
      error.message || "Não foi possível encerrar a sessão administrativa. Ela continua ativa; tente novamente.",
      "error"
    );
  } finally {
    logoutButton.disabled = false;
    logoutButton.removeAttribute("aria-busy");
  }
});

void start();