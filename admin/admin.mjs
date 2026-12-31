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
    "Central do proprietário":"Centro del propietario",
    "Painel do proprietário":"Panel del propietario",
    "Visão geral":"Vista general",
    "Proprietário único":"Propietario único",
    "SOUTHSTABR · CENTRAL DO PROPRIETÁRIO":"SOUTHSTABR · CENTRO DEL PROPIETARIO",
    "Southstabr · Central do proprietário":"Southstabr · Centro del propietario",
    "Southstabr, página inicial":"Inicio de Southstabr",
    "Idioma":"Idioma",
    "Painel do proprietário":"Panel del propietario",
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
    "Intensidade do fluxo":"Intensidad del flujo",
    "Aguardando leitura autorizada":"Esperando una lectura autorizada",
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
    "LEITURA SOB DEMANDA · SEM ATUALIZAÇÃO CONTÍNUA":"LECTURA BAJO DEMANDA · SIN ACTUALIZACIÓN CONTINUA",
    "SEM AMOSTRA":"SIN MUESTRA",
    "OBSIDIAN · SEM AMOSTRA":"OBSIDIAN · SIN MUESTRA"
  },
  "en-CA": {
    "Central do proprietário":"Owner workspace",
    "Painel do proprietário":"Owner dashboard",
    "Visão geral":"Overview",
    "Proprietário único":"Sole owner",
    "SOUTHSTABR · CENTRAL DO PROPRIETÁRIO":"SOUTHSTABR · OWNER WORKSPACE",
    "Southstabr · Central do proprietário":"Southstabr · Owner workspace",
    "Southstabr, página inicial":"Southstabr homepage",
    "Idioma":"Language",
    "Painel do proprietário":"Owner dashboard",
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
    "Intensidade do fluxo":"Traffic intensity",
    "Aguardando leitura autorizada":"Waiting for an authorised reading",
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
    "LEITURA SOB DEMANDA · SEM ATUALIZAÇÃO CONTÍNUA":"ON-DEMAND READING · NO CONTINUOUS REFRESH",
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
const themeToggle = document.querySelector("#theme-toggle");
const languageSelect = document.querySelector("#language-select");
const logoutButton = document.querySelector("#logout-button");
const lastUpdated = document.querySelector("#last-updated");

function setDashboardMessage(message, kind = "") {
  dashboardMessage.textContent = message;
  dashboardMessage.dataset.kind = kind;
  dashboardMessage.hidden = !message;
}

function metric(label, detail) {
  return '<article class="signal-metric">' +
    '<span>' + label + '</span>' +
    '<strong aria-label="Sem dados disponíveis">—</strong>' +
    '<small>' + detail + '</small>' +
  '</article>';
}

function chartGrid() {
  const horizontal = [48, 96, 144, 192].map(y =>
    '<line class="chart-grid-lines" x1="0" y1="' + y + '" x2="680" y2="' + y + '"></line>'
  ).join("");
  const vertical = [136, 272, 408, 544].map(x =>
    '<line class="chart-grid-lines" x1="' + x + '" y1="0" x2="' + x + '" y2="240"></line>'
  ).join("");
  return '<svg viewBox="0 0 680 240" preserveAspectRatio="none" aria-hidden="true">' +
    '<g>' + horizontal + vertical + '</g>' +
    '<line class="chart-baseline" x1="0" y1="239" x2="680" y2="239"></line>' +
  '</svg>';
}

function chartPanel(kicker, title, description, footer, wide = false) {
  return '<article class="chart-panel' + (wide ? ' chart-panel--wide' : '') + '">' +
    '<header class="chart-panel__header">' +
      '<div class="chart-panel__heading">' +
        '<p class="chart-kicker">' + kicker + '</p>' +
        '<h2>' + title + '</h2>' +
        '<p class="chart-description">' + description + '</p>' +
      '</div>' +
      '<span class="chart-status">SEM AMOSTRA</span>' +
    '</header>' +
    '<div class="chart-plot" role="group" aria-label="' + title + ': sem dados disponíveis.">' +
      chartGrid() +
      '<div class="chart-empty">' +
        '<span class="chart-empty-mark" aria-hidden="true">✦</span>' +
        '<strong>Aguardando dados do Obsidian</strong>' +
        '<p>O painel ainda não recebe esta série por uma rota administrativa autorizada.</p>' +
      '</div>' +
    '</div>' +
    '<footer class="chart-panel__footer"><span>' + footer + '</span><span>LEITURA SOB DEMANDA</span></footer>' +
  '</article>';
}

function renderOverview() {
  return '<div class="owner-overview">' +
    '<div class="overview-intro">' +
      '<p>Indicadores mantidos pelo Obsidian. Esta área apenas apresenta as leituras autorizadas.</p>' +
      '<span class="read-mode">Leitura sob demanda</span>' +
    '</div>' +
    '<section class="signal-strip" aria-label="Indicadores principais">' +
      metric("Usuários cadastrados", "Aguardando leitura autorizada") +
      metric("Usuários online agora", "Aguardando leitura autorizada") +
      metric("Intensidade do fluxo", "Volume e pressão das operações") +
    '</section>' +
    '<section class="analytics-grid" aria-label="Gráficos da plataforma">' +
      chartPanel("BASE DE USUÁRIOS", "Crescimento de usuários", "Série histórica da base registrada", "OBSIDIAN · SEM AMOSTRA", true) +
      chartPanel("PRESENÇA", "Presença online", "Presença confirmada no momento", "OBSIDIAN · SEM AMOSTRA") +
      chartPanel("FLUXO OPERACIONAL", "Intensidade das operações", "Volume, fila e latência das operações processadas pelo Obsidian", "OBSIDIAN · SEM AMOSTRA") +
    '</section>' +
    '<p class="overview-footnote"><span aria-hidden="true">i</span>O painel não consulta bancos de dados para montar estes indicadores. As leituras aparecerão quando o Obsidian as disponibilizar por uma rota administrativa autorizada. A frequência de atualização continuará sob controle do Obsidian.</p>' +
  '</div>';
}

async function enterDashboard(user) {
  accessError.hidden = true;
  dashboardLayout.hidden = false;
  dashboardUsername.textContent = user?.username || "southstabr.owner";
  logoutButton.hidden = false;
  dashboardContent.innerHTML = renderOverview();
  setDashboardMessage(
    "Os gráficos estão preparados. Os valores serão exibidos quando a leitura autorizada do Obsidian estiver conectada a esta interface."
  );
  lastUpdated.textContent = "AGUARDANDO TELEMETRIA";
}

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
  }
}

logoutButton.addEventListener("click", async () => {
  if (logoutButton.disabled) return;
  logoutButton.disabled = true;
  logoutButton.setAttribute("aria-busy", "true");
  try {
    await api("/admin/auth/logout", { method: "POST", body: JSON.stringify({}) });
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
  try {
    await window.SouthstarLanguage.setTheme(
      window.SouthstarLanguage.getTheme() === "dark" ? "light" : "dark"
    );
  } catch (error) {
    setDashboardMessage(error.message || "Não foi possível alterar o tema.", "error");
  } finally {
    themeToggle.disabled = false;
    updateThemeControl();
  }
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
  } finally {
    languageSelect.disabled = false;
    updateThemeControl();
  }
});

window.addEventListener("southstar:languagechange", () => {
  languageSelect.value = window.SouthstarLanguage.getLanguage();
  updateThemeControl();
});
window.addEventListener("southstar:themechange", updateThemeControl);
updateThemeControl();

void start();