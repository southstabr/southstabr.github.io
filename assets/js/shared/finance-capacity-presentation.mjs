const STATES = Object.freeze(["normal","attention","recovering","pressure","critical","unknown"]);

function safeState(value) {
  return STATES.includes(value) ? value : "unknown";
}

function safeScore(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(Math.min(100, Math.max(0, number))) : null;
}

export function formatFinanceCapacity(capacity, language = "en-CA") {
  const locale = String(language || "en-CA").toLowerCase();
  const pt = locale.startsWith("pt");
  const es = locale.startsWith("es");
  const labels = pt
    ? {normal:"Normal",attention:"Atenção",recovering:"Em recuperação",pressure:"Sob pressão",critical:"Crítico",unknown:"Não verificado"}
    : es
      ? {normal:"Normal",attention:"Atención",recovering:"En recuperación",pressure:"Bajo presión",critical:"Crítico",unknown:"Sin verificar"}
      : {normal:"Normal",attention:"Attention",recovering:"Recovering",pressure:"Under pressure",critical:"Critical",unknown:"Not verified"};

  const state = safeState(capacity?.state);
  if (!capacity || state === "unknown") {
    const detail = pt
      ? "O Obsidian não forneceu uma leitura de capacidade para o D1 Finance. Isso não significa, por si só, que o banco esteja indisponível."
      : es
        ? "Obsidian no proporcionó una lectura de capacidad de Finance D1. Esto no significa, por sí solo, que la base de datos no esté disponible."
        : "Obsidian did not provide a Finance D1 capacity reading. This does not, by itself, mean the database is unavailable.";
    return {state:"unknown",text:labels.unknown+" · "+detail};
  }

  const descriptions = pt
    ? {
        normal:"O D1 Finance está dentro do orçamento operacional observado.",
        attention:"A carga do D1 Finance está elevada; os limites de admissão continuam ativos.",
        recovering:"O D1 Finance está em recuperação. Novas sessões continuam pausadas até a recuperação estável.",
        pressure:"O D1 Finance está sob pressão. Novas sessões podem ser pausadas; sessões existentes seguem conforme as permissões abaixo.",
        critical:"O D1 Finance está em estado crítico. O Obsidian bloqueia operações não permitidas pelo estado de capacidade."
      }
    : es
      ? {
          normal:"Finance D1 está dentro del presupuesto operativo observado.",
          attention:"La carga de Finance D1 está elevada; los límites de admisión siguen activos.",
          recovering:"Finance D1 se está recuperando. Las nuevas sesiones siguen pausadas hasta una recuperación estable.",
          pressure:"Finance D1 está bajo presión. Las nuevas sesiones pueden estar pausadas; las sesiones existentes siguen según los permisos indicados.",
          critical:"Finance D1 está en estado crítico. Obsidian bloquea las operaciones no permitidas por el estado de capacidad."
        }
      : {
          normal:"Finance D1 is within its observed operating budget.",
          attention:"Finance D1 load is elevated; admission limits remain active.",
          recovering:"Finance D1 is recovering. New sessions remain paused until recovery is stable.",
          pressure:"Finance D1 is under pressure. New sessions may be paused; existing sessions follow the permissions shown below.",
          critical:"Finance D1 is critical. Obsidian blocks operations not permitted by the capacity state."
        };

  const accessLabel = value => value === true
    ? (pt ? "permitido" : es ? "permitido" : "allowed")
    : value === false
      ? (pt ? "pausado" : es ? "pausado" : "paused")
      : (pt ? "não verificado" : es ? "sin verificar" : "unverified");
  const access = pt
    ? "Novas sessões: "+accessLabel(capacity.newSessionsAllowed)+" · Leituras: "+accessLabel(capacity.readsAllowed)+" · Gravações: "+accessLabel(capacity.writesAllowed)
    : es
      ? "Nuevas sesiones: "+accessLabel(capacity.newSessionsAllowed)+" · Lecturas: "+accessLabel(capacity.readsAllowed)+" · Escrituras: "+accessLabel(capacity.writesAllowed)
      : "New sessions: "+accessLabel(capacity.newSessionsAllowed)+" · Reads: "+accessLabel(capacity.readsAllowed)+" · Writes: "+accessLabel(capacity.writesAllowed);
  const score = safeScore(capacity.loadScore);
  const scoreLabel = score === null ? "" : (pt ? "Carga " : es ? "Carga " : "Load ")+score+"/100. ";
  return {state,text:labels[state]+" · "+scoreLabel+descriptions[state]+" "+access+"."};
}
