import { coreRequest as api } from "../assets/js/shared/core-api.js?v=southstabr-core-api-v21";
import { initialiseLanguage, resolveInitialLanguage } from "../assets/js/shared/language-runtime.js?v=southstabr-first-paint-r2";
import { readSharedPreferences, writeSharedPreferences } from "../assets/js/shared/preferences-cookie.js?v=southstabr-cookie-preferences-v3";
import { executeObsidianScript, parseObsidianScript, LANGUAGE_COMMANDS } from "./obsidian-language.mjs?v=obsidian-script-r5";
import { SCRIPT_EXAMPLES, LANGUAGE_REFERENCE } from "./obsidian-reference.mjs?v=obsidian-reference-r4";

const ADMIN_CATALOGS = {
  "pt-BR": "../assets/js/shared/language-catalog.pt-BR.js?v=southstabr-home-copy-r4",
  "es-AR": "../assets/js/shared/language-catalog.es-AR.js?v=southstabr-home-copy-r4",
  "en-CA": "../assets/js/shared/language-catalog.en-CA.js?v=southstabr-home-copy-r4"
};
const storedPreferences = readSharedPreferences();
if (!storedPreferences?.theme) writeSharedPreferences({theme:"dark"});
let locale = resolveInitialLanguage(storedPreferences?.language);
const initialModule = await import(ADMIN_CATALOGS[locale]);
const initialCatalog = initialModule.LANGUAGE_CATALOG[locale];

const COPY = {
  "pt-BR": {
    "Visão geral":"Visão geral","Monitoramento":"Monitoramento","Configurações":"Configurações",
    "Indicadores gerais da plataforma, apresentados a partir das leituras autorizadas pelo Obsidian.":"Indicadores gerais da plataforma, apresentados a partir das leituras autorizadas pelo Obsidian.",
    "Saúde da infraestrutura, atividade dos clientes e tendências agregadas.":"Estado geral dos serviços e providências administrativas necessárias.","Estado resumido":"Estado resumido","Dados administrativos mínimos":"Dados administrativos mínimos","A área administrativa recebe apenas o estado operacional e as providências necessárias.":"A área administrativa recebe apenas o estado operacional e as providências necessárias.","O Obsidian mantém avaliações e medições internas restritas. Esta área mostra apenas o estado operacional e as providências necessárias.":"O Obsidian mantém avaliações e medições internas restritas. Esta área mostra apenas o estado operacional e as providências necessárias.","Estado não confirmado":"Estado não confirmado","Intervenção administrativa necessária":"Intervenção administrativa necessária","O estado exige atenção, mas os detalhes técnicos permanecem restritos.":"O estado exige atenção, mas os detalhes técnicos permanecem restritos.","A leitura não confirmou um estado operacional.":"A leitura não confirmou um estado operacional.","Não há providências administrativas pendentes.":"Não há providências administrativas pendentes.","Plataforma":"Plataforma","Finance":"Finance","Obsidian":"Obsidian","Última leitura":"Última leitura",
    "Ferramentas administrativas, solicitações e histórico de decisões.":"Ferramentas administrativas, solicitações e histórico de decisões.",
    "Aguardando leitura":"Aguardando leitura","Normal":"Normal","Atenção":"Atenção","Sob pressão":"Sob pressão",
    "Indisponível":"Indisponível","Leitura autorizada":"Leitura autorizada","Leitura parcial":"Leitura parcial",
    "Leitura bloqueada":"Leitura bloqueada","Parcial":"Parcial","Os totais parciais incluem somente os dados liberados pelo Obsidian.":"Os totais parciais incluem somente os dados liberados pelo Obsidian.","Sem amostra":"Sem amostra","Atualizado":"Atualizado",
    "Contas cadastradas":"Contas cadastradas","Usuários online":"Usuários online","Sessões simultâneas":"Sessões simultâneas",
    "Operações em andamento":"Operações em andamento","Operações na fila":"Operações na fila",
    "Pico de operações de dados":"Pico de operações de dados","Contas ativas":"Contas ativas","Perfis ativos":"Perfis ativos","Multas registradas":"Multas registradas","Multas em aberto":"Multas em aberto","Contestações nos últimos 30 dias":"Contestações nos últimos 30 dias","Novos perfis":"Novos perfis","Contestações por dia":"Contestações por dia","Multas por dia":"Multas por dia","Cadastros recebidos por dia":"Cadastros recebidos por dia","Ocorrência":"Ocorrência","Tipo":"Tipo","Detectada em":"Detectada em","Atenção operacional":"Atenção operacional","Sistema normalizado":"Sistema normalizado","A interface não abre conexões com bancos. O Obsidian controla cada leitura e operação.":"A interface não abre conexões com bancos. O Obsidian controla cada leitura e operação.","Alto consumo":"Alto consumo","Crítico":"Crítico","Temporariamente limitado":"Temporariamente limitado","Obsidian temporariamente limitado. Nenhum dado foi liberado; a validação será retomada quando a capacidade estiver disponível.":"Obsidian temporariamente limitado. Nenhum dado foi liberado; a validação será retomada quando a capacidade estiver disponível.","Contestações aprovadas":"Contestações aprovadas","Contestações rejeitadas":"Contestações rejeitadas","Decisões aprovadas por dia":"Decisões aprovadas por dia","Decisões rejeitadas por dia":"Decisões rejeitadas por dia","Novos perfis de cliente registrados.":"Novos perfis de cliente registrados.","Solicitações de contestação recebidas.":"Solicitações de contestação recebidas.","Multas registradas no período.":"Multas registradas no período.","Decisões de contestações aprovadas.":"Decisões de contestações aprovadas.","Decisões de contestações rejeitadas.":"Decisões de contestações rejeitadas.",
    "Assinaturas ativas":"Assinaturas ativas","Contestações pendentes":"Contestações pendentes",
    "Ocorrências registradas":"Ocorrências registradas","Cobranças em aberto":"Cobranças em aberto",
    "Presença online":"Presença online","Concorrência de sessões":"Concorrência de sessões",
    "Operações admitidas":"Operações admitidas","Pressão da fila":"Pressão da fila",
    "Últimas 24 horas":"Últimas 24 horas","7 dias":"7 dias","30 dias":"30 dias",
    "Sem histórico suficiente":"Sem histórico suficiente","A primeira amostra ainda não foi registrada.":"A primeira amostra ainda não foi registrada.",
    "O histórico será formado somente com leituras reais do Obsidian.":"O histórico será formado somente com leituras reais do Obsidian.",
    "Dados agregados. Nenhum identificador individual é necessário nesta visualização.":"Dados agregados. Nenhum identificador individual é necessário nesta visualização.",
    "Infraestrutura":"Infraestrutura","Bancos de dados":"Bancos de dados","Estado geral":"Estado geral",
    "Conexão confirmada":"Conexão confirmada","Conexão indisponível":"Conexão indisponível",
    "Estado não informado":"Estado não informado","DIRECTORY":"DIRECTORY","ACCOUNTS A":"ACCOUNTS A",
    "ACCOUNTS B":"ACCOUNTS B","ACCOUNTS C":"ACCOUNTS C","Telemetria":"Telemetria",
    "Clientes e perfis":"Clientes e perfis","Perfis de clientes":"Perfis de clientes",
    "Leituras de clientes":"Leituras de clientes","Contestações":"Contestações","Multas e cobranças":"Multas e cobranças",
    "Indicadores agregados":"Indicadores agregados","Alertas atuais":"Alertas atuais",
    "Nenhum alerta ativo nesta leitura.":"Nenhum alerta ativo nesta leitura.",
    "Não há dados suficientes para confirmar o estado dos alertas.":"Não há dados suficientes para confirmar o estado dos alertas.",
    "Pressão operacional":"Pressão operacional","A infraestrutura requer atenção.":"A infraestrutura requer atenção.",
    "Falha de conexão":"Falha de conexão","A leitura de um componente não foi confirmada.":"A leitura de um componente não foi confirmada.",
    "Notificações":"Notificações","Fechar":"Fechar","Aguardando uma leitura autorizada.":"Aguardando uma leitura autorizada.",
    "Ferramentas":"Ferramentas","Fila de contestações":"Fila de contestações",
    "Revisar solicitações de contestação, sem executar decisões finais nesta interface.":"Revisar solicitações de contestação, sem executar decisões finais nesta interface.",
    "Histórico administrativo":"Histórico administrativo","Eventos e decisões em ordem cronológica.":"Eventos e decisões em ordem cronológica.",
    "Planos e catálogo":"Planos e catálogo","Consulta de planos, disponibilidade e condições publicadas.":"Consulta de planos, disponibilidade e condições publicadas.",
    "Áreas e capacidade":"Áreas e capacidade","Estado operacional das áreas e políticas de capacidade.":"Estado operacional das áreas e políticas de capacidade.",
    "Voltar às ferramentas":"Voltar às ferramentas","Nenhuma solicitação pendente.":"Nenhuma solicitação pendente.",
    "Selecionar para o carrinho":"Selecionar para o carrinho","Revisar carrinho":"Revisar carrinho",
    "item(ns) selecionado(s)":"item(ns) selecionado(s)","Limpar seleção":"Limpar seleção",
    "Revisão do carrinho":"Revisão do carrinho","Solicitações selecionadas":"Solicitações selecionadas",
    "Enviar para reavaliação":"Enviar para reavaliação",
    "Envio protegido ainda não disponível":"Envio protegido ainda não disponível",
    "O endpoint atual permite uma decisão final direta. Ele não será utilizado: o fluxo solicitado exige que o Obsidian receba a proposta, faça uma reavaliação independente e registre sua própria decisão.":"O endpoint atual permite uma decisão final direta. Ele não será utilizado: o fluxo solicitado exige que o Obsidian receba a proposta, faça uma reavaliação independente e registre sua própria decisão.",
    "Nenhum dado pessoal é necessário para esta etapa de preparação.":"Nenhum dado pessoal é necessário para esta etapa de preparação.",
    "Solicitação":"Solicitação","Conta":"Conta","Enviada em":"Enviada em","Motivo":"Motivo",
    "Reavaliação pendente":"Reavaliação pendente","Resultado":"Resultado","Operação":"Operação",
    "Data":"Data","Detalhes":"Detalhes","Estado":"Estado","Preço":"Preço","Periodicidade":"Periodicidade",
    "Ativo":"Ativo","Inativo":"Inativo","Sim":"Sim","Não":"Não","Sem registros disponíveis.":"Sem registros disponíveis.",
    "Não foi possível carregar esta ferramenta.":"Não foi possível carregar esta ferramenta.",
    "A leitura foi negada ou não pôde ser validada pelo Obsidian. Nenhum dado foi exibido.":"A leitura foi negada ou não pôde ser validada pelo Obsidian. Nenhum dado foi exibido.",
    "A resposta contém apenas parte dos campos esperados. Os campos ausentes permanecerão sem preenchimento.":"A resposta contém apenas parte dos campos esperados. Os campos ausentes permanecerão sem preenchimento.",
    "A leitura não está disponível no momento.":"A leitura não está disponível no momento.",
    "A interface não estima, completa ou inventa valores ausentes.":"A interface não estima, completa ou inventa valores ausentes.",
    "Última leitura":"Última leitura","Sem dados de tendência para este período.":"Sem dados de tendência para este período.",
    "Amostra":"Amostra","Administrador":"Administrador","Sair":"Sair","Carregando leitura autorizada…":"Carregando leitura autorizada…",
    "A sessão administrativa não pôde ser confirmada.":"A sessão administrativa não pôde ser confirmada.",
    "O painel permanece bloqueado até a autenticação ser confirmada.":"O painel permanece bloqueado até a autenticação ser confirmada.",
    "Não foi possível atualizar os indicadores.":"Não foi possível atualizar os indicadores.",
    "Dados retidos pelo Obsidian":"Dados retidos pelo Obsidian","Campos não disponibilizados":"Campos não disponibilizados",
    "Status":"Status","Sem descrição adicional.":"Sem descrição adicional.","Conexões observadas":"Conexões observadas",
    "Amostra do Obsidian":"Amostra do Obsidian","Apenas dados agregados":"Apenas dados agregados",
    "Contas":"Contas","Assinaturas":"Assinaturas","Ocorrências":"Ocorrências","Cobranças":"Cobranças"
  },
  "es-AR": {
    "Visão geral":"Vista general","Monitoramento":"Monitoreo","Configurações":"Configuración",
    "Indicadores gerais da plataforma, apresentados a partir das leituras autorizadas pelo Obsidian.":"Indicadores generales de la plataforma, a partir de las lecturas autorizadas por Obsidian.",
    "Saúde da infraestrutura, atividade dos clientes e tendências agregadas.":"Estado general de los servicios y las acciones administrativas necesarias.","Estado resumido":"Estado resumido","Dados administrativos mínimos":"Datos administrativos mínimos","A área administrativa recebe apenas o estado operacional e as providências necessárias.":"El área administrativa recibe solo el estado operativo y las acciones necesarias.","O Obsidian mantém avaliações e medições internas restritas. Esta área mostra apenas o estado operacional e as providências necessárias.":"Obsidian mantiene restringidas sus evaluaciones y mediciones internas. Esta área muestra solo el estado operativo y las acciones necesarias.","Estado não confirmado":"Estado no confirmado","Intervenção administrativa necessária":"Se requiere intervención administrativa","O estado exige atenção, mas os detalhes técnicos permanecem restritos.":"El estado requiere atención, pero los detalles técnicos permanecen restringidos.","A leitura não confirmou um estado operacional.":"La lectura no confirmó un estado operativo.","Não há providências administrativas pendentes.":"No hay acciones administrativas pendientes.","Plataforma":"Plataforma","Finance":"Finanzas","Obsidian":"Obsidian","Última leitura":"Última lectura",
    "Ferramentas administrativas, solicitações e histórico de decisões.":"Herramientas administrativas, solicitudes e historial de decisiones.",
    "Aguardando leitura":"Esperando lectura","Normal":"Normal","Atenção":"Atención","Sob pressão":"Bajo presión",
    "Indisponível":"No disponible","Leitura autorizada":"Lectura autorizada","Leitura parcial":"Lectura parcial",
    "Leitura bloqueada":"Lectura bloqueada","Parcial":"Parcial","Os totais parciais incluem somente os dados liberados pelo Obsidian.":"Los totales parciales incluyen únicamente los datos liberados por Obsidian.","Sem amostra":"Sin muestra","Atualizado":"Actualizado",
    "Contas cadastradas":"Cuentas registradas","Usuários online":"Usuarios en línea","Sessões simultâneas":"Sesiones simultáneas",
    "Operações em andamento":"Operaciones en curso","Operações na fila":"Operaciones en cola",
    "Pico de operações de dados":"Pico de operaciones de datos","Contas ativas":"Cuentas activas","Perfis ativos":"Perfiles activos","Multas registradas":"Multas registradas","Multas em aberto":"Multas pendientes","Contestações nos últimos 30 dias":"Reclamos de los últimos 30 días","Novos perfis":"Nuevos perfiles","Contestações por dia":"Reclamos por día","Multas por dia":"Multas por día","Cadastros recebidos por dia":"Registros recibidos por día","Ocorrência":"Incidente","Tipo":"Tipo","Detectada em":"Detectado el","Atenção operacional":"Atención operativa","Sistema normalizado":"Sistema normalizado","A interface não abre conexões com bancos. O Obsidian controla cada leitura e operação.":"La interfaz no abre conexiones con bases de datos. Obsidian controla cada lectura y operación.","Alto consumo":"Consumo alto","Crítico":"Crítico","Temporariamente limitado":"Temporalmente limitado","Obsidian temporariamente limitado. Nenhum dado foi liberado; a validação será retomada quando a capacidade estiver disponível.":"Obsidian está temporalmente limitado. No se liberaron datos; la validación se reanudará cuando haya capacidad disponible.","Contestações aprovadas":"Reclamos aprobados","Contestações rejeitadas":"Reclamos rechazados","Decisões aprovadas por dia":"Decisiones aprobadas por día","Decisões rejeitadas por dia":"Decisiones rechazadas por día","Novos perfis de cliente registrados.":"Nuevos perfiles de clientes registrados.","Solicitações de contestação recebidas.":"Reclamos recibidos.","Multas registradas no período.":"Multas registradas en el período.","Decisões de contestações aprovadas.":"Decisiones de reclamos aprobadas.","Decisões de contestações rejeitadas.":"Decisiones de reclamos rechazadas.",
    "Assinaturas ativas":"Suscripciones activas","Contestações pendentes":"Reclamos pendientes",
    "Ocorrências registradas":"Incidentes registrados","Cobranças em aberto":"Cargos pendientes",
    "Presença online":"Presencia en línea","Concorrência de sessões":"Concurrencia de sesiones",
    "Operações admitidas":"Operaciones admitidas","Pressão da fila":"Presión de la cola",
    "Últimas 24 horas":"Últimas 24 horas","7 dias":"7 días","30 dias":"30 días",
    "Sem histórico suficiente":"Historial insuficiente","A primeira amostra ainda não foi registrada.":"Todavía no se registró la primera muestra.",
    "O histórico será formado somente com leituras reais do Obsidian.":"El historial se formará únicamente con lecturas reales de Obsidian.",
    "Dados agregados. Nenhum identificador individual é necessário nesta visualização.":"Datos agregados. Esta vista no necesita identificadores individuales.",
    "Infraestrutura":"Infraestructura","Bancos de dados":"Bases de datos","Estado geral":"Estado general",
    "Conexão confirmada":"Conexión confirmada","Conexão indisponível":"Conexión no disponible",
    "Estado não informado":"Estado no informado","DIRECTORY":"DIRECTORY","ACCOUNTS A":"ACCOUNTS A",
    "ACCOUNTS B":"ACCOUNTS B","ACCOUNTS C":"ACCOUNTS C","Telemetria":"Telemetría",
    "Clientes e perfis":"Clientes y perfiles","Perfis de clientes":"Perfiles de clientes",
    "Leituras de clientes":"Lecturas de clientes","Contestações":"Reclamos","Multas e cobranças":"Multas y cargos",
    "Indicadores agregados":"Indicadores agregados","Alertas atuais":"Alertas actuales",
    "Nenhum alerta ativo nesta leitura.":"No hay alertas activos en esta lectura.",
    "Não há dados suficientes para confirmar o estado dos alertas.":"No hay datos suficientes para confirmar el estado de las alertas.",
    "Pressão operacional":"Presión operativa","A infraestrutura requer atenção.":"La infraestructura requiere atención.",
    "Falha de conexão":"Fallo de conexión","A leitura de um componente não foi confirmada.":"No se pudo confirmar la lectura de un componente.",
    "Notificações":"Notificaciones","Fechar":"Cerrar","Aguardando uma leitura autorizada.":"Esperando una lectura autorizada.",
    "Ferramentas":"Herramientas","Fila de contestações":"Cola de reclamos",
    "Revisar solicitações de contestação, sem executar decisões finais nesta interface.":"Revisar solicitudes de reclamo sin ejecutar decisiones finales desde esta interfaz.",
    "Histórico administrativo":"Historial administrativo","Eventos e decisões em ordem cronológica.":"Eventos y decisiones en orden cronológico.",
    "Planos e catálogo":"Planes y catálogo","Consulta de planos, disponibilidade e condições publicadas.":"Consulta de planes, disponibilidad y condiciones publicadas.",
    "Áreas e capacidade":"Áreas y capacidad","Estado operacional das áreas e políticas de capacidade.":"Estado operativo de las áreas y políticas de capacidad.",
    "Voltar às ferramentas":"Volver a herramientas","Nenhuma solicitação pendente.":"No hay solicitudes pendientes.",
    "Selecionar para o carrinho":"Seleccionar para el carrito","Revisar carrinho":"Revisar carrito",
    "item(ns) selecionado(s)":"elemento(s) seleccionado(s)","Limpar seleção":"Limpiar selección",
    "Revisão do carrinho":"Revisión del carrito","Solicitações selecionadas":"Solicitudes seleccionadas",
    "Enviar para reavaliação":"Enviar para reevaluación",
    "Envio protegido ainda não disponível":"Envío protegido aún no disponible",
    "O endpoint atual permite uma decisão final direta. Ele não será utilizado: o fluxo solicitado exige que o Obsidian receba a proposta, faça uma reavaliação independente e registre sua própria decisão.":"La ruta actual permite una decisión final directa. No se utilizará: el flujo solicitado requiere que Obsidian reciba la propuesta, realice una reevaluación independiente y registre su propia decisión.",
    "Nenhum dado pessoal é necessário para esta etapa de preparação.":"No se necesitan datos personales para esta etapa de preparación.",
    "Solicitação":"Solicitud","Conta":"Cuenta","Enviada em":"Enviada el","Motivo":"Motivo",
    "Reavaliação pendente":"Reevaluación pendiente","Resultado":"Resultado","Operação":"Operación",
    "Data":"Fecha","Detalhes":"Detalles","Estado":"Estado","Preço":"Precio","Periodicidade":"Periodicidad",
    "Ativo":"Activo","Inativo":"Inactivo","Sim":"Sí","Não":"No","Sem registros disponíveis.":"No hay registros disponibles.",
    "Não foi possível carregar esta ferramenta.":"No se pudo cargar esta herramienta.",
    "A leitura foi negada ou não pôde ser validada pelo Obsidian. Nenhum dado foi exibido.":"Obsidian denegó la lectura o no pudo validarla. No se mostró ningún dato.",
    "A resposta contém apenas parte dos campos esperados. Os campos ausentes permanecerão sem preenchimento.":"La respuesta contiene solo algunos campos esperados. Los campos ausentes permanecerán vacíos.",
    "A leitura não está disponível no momento.":"La lectura no está disponible en este momento.",
    "A interface não estima, completa ou inventa valores ausentes.":"La interfaz no estima, completa ni inventa valores ausentes.",
    "Última leitura":"Última lectura","Sem dados de tendência para este período.":"No hay datos de tendencia para este período.",
    "Amostra":"Muestra","Administrador":"Administrador","Sair":"Salir","Carregando leitura autorizada…":"Cargando lectura autorizada…",
    "A sessão administrativa não pôde ser confirmada.":"No se pudo confirmar la sesión administrativa.",
    "O painel permanece bloqueado até a autenticação ser confirmada.":"El panel permanece bloqueado hasta confirmar la autenticación.",
    "Não foi possível atualizar os indicadores.":"No se pudieron actualizar los indicadores.",
    "Dados retidos pelo Obsidian":"Datos retenidos por Obsidian","Campos não disponibilizados":"Campos no disponibles",
    "Status":"Estado","Sem descrição adicional.":"Sin descripción adicional.","Conexões observadas":"Conexiones observadas",
    "Amostra do Obsidian":"Muestra de Obsidian","Apenas dados agregados":"Solo datos agregados",
    "Contas":"Cuentas","Assinaturas":"Suscripciones","Ocorrências":"Incidentes","Cobranças":"Cargos"
  },
  "en-CA": {
    "Visão geral":"Overview","Monitoramento":"Monitoring","Configurações":"Settings",
    "Indicadores gerais da plataforma, apresentados a partir das leituras autorizadas pelo Obsidian.":"Platform-wide indicators based on readings authorised by Obsidian.",
    "Saúde da infraestrutura, atividade dos clientes e tendências agregadas.":"Overall service status and the administrative action required.","Estado resumido":"Status summary","Dados administrativos mínimos":"Minimum administrative data","A área administrativa recebe apenas o estado operacional e as providências necessárias.":"The administrative area receives only operational status and required action.","O Obsidian mantém avaliações e medições internas restritas. Esta área mostra apenas o estado operacional e as providências necessárias.":"Obsidian keeps its internal assessments and measurements restricted. This area shows only operational status and required action.","Estado não confirmado":"Unconfirmed status","Intervenção administrativa necessária":"Administrative action required","O estado exige atenção, mas os detalhes técnicos permanecem restritos.":"The status requires attention, but technical details remain restricted.","A leitura não confirmou um estado operacional.":"The reading did not confirm an operational state.","Não há providências administrativas pendentes.":"No administrative action is pending.","Plataforma":"Platform","Finance":"Finance","Obsidian":"Obsidian","Última leitura":"Last reading",
    "Ferramentas administrativas, solicitações e histórico de decisões.":"Administrative tools, requests and decision history.",
    "Aguardando leitura":"Waiting for reading","Normal":"Normal","Atenção":"Attention","Sob pressão":"Under pressure",
    "Indisponível":"Unavailable","Leitura autorizada":"Authorised reading","Leitura parcial":"Partial reading",
    "Leitura bloqueada":"Reading blocked","Parcial":"Partial","Os totais parciais incluem somente os dados liberados pelo Obsidian.":"Partial totals include only the data released by Obsidian.","Sem amostra":"No sample","Atualizado":"Updated",
    "Contas cadastradas":"Registered accounts","Usuários online":"Users online","Sessões simultâneas":"Concurrent sessions",
    "Operações em andamento":"Operations in progress","Operações na fila":"Queued operations",
    "Pico de operações de dados":"Peak data operations","Contas ativas":"Active accounts","Perfis ativos":"Active profiles","Multas registradas":"Recorded fines","Multas em aberto":"Open fines","Contestações nos últimos 30 dias":"Disputes in the last 30 days","Novos perfis":"New profiles","Contestações por dia":"Disputes by day","Multas por dia":"Fines by day","Cadastros recebidos por dia":"Registrations received per day","Ocorrência":"Incident","Tipo":"Type","Detectada em":"Detected","Atenção operacional":"Operational attention","Sistema normalizado":"System normalised","A interface não abre conexões com bancos. O Obsidian controla cada leitura e operação.":"The interface never connects to databases. Obsidian controls every read and operation.","Alto consumo":"High consumption","Crítico":"Critical","Temporariamente limitado":"Temporarily limited","Obsidian temporariamente limitado. Nenhum dado foi liberado; a validação será retomada quando a capacidade estiver disponível.":"Obsidian is temporarily capacity-limited. No data was released; validation will resume when capacity is available.","Contestações aprovadas":"Approved disputes","Contestações rejeitadas":"Rejected disputes","Decisões aprovadas por dia":"Approvals per day","Decisões rejeitadas por dia":"Rejections per day","Novos perfis de cliente registrados.":"New customer profiles registered.","Solicitações de contestação recebidas.":"Dispute requests received.","Multas registradas no período.":"Fines recorded during the period.","Decisões de contestações aprovadas.":"Approved dispute decisions.","Decisões de contestações rejeitadas.":"Rejected dispute decisions.",
    "Assinaturas ativas":"Active subscriptions","Contestações pendentes":"Pending disputes",
    "Ocorrências registradas":"Recorded incidents","Cobranças em aberto":"Open charges",
    "Presença online":"Online presence","Concorrência de sessões":"Session concurrency",
    "Operações admitidas":"Admitted operations","Pressão da fila":"Queue pressure",
    "Últimas 24 horas":"Last 24 hours","7 dias":"7 days","30 dias":"30 days",
    "Sem histórico suficiente":"Insufficient history","A primeira amostra ainda não foi registrada.":"The first sample has not been recorded yet.",
    "O histórico será formado somente com leituras reais do Obsidian.":"History will be built only from real Obsidian readings.",
    "Dados agregados. Nenhum identificador individual é necessário nesta visualização.":"Aggregated data. Individual identifiers are not needed in this view.",
    "Infraestrutura":"Infrastructure","Bancos de dados":"Databases","Estado geral":"Overall state",
    "Conexão confirmada":"Connection confirmed","Conexão indisponível":"Connection unavailable",
    "Estado não informado":"State not reported","DIRECTORY":"DIRECTORY","ACCOUNTS A":"ACCOUNTS A",
    "ACCOUNTS B":"ACCOUNTS B","ACCOUNTS C":"ACCOUNTS C","Telemetria":"Telemetry",
    "Clientes e perfis":"Customers and profiles","Perfis de clientes":"Customer profiles",
    "Leituras de clientes":"Customer readings","Contestações":"Disputes","Multas e cobranças":"Fines and charges",
    "Indicadores agregados":"Aggregated indicators","Alertas atuais":"Current alerts",
    "Nenhum alerta ativo nesta leitura.":"No active alerts in this reading.",
    "Não há dados suficientes para confirmar o estado dos alertas.":"There is not enough data to confirm alert status.",
    "Pressão operacional":"Operational pressure","A infraestrutura requer atenção.":"Infrastructure requires attention.",
    "Falha de conexão":"Connection failure","A leitura de um componente não foi confirmada.":"A component reading could not be confirmed.",
    "Notificações":"Notifications","Fechar":"Close","Aguardando uma leitura autorizada.":"Waiting for an authorised reading.",
    "Ferramentas":"Tools","Fila de contestações":"Dispute queue",
    "Revisar solicitações de contestação, sem executar decisões finais nesta interface.":"Review dispute requests without making final decisions in this interface.",
    "Histórico administrativo":"Administrative history","Eventos e decisões em ordem cronológica.":"Events and decisions in chronological order.",
    "Planos e catálogo":"Plans and catalogue","Consulta de planos, disponibilidade e condições publicadas.":"Review plans, availability and published terms.",
    "Áreas e capacidade":"Areas and capacity","Estado operacional das áreas e políticas de capacidade.":"Operational state of areas and capacity policies.",
    "Voltar às ferramentas":"Back to tools","Nenhuma solicitação pendente.":"No pending requests.",
    "Selecionar para o carrinho":"Select for cart","Revisar carrinho":"Review cart",
    "item(ns) selecionado(s)":"item(s) selected","Limpar seleção":"Clear selection",
    "Revisão do carrinho":"Cart review","Solicitações selecionadas":"Selected requests",
    "Enviar para reavaliação":"Send for reassessment",
    "Envio protegido ainda não disponível":"Protected submission not yet available",
    "O endpoint atual permite uma decisão final direta. Ele não será utilizado: o fluxo solicitado exige que o Obsidian receba a proposta, faça uma reavaliação independente e registre sua própria decisão.":"The current endpoint allows a direct final decision. It will not be used: the requested flow requires Obsidian to receive the proposal, independently reassess it and record its own decision.",
    "Nenhum dado pessoal é necessário para esta etapa de preparação.":"No personal data is required for this preparation step.",
    "Solicitação":"Request","Conta":"Account","Enviada em":"Submitted","Motivo":"Reason",
    "Reavaliação pendente":"Reassessment pending","Resultado":"Result","Operação":"Operation",
    "Data":"Date","Detalhes":"Details","Estado":"State","Preço":"Price","Periodicidade":"Billing interval",
    "Ativo":"Active","Inativo":"Inactive","Sim":"Yes","Não":"No","Sem registros disponíveis.":"No records available.",
    "Não foi possível carregar esta ferramenta.":"This tool could not be loaded.",
    "A leitura foi negada ou não pôde ser validada pelo Obsidian. Nenhum dado foi exibido.":"Obsidian denied the reading or could not validate it. No data was displayed.",
    "A resposta contém apenas parte dos campos esperados. Os campos ausentes permanecerão sem preenchimento.":"The response contains only some expected fields. Missing fields will remain blank.",
    "A leitura não está disponível no momento.":"The reading is currently unavailable.",
    "A interface não estima, completa ou inventa valores ausentes.":"The interface does not estimate, fill in or invent missing values.",
    "Última leitura":"Last reading","Sem dados de tendência para este período.":"No trend data for this period.",
    "Amostra":"Sample","Administrador":"Administrator","Sair":"Log out","Carregando leitura autorizada…":"Loading authorised reading…",
    "A sessão administrativa não pôde ser confirmada.":"The administrator session could not be confirmed.",
    "O painel permanece bloqueado até a autenticação ser confirmada.":"The dashboard remains locked until authentication is confirmed.",
    "Não foi possível atualizar os indicadores.":"The indicators could not be refreshed.",
    "Dados retidos pelo Obsidian":"Data withheld by Obsidian","Campos não disponibilizados":"Fields not provided",
    "Status":"Status","Sem descrição adicional.":"No additional description.","Conexões observadas":"Observed connections",
    "Amostra do Obsidian":"Obsidian sample","Apenas dados agregados":"Aggregated data only",
    "Contas":"Accounts","Assinaturas":"Subscriptions","Ocorrências":"Incidents","Cobranças":"Charges"
  }
};

const t = key => COPY[locale]?.[key] || COPY["pt-BR"][key] || key;
const mergedCatalog = catalog => ({ ...(catalog?.hub || {}), ...(COPY[locale] || {}) });
initialiseLanguage({ hub: { [locale]: mergedCatalog(initialCatalog) } }, "hub");
const loadedCatalogs = new Map([[locale, initialCatalog]]);
window.SouthstarLanguage?.setCatalogLoader?.(async nextLocale => {
  if (loadedCatalogs.has(nextLocale)) return;
  const module = await import(ADMIN_CATALOGS[nextLocale]);
  const catalog = module.LANGUAGE_CATALOG[nextLocale];
  if (!catalog) throw new Error("Language catalogue unavailable.");
  loadedCatalogs.set(nextLocale, catalog);
  window.SouthstarLanguage.registerCatalog(
    "hub",
    Object.fromEntries([...loadedCatalogs].map(([key, value]) => [key, { ...(value?.hub || {}), ...(COPY[key] || {}) }]))
  );
});

const dashboardLayout = document.querySelector("#dashboard-layout");
const consolePreviewPane = document.querySelector("#console-preview-pane");
const ideTabFileLabel = document.querySelector("#ide-tab-file-label");
const dashboardContent = document.querySelector("#dashboard-content");
const dashboardTitle = document.querySelector("#dashboard-title");
const dashboardSubtitle = document.querySelector("#dashboard-subtitle");
const contextLabel = document.querySelector("#context-label");
const dashboardMessage = document.querySelector("#dashboard-message");
const accessError = document.querySelector("#access-error");
const sidebar = document.querySelector("#admin-sidebar");
const sidebarBackdrop = document.querySelector("#sidebar-backdrop");
const menuToggle = document.querySelector("#menu-toggle");
const sidebarClose = document.querySelector("#sidebar-close");
const returnConsole = document.querySelector("#return-console");
const workspacePath = document.querySelector("#workspace-path");
const consoleRun = document.querySelector("#console-run");
const consoleCrumb = document.querySelector("#console-crumb");
const consoleTabName = document.querySelector("#console-tab-name");
const consoleFileKind = document.querySelector("#console-file-kind");
const consoleFileTitle = document.querySelector("#console-file-title");
const consoleFileDescription = document.querySelector("#console-file-description");
const consoleFileStatus = document.querySelector("#console-file-status");
const consoleFileExtension = document.querySelector("#console-file-extension");
const consoleStatusText = document.querySelector("#console-status-text");
const obsidianEditor = document.querySelector("#obsidian-editor");
const scriptEditorHighlight = document.querySelector("#script-editor-highlight");
const scriptEditorGutter = document.querySelector("#script-editor-gutter");
const scriptSuggestions = document.querySelector("#script-suggestions");
const scriptDiagnostic = document.querySelector("#script-diagnostic");
const consoleOutput = document.querySelector("#console-output");
const consoleProblems = document.querySelector("#console-problems");
const consoleHistory = document.querySelector("#console-history");
const consoleClearOutput = document.querySelector("#console-clear-output");
const terminalRunState = document.querySelector("#terminal-run-state");
const terminalDuration = document.querySelector("#terminal-duration");
const problemCount = document.querySelector("#problem-count");
const consoleMobileTabs = document.querySelector(".console-mobile-tabs");
const consoleBody = document.querySelector(".console-body");
const consoleEditorMode = document.querySelector("#console-editor-mode");
const consoleReadonly = document.querySelector("#console-readonly");
const editorLine = document.querySelector("#editor-line");
const editorColumn = document.querySelector("#editor-column");
const editorLanguage = document.querySelector("#editor-language");
let activeConsolePane = "explorer";
let terminalEvents = [];
let scriptHistory = [];
const scriptDrafts = new Map(Object.entries(SCRIPT_EXAMPLES));
let activeTerminalTab = "output";
const accountToggle=document.querySelector("#account-toggle"),accountActions=document.querySelector("#account-actions"),accountDelete=document.querySelector("#account-delete"),accountConfirm=document.querySelector("#account-confirm"),accountCancel=document.querySelector("#account-cancel"),accountConfirmLogout=document.querySelector("#account-confirm-logout");
const sampleTime = document.querySelector("#sample-time");
const systemState = document.querySelector("#system-state");
const systemStateLabel = document.querySelector("#system-state-label");
const alertsToggle = document.querySelector("#alerts-toggle");
const alertsPanel = document.querySelector("#alerts-panel");
const alertsClose = document.querySelector("#alerts-close");
const alertsContent = document.querySelector("#alerts-content");
const alertDot = document.querySelector("#alert-dot");

const VIEW_META = {
  overview: { title: "Visão geral", eyebrow: "VISÃO GERAL", subtitle: "Indicadores gerais da plataforma, apresentados a partir das leituras autorizadas pelo Obsidian." },
  monitoring: { title: "Monitoramento", eyebrow: "MONITORAMENTO", subtitle: "Saúde da infraestrutura, atividade dos clientes e tendências agregadas." },
  settings: { title: "Pastas", eyebrow: "PASTAS", subtitle: "Arquivos e ferramentas de administração organizados por pasta." }
};
let activeView = "overview";
let activeTool = "";
let metricsCache = null;
let metricsCacheAt = 0;
let overviewCache = null;
let overviewCacheAt = 0;
let metricsInFlight = null;
let overviewInFlight = null;
let refreshTimer = null;
let refreshing = false;
let selectedContests = new Map();
let contestCache = null;
let contestCacheAt = 0;
let contestCacheStatus = "";
let contestStatusFilter = "pending";
let activeDirection = 1;
let selectedConsoleFile = "main-script";
const COMMAND_TO_FILE = Object.freeze({
  "admin.system.overview":"overview",
  "admin.system.monitoring":"monitoring",
  "admin.operations.contests.queue":"contests",
  "admin.operations.security.quarantine":"quarantine",
  "admin.operations.history.events":"audit",
  "admin.commerce.plans.catalogue":"plans",
  "admin.infrastructure.areas.capacity":"areas"
});
const CONSOLE_COPY = Object.freeze({
  "pt-BR": {
    executable:"EXECUTÁVEL", static:"SOMENTE LEITURA", directory:"PASTA", protected:"PROTEGIDA",
    directoryDescription:"Diretório estrutural. Os arquivos e as pastas deste ambiente não podem ser excluídos.",
    directoryOpen:"Pasta aberta. Selecione um arquivo para inspecionar.",
    selected:"Arquivo selecionado. RUN executa a leitura administrativa associada.",
    staticInfo:"Arquivo informativo. Este documento não possui uma operação RUN.",
    overview:["Visão geral do sistema","Leitura autorizada do estado resumido do Obsidian."],
    monitoring:["Monitoramento operacional","Consulta agregada de métricas e estado geral, sem abrir conexões diretas com bancos."],
    contests:["Fila de contestações","Carrega solicitações pendentes para revisão. Decisões finais não são executadas por esta interface."],
    quarantine:["Registros em quarentena","Consulta registros de quarentena e permite revisão protegida, conforme confirmação do servidor."],
    audit:["Histórico administrativo","Eventos e decisões em ordem cronológica, conforme os dados liberados pelo endpoint administrativo."],
    plans:["Catálogo comercial","Consulta os planos e condições publicados. Esta tela não altera contratos nem preços."],
    areas:["Mapa de áreas e capacidade","Consulta o estado operacional das áreas e as políticas de capacidade retornadas pelo serviço."],
    "customers-readme":["Diretório de clientes","Arquivo informativo. O explorador não disponibiliza acesso individual a cadastros de clientes."],
    "main-script":["Obsidian Script · principal","Arquivo executável para consultar dados, combiná-los e construir visualizações."],
    "language-reference":["Documentação Obsidian Script","Referência dos 42 comandos, incluindo preferências de tema e idioma."],
    "interface-example":["Exemplo · preferências da interface","Altera o tema dark/light e o idioma global com duas linhas."],
    "system-example":["Exemplo · visão geral","Consulta combinada e painel de situação operacional."],
    "plans-example":["Exemplo · gráfico comercial","Filtra planos publicados e desenha um gráfico com preços retornados pelo catálogo."],
    "areas-example":["Exemplo · estados das áreas","Agrupa estados operacionais e constrói um gráfico de contagem."],
    "interface-example":["Exemplo · preferências da interface","Altera o tema dark/light e o idioma global com duas linhas."],
    commandRecognized:"Comando reconhecido. RUN executará somente a ação documentada.",
    commandPrompt:"Digite um comando conhecido ou use as sugestões.",
    commandIncomplete:"Comando incompleto. Continue digitando ou escolha uma sugestão.",
    commandUnknown:"Comando desconhecido ou argumentos não permitidos. Nenhuma ação foi executada."
  },
  "es-AR": {
    executable:"EJECUTABLE", static:"SOLO LECTURA", directory:"CARPETA", protected:"PROTEGIDA",
    directoryDescription:"Directorio estructural. Los archivos y carpetas de este entorno no se pueden eliminar.",
    directoryOpen:"Carpeta abierta. Seleccioná un archivo para inspeccionarlo.",
    selected:"Archivo seleccionado. RUN ejecuta únicamente la lectura administrativa asociada.",
    staticInfo:"Archivo informativo. Este documento no tiene una operación RUN.",
    overview:["Vista general del sistema","Lectura autorizada del estado resumido de Obsidian."],
    monitoring:["Monitoreo operativo","Consulta agregada de métricas y estado general, sin conexiones directas a bases de datos."],
    contests:["Cola de reclamos","Carga solicitudes pendientes para su revisión. Esta interfaz no ejecuta decisiones finales."],
    quarantine:["Registros en cuarentena","Consulta registros en cuarentena y permite una revisión protegida, sujeta a confirmación del servidor."],
    audit:["Historial administrativo","Eventos y decisiones en orden cronológico, según los datos liberados por el endpoint administrativo."],
    plans:["Catálogo comercial","Consulta los planes y condiciones publicados. Esta pantalla no modifica contratos ni precios."],
    areas:["Mapa de áreas y capacidad","Consulta el estado operativo de las áreas y las políticas de capacidad devueltas por el servicio."],
    "customers-readme":["Directorio de clientes","Archivo informativo. El explorador no habilita el acceso individual a los registros de clientes."],
    "main-script":["Obsidian Script · principal","Archivo ejecutable para consultar datos, combinarlos y crear visualizaciones."],
    "language-reference":["Documentación Obsidian Script","Referencia de los 42 comandos, incluidos los ajustes de tema e idioma."],
    "interface-example":["Ejemplo · preferencias de interfaz","Cambia el tema dark/light y el idioma global con dos líneas."],
    "system-example":["Ejemplo · vista general","Consulta combinada y panel del estado operativo."],
    "plans-example":["Ejemplo · gráfico comercial","Filtra planes publicados y dibuja un gráfico con precios devueltos por el catálogo."],
    "areas-example":["Ejemplo · estados de las áreas","Agrupa estados operativos y crea un gráfico de recuento."],
    "interface-example":["Ejemplo · preferencias de interfaz","Cambia el tema dark/light y el idioma global con dos líneas."],
    commandRecognized:"Comando reconocido. RUN ejecutará únicamente la acción documentada.",
    commandPrompt:"Escribí un comando conocido o usá las sugerencias.",
    commandIncomplete:"Comando incompleto. Seguí escribiendo o elegí una sugerencia.",
    commandUnknown:"Comando desconocido o argumentos no permitidos. No se ejecutó ninguna acción."
  },
  "en-CA": {
    executable:"EXECUTABLE", static:"READ ONLY", directory:"DIRECTORY", protected:"PROTECTED",
    directoryDescription:"Structural directory. Files and folders in this workspace cannot be deleted.",
    directoryOpen:"Directory opened. Select a file to inspect it.",
    selected:"File selected. RUN performs only the associated administrative read.",
    staticInfo:"Informational file. This document has no RUN operation.",
    overview:["System overview","Authorised read of Obsidian's summarised operational state."],
    monitoring:["Operational monitoring","Aggregated metrics and system-state read. No direct database connections are opened."],
    contests:["Dispute queue","Loads pending requests for review. Final decisions are not executed by this interface."],
    quarantine:["Quarantine records","Reads quarantine records and allows protected review, subject to server confirmation."],
    audit:["Administrative history","Chronological events and decisions returned by the administrative endpoint."],
    plans:["Commercial catalogue","Reads published plans and terms. This screen does not alter contracts or prices."],
    areas:["Area and capacity map","Reads operational area states and capacity policies returned by the service."],
    "customers-readme":["Customer directory","Informational file. Individual customer records are not exposed by this explorer."],
    "main-script":["Obsidian Script · main","Executable file for querying data, combining results and creating visualisations."],
    "language-reference":["Obsidian Script documentation","Reference for all 42 commands, including theme and language preferences."],
    "interface-example":["Example · interface preferences","Changes the global dark/light theme and interface language with two lines."],
    "system-example":["Example · system overview","Combined read and operational status panel."],
    "plans-example":["Example · commercial chart","Filters published plans and charts prices returned by the catalogue."],
    "areas-example":["Example · area states","Groups operational states and builds a count chart."],
    "interface-example":["Example · interface preferences","Changes the global dark/light theme and interface language with two lines."],
    commandRecognized:"Command recognised. RUN will perform only the documented action.",
    commandPrompt:"Enter a known command or choose a suggestion.",
    commandIncomplete:"Incomplete command. Keep typing or choose a suggestion.",
    commandUnknown:"Unknown command or unsupported arguments. No action was executed."
  }
});
const consoleCopy = key => CONSOLE_COPY[locale]?.[key] ?? CONSOLE_COPY["pt-BR"][key] ?? key;


const CONSOLE_FILES = Object.freeze({
  overview: {
    name:"overview.view", folder:["system"], kind:"VIEW FILE", title:"Visão geral do sistema",
    description:"Leitura autorizada do estado resumido do Obsidian.",
    extension:".view", runnable:true, view:"overview",
    source:["export view admin.system.overview","source: GET \"/admin/metrics\"","cache: 30s","permission: ADMIN","run: authorized-read"]
  },
  monitoring: {
    name:"monitoring.view", folder:["system"], kind:"VIEW FILE", title:"Monitoramento operacional",
    description:"Consulta agregada de métricas e estado geral, sem abrir conexões diretas com bancos.",
    extension:".view", runnable:true, view:"monitoring",
    source:["export view admin.system.monitoring","source: GET \"/admin/metrics\" + \"/admin/overview\"","strategy: Promise.allSettled","permission: ADMIN","run: authorized-read"]
  },
  contests: {
    name:"queue.view", folder:["operations","contests"], kind:"QUEUE VIEW", title:"Fila de contestações",
    description:"Carrega solicitações pendentes para revisão. Decisões finais não são executadas por esta interface.",
    extension:".view", runnable:true, tool:"contests",
    source:["export view admin.operations.contests.queue","source: GET \"/admin/contests?status=pending\"","cache: 30s","decision: disabled-in-ui","run: authorized-read"]
  },
  quarantine: {
    name:"quarantine.log", folder:["operations","security"], kind:"SECURITY LOG", title:"Registros em quarentena",
    description:"Consulta registros de quarentena e permite revisão protegida, conforme confirmação do servidor.",
    extension:".log", runnable:true, tool:"quarantine",
    source:["export log admin.operations.security.quarantine","source: GET \"/admin/security/quarantine\"","scope: approved-resource-keys","replay: never","run: authorized-read"]
  },
  audit: {
    name:"events.index", folder:["operations","history"], kind:"EVENT INDEX", title:"Histórico administrativo",
    description:"Eventos e decisões em ordem cronológica, conforme os dados liberados pelo endpoint administrativo.",
    extension:".index", runnable:true, tool:"audit",
    source:["export index admin.operations.history.events","source: GET \"/admin/audit\"","ordering: chronological","permission: ADMIN","run: authorized-read"]
  },
  plans: {
    name:"catalogue.view", folder:["commerce","plans"], kind:"CATALOGUE VIEW", title:"Catálogo comercial",
    description:"Consulta os planos e condições publicados. Esta tela não altera contratos nem preços.",
    extension:".view", runnable:true, tool:"plans",
    source:["export view admin.commerce.plans.catalogue","source: GET \"/admin/plans\"","mode: read-only","contract-mutations: disabled","run: authorized-read"]
  },
  areas: {
    name:"capacity.view", folder:["infrastructure","areas"], kind:"CAPACITY VIEW", title:"Mapa de áreas e capacidade",
    description:"Consulta o estado operacional das áreas e as políticas de capacidade retornadas pelo serviço.",
    extension:".view", runnable:true, tool:"areas",
    source:["export view admin.infrastructure.areas.capacity","source: GET \"/admin/areas\"","metrics: source-defined-only","permission: ADMIN","run: authorized-read"]
  },
  "customers-readme": {
    name:"README.md", folder:["clientes"], kind:"MARKDOWN FILE", title:"Diretório de clientes",
    description:"Arquivo informativo. O explorador não disponibiliza acesso individual a cadastros de clientes.",
    extension:".md", runnable:false, editorType:"manifest",
    source:["# clientes/","Acesso individual: não habilitado","Fonte autorizada: indicadores agregados","Privacidade: identificadores individuais não são exibidos","run: unavailable"]
  },
  "main-script": {
    name:"main.obs", folder:["workspace"], kind:"OBSIDIAN SCRIPT", title:"Obsidian Script · principal",
    description:"Arquivo executável para consultar dados, combiná-los e construir visualizações.",
    extension:".obs", runnable:true, editorType:"script", scriptKey:"main-script"
  },
  "language-reference": {
    name:"LANGUAGE.md", folder:["docs"], kind:"LANGUAGE REFERENCE", title:"Documentação Obsidian Script",
    description:"Referência oficial dos 40 comandos, da sintaxe, dos exemplos e dos limites de execução.",
    extension:".md", runnable:false, editorType:"docs"
  },
  "system-example": {
    name:"system-overview.obs", folder:["examples"], kind:"SCRIPT EXAMPLE", title:"Exemplo · visão geral",
    description:"Consulta combinada e painel de situação operacional.",
    extension:".obs", runnable:true, editorType:"script", scriptKey:"system-example"
  },
  "plans-example": {
    name:"plans-price-chart.obs", folder:["examples"], kind:"SCRIPT EXAMPLE", title:"Exemplo · gráfico comercial",
    description:"Filtra planos publicados e desenha um gráfico com preços retornados pelo catálogo.",
    extension:".obs", runnable:true, editorType:"script", scriptKey:"plans-example"
  },
  "areas-example": {
    name:"area-state-chart.obs", folder:["examples"], kind:"SCRIPT EXAMPLE", title:"Exemplo · estados das áreas",
    description:"Agrupa estados operacionais e constrói um gráfico de contagem.",
    extension:".obs", runnable:true, editorType:"script", scriptKey:"areas-example"
  },
  "interface-example": {
    name:"interface-preferences.obs", folder:["examples"], kind:"CONFIG SCRIPT", title:"Exemplo · preferências da interface",
    description:"Duas instruções documentadas alteram o tema e o idioma por meio das preferências compartilhadas.",
    extension:".obs", runnable:true, editorType:"script", scriptKey:"interface-example"
  }
});


function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[char]);
}

function consolePathMarkup(parts) {
  return parts.map((part,index) => (index ? '<span aria-hidden="true">/</span>' : '') +
    (index === parts.length-1 ? '<strong>' + escapeHtml(part) + '</strong>' : '<span>' + escapeHtml(part) + '</span>')
  ).join("");
}
function highlightConsoleLine(line) {
  const pattern = /("(?:[^"\\]|\\.)*"|\/admin\/[A-Za-z0-9_/?=&.-]+|\b(?:export|view|log|index|source|cache|permission|strategy|decision|replay|scope|ordering|mode|metrics|run|directory|delete|prohibited|contract-mutations|privacy|access|individual|authorized-read|read-only|disabled-in-ui|never|unavailable|ADMIN|GET|Promise\.allSettled|30s|true|false)\b|admin(?:\.[A-Za-z0-9_-]+)+|\b\d+\b)/g;
  let html = "";
  let cursor = 0;
  for (const match of line.matchAll(pattern)) {
    const token = match[0];
    html += escapeHtml(line.slice(cursor,match.index));
    let kind = "plain";
    if (token.startsWith('"')) kind = "string";
    else if (token.startsWith("/admin/")) kind = "endpoint";
    else if (token.startsWith("admin.")) kind = "namespace";
    else if (/^\d/.test(token)) kind = "number";
    else if (["export","view","log","index","GET"].includes(token)) kind = "keyword";
    else if (["ADMIN","Promise.allSettled"].includes(token)) kind = "constant";
    else if (["true","false","authorized-read","read-only","disabled-in-ui","never","unavailable"].includes(token)) kind = "value";
    else kind = "property";
    html += '<span class="syntax-' + kind + '">' + escapeHtml(token) + '</span>';
    cursor = match.index + token.length;
  }
  return html + escapeHtml(line.slice(cursor));
}
function expandConsoleFolder(folderPath) {
  const parts = String(folderPath || "").split("/").filter(Boolean);
  for (let index=1; index<=parts.length; index++) {
    const key = parts.slice(0,index).join("/");
    const trigger = [...sidebar.querySelectorAll("[data-folder-toggle]")].find(item => item.dataset.folderToggle === key);
    const panel = [...sidebar.querySelectorAll("[data-folder-content]")].find(item => item.dataset.folderContent === key);
    if (trigger) trigger.setAttribute("aria-expanded","true");
    if (panel) panel.hidden = false;
  }
}
function setConsolePane(pane) {
  const allowed = new Set(["explorer","editor","preview","terminal"]);
  if (!allowed.has(pane)) return;
  activeConsolePane = pane;
  if (consoleBody) consoleBody.dataset.activePane = pane;
  if (consolePreviewPane) consolePreviewPane.hidden = pane !== "preview";
  if (dashboardLayout && pane === "preview") dashboardLayout.hidden = false;
  consoleMobileTabs?.querySelectorAll("[data-console-pane]").forEach(button => {
    const active = button.dataset.consolePane === pane;
    button.classList.toggle("is-active",active);
    button.setAttribute("aria-selected",String(active));
    if (button.id === "menu-toggle") button.setAttribute("aria-expanded",String(pane === "explorer"));
  });
  if (sidebar) sidebar.dataset.activePane = pane;
}
function highlightObsidianSource(source) {
  const pattern = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:const|let|var|await|true|false|null)\b|\b\d+(?:\.\d+)?\b|\b(?:obsidian|data|view|console)\b|[A-Za-z_$][\w$]*|[()[\]{}.,;:=])/g;
  let html = "", cursor = 0;
  for (const match of String(source).matchAll(pattern)) {
    const token = match[0];
    html += escapeHtml(String(source).slice(cursor,match.index));
    let kind = "syntax-name";
    if (token.startsWith("//") || token.startsWith("/*")) kind = "syntax-comment";
    else if (token.startsWith('"') || token.startsWith("'")) kind = "syntax-string";
    else if (["const","let","var","await"].includes(token)) kind = "syntax-keyword";
    else if (["true","false","null"].includes(token)) kind = "syntax-value";
    else if (/^\d/.test(token)) kind = "syntax-number";
    else if (["obsidian","data","view","console"].includes(token)) kind = "syntax-namespace";
    else if (/^[()[\]{}.,;:=]$/.test(token)) kind = "syntax-punctuation";
    html += '<span class="' + kind + '">' + escapeHtml(token) + '</span>';
    cursor = match.index + token.length;
  }
  return html + escapeHtml(String(source).slice(cursor));
}
function updateEditorCursor() {
  if (!obsidianEditor) return;
  const position = obsidianEditor.selectionStart || 0;
  const before = obsidianEditor.value.slice(0,position);
  const line = before.split("\n").length;
  const column = before.length - before.lastIndexOf("\n");
  if (editorLine) editorLine.textContent = String(line);
  if (editorColumn) editorColumn.textContent = String(column);
}
function currentCompletionPrefix() {
  if (!obsidianEditor) return null;
  const before = obsidianEditor.value.slice(0,obsidianEditor.selectionStart || 0);
  const match = before.match(/[A-Za-z_$][A-Za-z0-9_$.]*$/);
  return match ? { value:match[0], start:before.length-match[0].length } : null;
}
function renderScriptSuggestions() {
  if (!scriptSuggestions || !obsidianEditor) return;
  const token = currentCompletionPrefix();
  const commandItems = LANGUAGE_COMMANDS.map(item => ({ name:item.name, description:item.description }));
  const prefixes = [
    {name:"obsidian.system.",description:"Leituras e estado da plataforma"},
    {name:"obsidian.config.",description:"Tema escuro/claro e idioma da interface"},
    {name:"obsidian.infrastructure.",description:"Áreas, recursos e capacidade"},
    {name:"obsidian.operations.",description:"Contestações, segurança e histórico"},
    {name:"obsidian.commerce.",description:"Catálogo e preços publicados"},
    {name:"data.",description:"Transformação local dos resultados"},
    {name:"view.",description:"Painéis, tabelas, métricas e gráficos"},
    {name:"console.",description:"Saída de mensagens no terminal"}
  ];
  const builtins = ["console.log","console.warn","console.error"].map(name=>({name,description:"Mensagem na saída do terminal."}));
  const candidates = [...prefixes,...commandItems,...builtins];
  const matches = token
    ? candidates.filter(item => item.name.startsWith(token.value) && item.name !== token.value).slice(0,12)
    : [];
  scriptSuggestions.replaceChildren();
  scriptSuggestions.hidden = matches.length === 0;
  for (const item of matches) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.completion = item.name;
    button.setAttribute("role","option");
    const name = document.createElement("span");
    name.className = "script-suggestion-name";
    name.textContent = item.name;
    const description = document.createElement("small");
    description.textContent = item.description;
    button.append(name,description);
    scriptSuggestions.append(button);
  }
}
function applyScriptCompletion(name) {
  if (!obsidianEditor) return;
  const token = currentCompletionPrefix();
  if (!token) return;
  const before = obsidianEditor.value.slice(0,token.start);
  const after = obsidianEditor.value.slice(obsidianEditor.selectionStart || 0);
  const suffix = after.startsWith("(") ? "" : "()";
  const insertion = name + suffix;
  obsidianEditor.value = before + insertion + after;
  const cursor = before.length + insertion.length - (suffix ? 1 : 0);
  obsidianEditor.setSelectionRange(cursor,cursor);
  renderScriptEditor();
  obsidianEditor.focus();
}
function validateObsidianSource(source) {
  const ast = parseObsidianScript(source);
  const allowed = new Set([
    ...LANGUAGE_COMMANDS.map(item=>item.name),
    "console.log","console.warn","console.error"
  ]);
  const roots = new Set(["obsidian","data","view","console"]);
  const arity = Object.freeze({
    "obsidian.system.overview":[0,0],
    "obsidian.system.metrics":[0,0],
    "obsidian.system.monitoring":[0,0],
    "obsidian.system.alerts":[0,0],
    "obsidian.system.refresh":[0,0],
    "obsidian.system.status":[0,0],
    "obsidian.system.sample":[0,0],
    "obsidian.config.theme":[1,1],
    "obsidian.config.language":[1,1],
    "obsidian.infrastructure.areas":[0,0],
    "obsidian.infrastructure.capacity":[0,0],
    "obsidian.infrastructure.areaStates":[0,0],
    "obsidian.infrastructure.systems":[0,0],
    "obsidian.infrastructure.summary":[0,0],
    "obsidian.operations.contests":[0,0],
    "obsidian.operations.contestSummary":[0,0],
    "obsidian.operations.quarantine":[0,0],
    "obsidian.operations.quarantineSummary":[0,0],
    "obsidian.operations.audit":[0,0],
    "obsidian.operations.auditSummary":[0,0],
    "obsidian.commerce.plans":[0,0],
    "obsidian.commerce.activePlans":[0,0],
    "obsidian.commerce.inactivePlans":[0,0],
    "obsidian.commerce.planByCode":[1,1],
    "obsidian.commerce.planAreas":[1,1],
    "obsidian.commerce.planPricing":[0,0],
    "obsidian.commerce.summary":[0,0],
    "data.select":[2,2],
    "data.filter":[3,4],
    "data.sort":[2,3],
    "data.group":[2,2],
    "data.count":[1,2],
    "data.sum":[2,2],
    "data.average":[2,2],
    "data.first":[1,2],
    "data.limit":[1,2],
    "data.unique":[2,2],
    "data.search":[3,3],
    "view.panel":[1,2],
    "view.table":[1,2],
    "view.metric":[2,3],
    "view.chart":[1,2],
    "console.log":[0,24],
    "console.warn":[0,24],
    "console.error":[0,24]
  });
  const staticPath = node => {
    if (node?.type === "Identifier") return node.name;
    if (node?.type === "MemberExpression") {
      const base = staticPath(node.object);
      return base ? base + "." + node.property : null;
    }
    return null;
  };
  const rootName = node => {
    let current = node;
    while (current?.type === "MemberExpression") current = current.object;
    return current?.type === "Identifier" ? current.name : null;
  };
  const declared = new Set();
  let diagnostic = null;
  const fail = (node,message) => {
    diagnostic = {line:node?.token?.line || 1,column:node?.token?.column || 1,message};
  };
  const visit = node => {
    if (!node || diagnostic) return;
    if (node.type === "Identifier") {
      if (!declared.has(node.name) && !roots.has(node.name)) fail(node,"Variável não declarada: " + node.name);
      return;
    }
    if (node.type === "CallExpression") {
      const command = staticPath(node.callee);
      if (!command || !allowed.has(command)) {
        fail(node,"Comando desconhecido: " + (command || "chamada não documentada"));
        return;
      }
      const bounds = arity[command];
      if (bounds && node.arguments.length < bounds[0]) {
        fail(node,"Argumento obrigatório ausente em " + command + "().");
        return;
      }
      if (bounds && node.arguments.length > bounds[1]) {
        fail(node,"Argumentos em excesso em " + command + "().");
        return;
      }
      for (const argument of node.arguments) visit(argument);
      return;
    }
    if (node.type === "VariableDeclaration") {
      if (declared.has(node.name)) { fail(node,"Variável já declarada: " + node.name); return; }
      visit(node.init);
      if (!diagnostic) declared.add(node.name);
      return;
    }
    if (node.type === "ExpressionStatement") { visit(node.expression); return; }
    if (node.type === "AwaitExpression") { visit(node.argument); return; }
    if (node.type === "MemberExpression") {
      const root = rootName(node);
      if (!root || (!roots.has(root) && !declared.has(root))) {
        fail(node,"Variável não declarada: " + (root || "referência"));
      }
      return;
    }
    if (node.type === "ArrayExpression") { node.elements.forEach(visit); return; }
    if (node.type === "ObjectExpression") { node.properties.forEach(property=>visit(property.value)); }
  };
  for (const statement of ast.body) visit(statement);
  if (diagnostic) {
    const error = new Error(diagnostic.message);
    error.line = diagnostic.line;
    error.column = diagnostic.column;
    throw error;
  }
  return ast;
}
function renderScriptEditor() {
  if (!obsidianEditor) return;
  const value = obsidianEditor.value;
  const file = CONSOLE_FILES[selectedConsoleFile];
  if (file?.editorType === "script" && file.scriptKey) scriptDrafts.set(file.scriptKey,value);
  if (scriptEditorHighlight) scriptEditorHighlight.innerHTML = highlightObsidianSource(value || " ");
  if (scriptEditorGutter) {
    const count = Math.max(1,value.split("\n").length);
    scriptEditorGutter.textContent = Array.from({length:count},(_,index)=>String(index+1).padStart(2,"0")).join("\n");
  }
  if (scriptDiagnostic) {
    if (file?.editorType !== "script") {
      scriptDiagnostic.textContent = "Arquivo somente leitura";
      scriptDiagnostic.dataset.state = "readonly";
      if (problemCount) problemCount.textContent = "0";
    } else {
      try {
        validateObsidianSource(value);
        scriptDiagnostic.textContent = "Sintaxe válida · comandos reconhecidos";
        scriptDiagnostic.dataset.state = "valid";
        if (problemCount) problemCount.textContent = "0";
      } catch (error) {
        scriptDiagnostic.textContent = "Linha " + (error.line || 1) + ", coluna " + (error.column || 1) + " · " + error.message;
        scriptDiagnostic.dataset.state = "error";
        if (problemCount) problemCount.textContent = "1";
      }
    }
  }
  renderScriptSuggestions();
  updateEditorCursor();
  if (activeTerminalTab === "problems" && consoleProblems && !consoleProblems.hidden) renderProblemsPanel();
}
function formatConsoleValue(value) {
  if (typeof value === "string") return value;
  try {
    const text = JSON.stringify(value,null,2);
    return typeof text === "string" ? (text.length > 4500 ? text.slice(0,4500) + "\n… conteúdo truncado" : text) : String(value);
  } catch { return String(value); }
}
function appendTerminalText(kind,text,title="") {
  if (!consoleOutput) return;
  const entry = document.createElement("article");
  entry.className = "terminal-event terminal-event--" + kind;
  const head = document.createElement("div");
  head.className = "terminal-event-head";
  const label = document.createElement("strong");
  label.textContent = title || (kind === "error" ? "ERROR" : kind === "warn" ? "WARNING" : kind === "chart" ? "VISUALIZATION" : kind.toUpperCase());
  const stamp = document.createElement("time");
  stamp.textContent = new Intl.DateTimeFormat(locale,{hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date());
  head.append(label,stamp);
  entry.append(head);
  const body = document.createElement("pre");
  body.textContent = text;
  entry.append(body);
  consoleOutput.append(entry);
  consoleOutput.scrollTop = consoleOutput.scrollHeight;
}
function renderConsoleTable(rows,title) {
  const entry = document.createElement("article");
  entry.className = "terminal-event terminal-table";
  const heading = document.createElement("div");
  heading.className = "terminal-event-head";
  const label = document.createElement("strong");
  label.textContent = title || "TABLE";
  const count = document.createElement("time");
  count.textContent = rows.length + " linhas";
  heading.append(label,count);
  entry.append(heading);
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "terminal-empty";
    empty.textContent = "Nenhum registo retornado.";
    entry.append(empty);
    return entry;
  }
  const columns = Object.keys(rows[0] || {}).filter(key=>!["__proto__","constructor","prototype"].includes(key)).slice(0,6);
  const wrap = document.createElement("div");
  wrap.className = "terminal-table-wrap";
  const table = document.createElement("table");
  const thead = document.createElement("thead"), header = document.createElement("tr");
  for (const column of columns) {
    const th = document.createElement("th"); th.textContent = column; header.append(th);
  }
  thead.append(header);
  const tbody = document.createElement("tbody");
  for (const row of rows.slice(0,20)) {
    const tr = document.createElement("tr");
    for (const column of columns) {
      const td = document.createElement("td");
      td.textContent = formatConsoleValue(row?.[column] ?? "—").replace(/\s+/g," ").slice(0,100);
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(thead,tbody); wrap.append(table); entry.append(wrap);
  if (rows.length > 20) {
    const note = document.createElement("p");
    note.className = "terminal-footnote";
    note.textContent = "Exibindo 20 de " + rows.length + " registos. Use data.limit() para limitar explicitamente.";
    entry.append(note);
  }
  return entry;
}
function renderConsoleChart(event) {
  const figure = document.createElement("figure");
  figure.className = "terminal-chart terminal-chart--" + event.chartType;
  const caption = document.createElement("figcaption");
  caption.textContent = event.title || "Gráfico";
  figure.append(caption);
  const points = Array.isArray(event.points) ? event.points : [];
  if (event.chartType === "bar") {
    const max = Math.max(1,...points.map(point=>Math.abs(point.value)));
    const rows = document.createElement("div");
    rows.className = "terminal-bars";
    for (const point of points) {
      const row = document.createElement("div"); row.className = "terminal-bar-row";
      const name = document.createElement("span"); name.className = "terminal-bar-label"; name.textContent = point.label;
      const track = document.createElement("span"); track.className = "terminal-bar-track";
      const fill = document.createElement("span"); fill.className = "terminal-bar-fill"; fill.style.width = Math.max(0,Math.min(100,Math.abs(point.value)/max*100)) + "%";
      track.append(fill);
      const number = document.createElement("b"); number.className = "terminal-bar-value"; number.textContent = point.value.toLocaleString(locale) + (event.unit ? " " + event.unit : "");
      row.append(name,track,number); rows.append(row);
    }
    figure.append(rows);
  } else if (event.chartType === "line") {
    const width = 760, height = 220, pad = 28, values = points.map(point=>point.value);
    const min = Math.min(...values), max = Math.max(...values), range = max-min || 1;
    const coords = points.map((point,index)=>{
      const x = pad + (points.length <= 1 ? 0 : index*(width-2*pad)/(points.length-1));
      const y = height-pad-((point.value-min)/range)*(height-2*pad);
      return {x,y};
    });
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 "+width+" "+height); svg.setAttribute("role","img"); svg.setAttribute("aria-label",event.title || "Gráfico de linha");
    const polyline = document.createElementNS(svg.namespaceURI,"polyline");
    polyline.setAttribute("points",coords.map(point=>point.x+","+point.y).join(" "));
    polyline.setAttribute("fill","none"); polyline.setAttribute("stroke","var(--green)"); polyline.setAttribute("stroke-width","4"); polyline.setAttribute("stroke-linecap","round"); polyline.setAttribute("stroke-linejoin","round");
    svg.append(polyline);
    for(const point of coords){const circle=document.createElementNS(svg.namespaceURI,"circle");circle.setAttribute("cx",point.x);circle.setAttribute("cy",point.y);circle.setAttribute("r","5");circle.setAttribute("fill","var(--accent)");svg.append(circle);}
    figure.append(svg);
  } else {
    const total = points.reduce((sum,point)=>sum+point.value,0);
    const ring = document.createElement("div");
    ring.className = "terminal-pie-ring";
    if (total > 0) {
      let cursor = 0;
      const palette = ["var(--green)","var(--blue)","var(--accent)","var(--amber)","var(--red)","var(--purple)"];
      const stops = points.map((point,index)=>{
        const start = cursor; cursor += point.value/total*360;
        return palette[index%palette.length] + " " + start + "deg " + cursor + "deg";
      });
      ring.style.background = "conic-gradient(" + stops.join(",") + ")";
    }
    const legend = document.createElement("ul"); legend.className="terminal-chart-legend";
    points.forEach((point,index)=>{
      const item=document.createElement("li"),swatch=document.createElement("i"),label=document.createElement("span"),value=document.createElement("b");
      swatch.style.setProperty("--legend-colour",["var(--green)","var(--blue)","var(--accent)","var(--amber)","var(--red)","var(--purple)"][index%6]);
      label.textContent=point.label;value.textContent=point.value.toLocaleString(locale);
      item.append(swatch,label,value);legend.append(item);
    });
    figure.append(ring,legend);
  }
  return figure;
}
function terminalDisplayValue(value) {
  if (value == null) return "—";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "object") {
    if (Array.isArray(value)) return value.length + " registos";
    return Object.keys(value).length + " propriedades";
  }
  return String(value);
}
function renderConsolePanel(event) {
  const article = document.createElement("article");
  article.className = "terminal-panel";
  const heading = document.createElement("div");
  heading.className = "terminal-event-head";
  const title = document.createElement("strong");
  title.textContent = event.title || "PANEL";
  const sample = document.createElement("time");
  sample.textContent = "LEITURA";
  heading.append(title,sample);
  article.append(heading);
  const value = event.value;
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const grid = document.createElement("dl");
    grid.className = "terminal-panel-grid";
    const entries = Object.entries(value).filter(([key])=>!["__proto__","constructor","prototype"].includes(key)).slice(0,12);
    for (const [key,item] of entries) {
      const cell = document.createElement("div");
      cell.className = "terminal-panel-cell";
      const term = document.createElement("dt");
      term.textContent = key.replace(/([A-Z])/g," $1").replaceAll("_"," ");
      const detail = document.createElement("dd");
      detail.textContent = terminalDisplayValue(item);
      cell.append(term,detail);
      grid.append(cell);
    }
    article.append(grid);
    if (Object.keys(value).length > entries.length) {
      const note = document.createElement("p");
      note.className = "terminal-footnote";
      note.textContent = "Exibindo " + entries.length + " de " + Object.keys(value).length + " propriedades.";
      article.append(note);
    }
  } else {
    const body = document.createElement("pre");
    body.textContent = formatConsoleValue(value);
    article.append(body);
  }
  return article;
}
function renderConsoleMetric(event) {
  const article = document.createElement("article");
  article.className = "terminal-metric";
  const label = document.createElement("span");
  label.textContent = event.title || "METRIC";
  const value = document.createElement("strong");
  value.textContent = Number(event.value).toLocaleString(locale);
  const unit = document.createElement("small");
  unit.textContent = event.unit || "VALOR CONFIRMADO";
  article.append(label,value,unit);
  return article;
}
function renderConsoleEvent(event) {
  if (!consoleOutput || !event) return;
  if (event.type === "table") {
    consoleOutput.append(renderConsoleTable(Array.isArray(event.rows)?event.rows:[],event.title));
  } else if (event.type === "chart") {
    consoleOutput.append(renderConsoleChart(event));
  } else if (event.type === "metric") {
    consoleOutput.append(renderConsoleMetric(event));
  } else if (event.type === "panel") {
    consoleOutput.append(renderConsolePanel(event));
  } else {
    appendTerminalText(event.type || "log",(event.values || []).map(formatConsoleValue).join("\n"),event.type === "error" ? "ERROR" : event.type === "warn" ? "WARNING" : "console.log");
  }
}
function clearConsoleOutput() {
  terminalEvents = [];
  if (consoleOutput) {
    consoleOutput.replaceChildren();
    const empty = document.createElement("p");
    empty.className = "terminal-empty";
    empty.textContent = "Saída limpa. O próximo RUN começará uma nova sessão de leitura.";
    consoleOutput.append(empty);
  }
}
function updateTerminalPane() {
  if (!consoleOutput) return;
  if (activeTerminalTab === "problems") {
    const diagnostic = scriptDiagnostic?.textContent || "Nenhum diagnóstico.";
    appendTerminalText("log",diagnostic,"PROBLEMS");
  }
}
function updateConsoleSelection(fileId) {
  const file = CONSOLE_FILES[fileId];
  if (!file) return false;
  selectedConsoleFile = fileId;
  sidebar.querySelectorAll("[data-file]").forEach(button => {
    const active = button.dataset.file === fileId;
    button.classList.toggle("is-selected",active);
    if (active) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
  expandConsoleFolder(file.folder.join("/"));
  const path = ["admin",...file.folder,file.name];
  if (consoleCrumb) consoleCrumb.innerHTML = consolePathMarkup(path);
  if (consoleTabName) consoleTabName.textContent = file.name;
  if (ideTabFileLabel) ideTabFileLabel.textContent = file.name;
  if (consoleFileKind) consoleFileKind.textContent = file.kind;
  const translatedFile = consoleCopy(fileId) || [file.title,file.description];
  if (consoleFileTitle) consoleFileTitle.textContent = translatedFile[0] || file.title;
  if (consoleFileDescription) consoleFileDescription.textContent = translatedFile[1] || file.description;
  if (consoleFileStatus) {
    consoleFileStatus.textContent = file.runnable ? consoleCopy("executable") : consoleCopy("static");
    consoleFileStatus.dataset.state = file.runnable ? "ready" : "static";
  }
  if (consoleFileExtension) consoleFileExtension.textContent = file.extension;
  if (consoleRun) {
    consoleRun.hidden = !file.runnable;
    consoleRun.disabled = !file.runnable;
    consoleRun.setAttribute("aria-label",file.runnable ? "Executar " + file.name : "Arquivo somente leitura");
  }
  if (consoleReadonly) consoleReadonly.textContent = file.editorType === "script" ? "OBSIDIAN SCRIPT" : "READ ONLY";
  if (obsidianEditor) {
    let source = "";
    if (file.editorType === "script") source = scriptDrafts.get(file.scriptKey) ?? SCRIPT_EXAMPLES[file.scriptKey] ?? "";
    else if (file.editorType === "docs") source = LANGUAGE_REFERENCE;
    else source = (file.source || []).join("\n");
    obsidianEditor.value = source;
    obsidianEditor.readOnly = file.editorType !== "script";
    obsidianEditor.setAttribute("aria-readonly",String(obsidianEditor.readOnly));
  }
  if (consoleEditorMode) consoleEditorMode.textContent = file.editorType === "script"
    ? "Edição local · execução segura · sem escrita no servidor"
    : file.editorType === "docs" ? "Documentação oficial · somente leitura" : "Manifesto · somente leitura";
  if (consoleStatusText) consoleStatusText.textContent = file.editorType === "script"
    ? "Arquivo pronto. RUN executa consultas e visualizações documentadas."
    : file.editorType === "docs" ? "Documentação carregada. Escolha um exemplo para editar e executar."
    : consoleCopy("staticInfo");
  renderScriptEditor();
  setConsolePane("editor");
  return true;
}
function setConsoleDirectory(folderPath) {
  const parts = String(folderPath || "").split("/").filter(Boolean);
  selectedConsoleFile = "";
  sidebar.querySelectorAll("[data-file]").forEach(button => {
    button.classList.remove("is-selected");
    button.removeAttribute("aria-current");
  });
  if (consoleCrumb) consoleCrumb.innerHTML = consolePathMarkup(["admin",...parts]);
  if (consoleTabName) consoleTabName.textContent = (parts[parts.length-1] || "admin") + "/";
  if (ideTabFileLabel) ideTabFileLabel.textContent = (parts[parts.length-1] || "admin") + "/";
  if (consoleFileKind) consoleFileKind.textContent = consoleCopy("directory");
  if (consoleFileTitle) consoleFileTitle.textContent = parts[parts.length-1] || "admin";
  if (consoleFileDescription) consoleFileDescription.textContent = consoleCopy("directoryDescription");
  if (consoleFileStatus) {
    consoleFileStatus.textContent = consoleCopy("protected");
    consoleFileStatus.dataset.state = "static";
  }
  if (consoleFileExtension) consoleFileExtension.textContent = "/";
  if (consoleRun) { consoleRun.hidden = true; consoleRun.disabled = true; }
  if (obsidianEditor) {
    obsidianEditor.value = [
      "// Diretório protegido",
      "directory: " + parts.join("/"),
      "permission: ADMIN",
      "delete: prohibited",
      "run: unavailable"
    ].join("\n");
    obsidianEditor.readOnly = true;
  }
  if (consoleReadonly) consoleReadonly.textContent = "READ ONLY";
  if (consoleEditorMode) consoleEditorMode.textContent = "Diretório estrutural · protegido";
  if (consoleStatusText) consoleStatusText.textContent = consoleCopy("directoryOpen");
  renderScriptEditor();
  setConsolePane("explorer");
}
function currentConsoleFileId() {
  if (activeTool === "contests" || activeTool === "cart") return "contests";
  if (activeTool === "quarantine") return "quarantine";
  if (activeTool === "audit") return "audit";
  if (activeTool === "plans") return "plans";
  if (activeTool === "areas") return "areas";
  return activeView === "monitoring" ? "monitoring" : "overview";
}
function updateDashboardPath(fileId = currentConsoleFileId()) {
  const file = CONSOLE_FILES[fileId] || CONSOLE_FILES.overview;
  if (workspacePath) workspacePath.innerHTML = consolePathMarkup(["admin",...file.folder,file.name]);
  if (returnConsole) returnConsole.hidden = false;
}
async function runSelectedConsoleFile() {
  const file = CONSOLE_FILES[selectedConsoleFile];
  if (!file?.runnable || consoleRun?.disabled) return;
  if (file.editorType === "script") {
    await runObsidianScript(file);
    return;
  }
  if (consoleStatusText) consoleStatusText.textContent = "Executando leitura administrativa autorizada…";
  consoleRun.disabled = true;
  setConsolePane("preview");
  try {
    if (file.view) await loadView(file.view,1,false);
    else if (file.tool) await loadTool(file.tool);
    if (consoleStatusText) consoleStatusText.textContent = "Pré-visualização atualizada a partir da leitura autorizada.";
  } finally {
    consoleRun.disabled = false;
  }
}
function renderProblemsPanel(message = "") {
  const panel = document.querySelector("#console-problems");
  if (!panel) return;
  panel.replaceChildren();
  const diagnostic = document.createElement("p");
  diagnostic.className = "terminal-problem";
  diagnostic.textContent = message || scriptDiagnostic?.textContent || "Nenhum problema detectado.";
  panel.append(diagnostic);
}
function renderConsoleHistory() {
  if (!consoleHistory) return;
  consoleHistory.replaceChildren();
  if (!scriptHistory.length) {
    const empty = document.createElement("p");
    empty.className = "terminal-empty";
    empty.textContent = "Ainda não há execuções nesta sessão.";
    consoleHistory.append(empty);
    return;
  }
  for (const record of scriptHistory) {
    const row = document.createElement("article");
    row.className = "terminal-history-row terminal-history-row--" + record.state;
    const main = document.createElement("div");
    main.className = "terminal-history-main";
    const file = document.createElement("strong");
    file.textContent = record.file;
    const details = document.createElement("small");
    details.textContent = record.state === "success"
      ? record.calls + " chamadas · " + record.duration + " ms"
      : "Execução interrompida · " + record.duration + " ms";
    main.append(file,details);
    const meta = document.createElement("div");
    meta.className = "terminal-history-meta";
    const state = document.createElement("b");
    state.textContent = record.state === "success" ? "SUCCESS" : "FAILED";
    const time = document.createElement("time");
    time.textContent = new Intl.DateTimeFormat(locale,{hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date(record.at));
    meta.append(state,time);
    row.append(main,meta);
    consoleHistory.append(row);
  }
}
function setTerminalTab(tab) {
  activeTerminalTab = ["problems","history"].includes(tab) ? tab : "output";
  document.querySelectorAll("[data-terminal-tab]").forEach(button => {
    const active = button.dataset.terminalTab === activeTerminalTab;
    button.classList.toggle("is-active",active);
    button.setAttribute("aria-selected",String(active));
  });
  if (consoleOutput) consoleOutput.hidden = activeTerminalTab !== "output";
  if (consoleProblems) consoleProblems.hidden = activeTerminalTab !== "problems";
  if (consoleHistory) consoleHistory.hidden = activeTerminalTab !== "history";
  if (activeTerminalTab === "problems") renderProblemsPanel();
  if (activeTerminalTab === "history") renderConsoleHistory();
}
async function runObsidianScript(file) {
  const source = obsidianEditor?.value || "";
  consoleRun.disabled = true;
  if (terminalRunState) terminalRunState.textContent = "RUNNING";
  if (consoleStatusText) consoleStatusText.textContent = "Obsidian Script em execução…";
  if (consoleOutput && !terminalEvents.length) consoleOutput.replaceChildren();
  appendTerminalText("log","RUN " + file.name + " · " + new Date().toLocaleTimeString(locale),"EXECUTION");
  setConsolePane("terminal");
  setTerminalTab("output");
  const startedAt = Date.now();
  try {
    const result = await executeObsidianScript(source,{
      api,
      config:{
        setTheme:value=>window.SouthstarLanguage?.setTheme(value),
        setLanguage:value=>window.SouthstarLanguage?.setLanguage(value)
      },
      onOutput:event=>{
        terminalEvents.push(event);
        renderConsoleEvent(event);
      }
    });
    const duration = Date.now() - startedAt;
    scriptHistory.unshift({file:file.name,at:Date.now(),state:"success",duration,calls:result.calls});
    scriptHistory = scriptHistory.slice(0,12);
    renderConsoleHistory();
    if (terminalRunState) terminalRunState.textContent = "COMPLETED";
    if (terminalDuration) terminalDuration.textContent = duration + " ms · " + result.calls + " chamadas";
    if (scriptDiagnostic) {
      scriptDiagnostic.textContent = "Execução concluída · " + result.calls + " chamadas · " + duration + " ms";
      scriptDiagnostic.dataset.state = "valid";
    }
    if (problemCount) problemCount.textContent = "0";
    if (consoleStatusText) consoleStatusText.textContent = "Execução concluída. Os dados e as visualizações estão no terminal.";
    appendTerminalText("log","Concluído em " + duration + " ms · " + result.calls + " chamadas documentadas.","SUCCESS");
  } catch (error) {
    const duration = Date.now() - startedAt;
    scriptHistory.unshift({file:file.name,at:Date.now(),state:"error",duration,calls:0});
    scriptHistory = scriptHistory.slice(0,12);
    renderConsoleHistory();
    const location = error?.line ? "Linha " + error.line + ", coluna " + error.column + ". " : "";
    const message = location + (error?.message || "A execução não foi concluída.");
    if (terminalRunState) terminalRunState.textContent = error?.status === 401 ? "SESSION EXPIRED" : "FAILED";
    if (terminalDuration) terminalDuration.textContent = duration + " ms";
    if (scriptDiagnostic) {
      scriptDiagnostic.textContent = message;
      scriptDiagnostic.dataset.state = "error";
    }
    if (problemCount) problemCount.textContent = "1";
    renderProblemsPanel(message);
    appendTerminalText("error",message,"OBSIDIAN SCRIPT");
    if (consoleStatusText) consoleStatusText.textContent = "A execução falhou. Nenhuma alteração foi aplicada.";
    if (error?.status === 401) {
      dashboardLayout.hidden = true;
      sidebar.hidden = true;
      closeSidebar();
      window.location.replace("https://southstabr.github.io/");
    }
  } finally {
    consoleRun.disabled = false;
  }
}


function formatDate(value, options = {}) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(locale, options).format(date)
    : "—";
}
function formatTime(value) {
  return formatDate(value, { hour: "2-digit", minute: "2-digit" });
}
function isCapacityDenial(error) {
  const reason = String(error?.data?.reason || error?.data?.error || error?.code || "").toUpperCase();
  return [
    "QUEUE_WAIT_EXPIRED","DECISION_TIMEOUT","P0_RATE_LIMIT","P1_RATE_LIMIT",
    "SERVICE_RATE_LIMIT","QUEUE_FULL","GLOBAL_CAPACITY_LIMIT","SERVICE_CAPACITY_LIMIT"
  ].includes(reason);
}
function requestErrorMessage(error, fallback) {
  if (isCapacityDenial(error)) {
    return t("Obsidian temporariamente limitado. Nenhum dado foi liberado; a validação será retomada quando a capacidade estiver disponível.");
  }
  if ([401,403].includes(Number(error?.status))) {
    return t("A leitura foi negada ou não pôde ser validada pelo Obsidian. Nenhum dado foi exibido.");
  }
  return error?.message || t(fallback);
}
function setDashboardMessage(message, kind = "") {
  const value = String(message || "");
  const estrela = window.SouthstabrEstrela;
  if (value && typeof estrela?.notifyMessage === "function") {
    dashboardMessage.textContent = "";
    dashboardMessage.hidden = true;
    estrela.notifyMessage(value,kind === "error" ? "error" : kind === "success" ? "success" : "information",{
      dedupeKey:"admin-dashboard-message",
      duration:kind === "success" ? 3200 : 0
    });
    return;
  }
  dashboardMessage.textContent = value;
  dashboardMessage.dataset.kind = kind;
  dashboardMessage.hidden = !value;
}
function setSystemState(state, label) {
  systemState.dataset.state = state || "unknown";
  systemStateLabel.textContent = label || t("Aguardando leitura");
}
function updateHeader(data) {
  const status = String(data?.status || "unknown").toLowerCase();
  const state = status === "normal" ? "normal" : status === "attention" ? "attention" :
    status === "pressure" ? "pressure" : data?.available === false ? "unavailable" : "unknown";
  const label = state === "normal" ? t("Normal") : state === "attention" ? t("Atenção") :
    state === "pressure" ? t("Sob pressão") : state === "unavailable" ? t("Indisponível") : t("Aguardando leitura");
  setSystemState(state, label);
  sampleTime.textContent = data?.sampledAt ? t("Amostra") + " " + formatTime(data.sampledAt) : t("Sem amostra");
}
const STATUS_LABEL = Object.freeze({
  normal: "Normal",
  attention: "Atenção",
  pressure: "Sob pressão",
  critical: "Crítico",
  unavailable: "Indisponível",
  unknown: "Estado não confirmado"
});
function normaliseProjectionState(value, available = true) {
  if (available === false || value === "unavailable") return "unavailable";
  if (value === "normal") return "normal";
  if (["attention", "pressure", "critical", "high_consumption", "limited", "temporarily_limited", "degraded"].includes(value)) {
    return "attention";
  }
  return "unknown";
}
function projectionSeverity(state) {
  return state === "normal" ? "normal" : state === "unavailable" ? "critical" : "warning";
}
function projectionStateMarkup(label, rawState, available = true, sampledAt = null) {
  const state = normaliseProjectionState(rawState, available);
  const visualState = state === "normal" ? "connected" : state === "unavailable" ? "unavailable" : "unknown";
  const updated = sampledAt ? t("Última leitura") + " " + formatTime(sampledAt) : t("Estado não confirmado");
  return '<div class="database-row" data-state="' + visualState + '">' +
    '<div class="database-name"><i class="database-indicator" aria-hidden="true"></i><div><strong>' +
    escapeHtml(t(label)) + '</strong><small>' + escapeHtml(updated) + '</small></div></div>' +
    '<span class="database-state">' + escapeHtml(t(STATUS_LABEL[state])) + '</span></div>';
}
function projectionNotice(actionRequired, state) {
  if (state === "unknown") return t("A leitura não confirmou um estado operacional.");
  if (actionRequired) return t("O estado exige atenção, mas os detalhes técnicos permanecem restritos.");
  return t("Não há providências administrativas pendentes.");
}
function renderProjectionBanner(state, actionRequired, description) {
  const severity = projectionSeverity(state);
  return '<div class="status-banner"><div class="status-banner-copy"><strong>' +
    escapeHtml(t(STATUS_LABEL[state])) + '</strong><p>' + escapeHtml(description) +
    '</p></div><span class="severity-tag" data-severity="' + severity + '">' +
    escapeHtml(t(actionRequired ? "Intervenção administrativa necessária" : "Estado resumido")) +
    '</span></div>';
}
function renderUnavailableProjection() {
  return '<div class="section-intro"><span class="section-kicker">OBSIDIAN / ' +
    escapeHtml(t("Estado resumido")) + '</span></div>' +
    renderProjectionBanner("unknown", true, t("A leitura não confirmou um estado operacional.")) +
    '<p class="data-note">' + escapeHtml(t("A área administrativa recebe apenas o estado operacional e as providências necessárias.")) + '</p>';
}
function renderOverview(data) {
  if (!data || data.ok !== true || typeof data.available !== "boolean") return renderUnavailableProjection();
  const state = normaliseProjectionState(data.status, data.available);
  const actionRequired = data.administratorActionRequired === true || state !== "normal";
  return '<div class="section-intro"><span class="section-kicker">OBSIDIAN / ' +
    escapeHtml(t("Estado resumido")) + '</span><span class="read-state" data-state="' +
    (state === "normal" ? "full" : state === "unknown" || state === "unavailable" ? "blocked" : "partial") +
    '">' + escapeHtml(t("Dados administrativos mínimos")) + '</span></div>' +
    renderProjectionBanner(state, actionRequired, projectionNotice(actionRequired, state)) +
    '<div class="database-list">' +
    projectionStateMarkup("Obsidian", data.status, data.available, data.sampledAt) +
    '</div><p class="data-note">' +
    escapeHtml(t("A área administrativa recebe apenas o estado operacional e as providências necessárias.")) +
    '</p>';
}
function buildAlerts(metrics, overview) {
  const alerts = [];
  const metricState = normaliseProjectionState(metrics?.status, metrics?.available);
  const overviewState = normaliseProjectionState(overview?.status, overview?.available);
  if (metrics?.ok === true && (metrics.administratorActionRequired === true || metricState !== "normal")) {
    alerts.push({
      severity: projectionSeverity(metricState),
      title: t("Intervenção administrativa necessária"),
      detail: projectionNotice(true, metricState)
    });
  }
  if (overview?.ok === true && (overview.administratorActionRequired === true || overviewState !== "normal")) {
    alerts.push({
      severity: projectionSeverity(overviewState),
      title: t("Intervenção administrativa necessária"),
      detail: projectionNotice(true, overviewState)
    });
  }
  if (alerts.length > 1) return [alerts.reduce((worst, item) =>
    item.severity === "critical" || (item.severity === "warning" && worst.severity === "normal") ? item : worst
  )];
  return alerts;
}
function renderMonitoring(metrics, overview) {
  if ((!metrics || metrics.ok !== true) && (!overview || overview.ok !== true)) {
    return renderUnavailableProjection();
  }
  const platformAvailable = overview?.ok === true ? overview.available : undefined;
  const telemetryAvailable = metrics?.ok === true ? metrics.available : undefined;
  const rows = [
    projectionStateMarkup("Plataforma", overview?.platformStatus, platformAvailable, overview?.sampledAt),
    projectionStateMarkup("Finance", overview?.financeStatus, platformAvailable, overview?.sampledAt),
    projectionStateMarkup("Obsidian", metrics?.status, telemetryAvailable, metrics?.sampledAt)
  ].join("");
  const states = [
    normaliseProjectionState(overview?.platformStatus, platformAvailable),
    normaliseProjectionState(overview?.financeStatus, platformAvailable),
    normaliseProjectionState(metrics?.status, telemetryAvailable)
  ];
  const overall = states.includes("unavailable") ? "unavailable" :
    states.includes("attention") ? "attention" :
    states.every(state => state === "normal") ? "normal" : "unknown";
  const actionRequired = metrics?.administratorActionRequired === true ||
    overview?.administratorActionRequired === true || overall !== "normal";
  return '<div class="section-intro"><span class="section-kicker">OBSIDIAN / ' +
    escapeHtml(t("Estado resumido")) + '</span><span class="read-state" data-state="' +
    (overall === "normal" ? "full" : overall === "unknown" || overall === "unavailable" ? "blocked" : "partial") +
    '">' + escapeHtml(t("Dados administrativos mínimos")) + '</span></div>' +
    renderProjectionBanner(overall, actionRequired, projectionNotice(actionRequired, overall)) +
    '<div class="database-list">' + rows + '</div>' +
    '<p class="data-note">' +
    escapeHtml(t("O Obsidian mantém avaliações e medições internas restritas. Esta área mostra apenas o estado operacional e as providências necessárias.")) +
    '</p>';
}
const QUARANTINE_COPY = {
  "pt-BR": {
    title:"Revisão de segurança", description:"Classificar registros em quarentena. Nenhum conteúdo é reexecutado.",
    empty:"Nenhum registro em quarentena.", unavailable:"Alguns recursos não puderam ser consultados.",
    threat:"Confirmar ameaça", falsePositive:"Falso positivo", followUp:"Requer acompanhamento",
    pending:"Pendente de revisão", confirmed:"Ameaça confirmada", followUpState:"Acompanhamento necessário",
    replay:"Um falso positivo não reenvia a solicitação. O cliente deverá enviá-la novamente.",
    saved:"A classificação foi registrada. O conteúdo original não foi reexecutado.",
    resource:"Recurso", status:"Estado", digest:"Resumo criptográfico", signals:"Sinais e evidências",
    reviewed:"Revisado", occurred:"Ocorrido", unavailableTitle:"Recursos sem leitura"
  },
  "en-CA": {
    title:"Security review", description:"Classify quarantined records. No stored content is replayed.",
    empty:"No quarantined records.", unavailable:"Some resources could not be queried.",
    threat:"Confirm threat", falsePositive:"False positive", followUp:"Needs follow-up",
    pending:"Pending review", confirmed:"Threat confirmed", followUpState:"Follow-up required",
    replay:"A false-positive decision does not resubmit the request. The customer must submit it again.",
    saved:"The classification was recorded. The original content was not replayed.",
    resource:"Resource", status:"Status", digest:"Content digest", signals:"Signals and evidence",
    reviewed:"Reviewed", occurred:"Occurred", unavailableTitle:"Resources not queried"
  },
  "es-AR": {
    title:"Revisión de seguridad", description:"Clasificar registros en cuarentena. No se vuelve a ejecutar contenido.",
    empty:"No hay registros en cuarentena.", unavailable:"No se pudieron consultar algunos recursos.",
    threat:"Confirmar amenaza", falsePositive:"Falso positivo", followUp:"Requiere seguimiento",
    pending:"Pendiente de revisión", confirmed:"Amenaza confirmada", followUpState:"Seguimiento requerido",
    replay:"Un falso positivo no vuelve a enviar la solicitud. El cliente deberá enviarla nuevamente.",
    saved:"La clasificación quedó registrada. El contenido original no se volvió a ejecutar.",
    resource:"Recurso", status:"Estado", digest:"Resumen criptográfico", signals:"Señales y evidencias",
    reviewed:"Revisado", occurred:"Ocurrido", unavailableTitle:"Recursos sin consulta"
  }
};
const qt = key => QUARANTINE_COPY[locale]?.[key] || QUARANTINE_COPY["en-CA"][key] || key;

function renderSettingsHome() {
  const tools = [
    ["contests","Contestações","Fila de contestações","Revisar solicitações de contestação, sem executar decisões finais nesta interface.",'<path d="M5 3h10l4 4v14H5V3Zm9 1.8V8h3.2L14 4.8ZM8 12h8v1.6H8V12Zm0 3.5h8v1.6H8v-1.6Z"/>'],
    ["audit","Histórico administrativo","Histórico administrativo","Eventos e decisões em ordem cronológica.",'<path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 4v5.4l3.6 2.1-.9 1.5-4.5-2.7V6H13Z"/>'],
    ["plans","Planos e catálogo","Planos e catálogo","Consulta de planos, disponibilidade e condições publicadas.",'<path d="m12 2 9 5-9 5-9-5 9-5Zm-7.5 8.1L12 14.3l7.5-4.2L21 11l-9 5-9-5 1.5-.9Zm0 4L12 18.3l7.5-4.2L21 15l-9 5-9-5 1.5-.9Z"/>'],
    ["areas","Áreas e capacidade","Áreas e capacidade","Estado operacional das áreas e políticas de capacidade.",'<path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 3a7 7 0 0 1 6.9 6H5.1A7 7 0 0 1 12 5Zm0 14a7 7 0 0 1-6.9-6h13.8a7 7 0 0 1-6.9 6Zm0-7 3.8-3.8 1.4 1.4-5.2 5.2-2.7-2.7 1.4-1.4L12 12Z"/>'],
    ["quarantine","Revisão de segurança","Revisão de segurança","Classificar registros em quarentena. Nenhum conteúdo é reexecutado.",'<path d="M12 2 3.5 5.4v5.7c0 5.2 3.6 9.5 8.5 10.9 4.9-1.4 8.5-5.7 8.5-10.9V5.4L12 2Zm0 2.3 6.2 2.5v4.3c0 4-2.5 7.5-6.2 8.8-3.7-1.3-6.2-4.8-6.2-8.8V6.8L12 4.3Zm-.9 3.2v5.1h1.8V7.5h-1.8Zm0 6.7v1.8h1.8v-1.8h-1.8Z"/>']
  ];
  return '<div class="section-intro"><span class="section-kicker">' + escapeHtml(t("Pastas")) + '</span><span class="read-state">' +
    escapeHtml(t("Leitura autorizada")) + '</span></div><div class="tool-index">' +
    tools.map(item => '<button class="tool-entry" type="button" data-tool="' + item[0] + '">' +
      '<span class="tool-icon" aria-hidden="true"><svg viewBox="0 0 24 24">' + item[4] + '</svg></span><span><strong>' +
      escapeHtml(item[0] === "quarantine" ? qt("title") : t(item[1])) + '</strong><small>' + escapeHtml(item[0] === "quarantine" ? qt("description") : t(item[3])) + '</small></span><span class="tool-arrow" aria-hidden="true">›</span></button>').join("") +
    '</div><p class="data-note">' + escapeHtml(t("A interface não estima, completa ou inventa valores ausentes.")) + '</p>';
}
function toolHeader(title, description) {
  return '<header class="tool-header"><button class="back-button" type="button" data-action="back-tools" aria-label="' +
    escapeHtml(t("Voltar às pastas")) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 11H7.83l4.88-4.88L11.3 4.7 4 12l7.3 7.3 1.41-1.42L7.83 13H19v-2Z"/></svg></button>' +
    '<div><h2>' + escapeHtml(t(title)) + '</h2><p>' + escapeHtml(t(description)) + '</p></div></header>';
}
function contestKey(item) { return String(item?.shardId || "") + ":" + String(item?.id || ""); }
function renderContestQueue(data) {
  const items = Array.isArray(data?.contests) ? data.contests : [];
  const filters = '<nav class="contest-filters" aria-label="Filtro de contestações">' +
    [["pending","Pendentes"],["accepted","Aceitas"],["rejected","Rejeitadas"],["all","Todas"]].map(([value,label]) =>
      '<button type="button" data-contest-status="' + value + '" aria-pressed="' + String(contestStatusFilter===value) + '">' +
      escapeHtml(t(label)) + '</button>').join("") + '</nav>';
  if (!items.length) return toolHeader("Fila de contestações","Pedidos liberados após a janela de proteção. O Obsidian mantém a decisão final das propostas favoráveis ao cliente.") +
    filters + '<p class="quiet-note">' + escapeHtml(t("Nenhuma solicitação disponível para revisão.")) + '</p>';
  const rows = items.map(item => {
    const key = contestKey(item);
    const awaitingAdmin = item.review_stage === "awaiting_admin";
    const awaitingObsidian = item.review_stage === "awaiting_obsidian";
    const checked = selectedContests.has(key);
    const account = item.account_display_name || item.account_username || t("Conta");
    const reason = item.reason || t("Sem descrição adicional.");
    const occurrence = item.occurrence_number ? "#" + item.occurrence_number : "—";
    const sourceEventId = item.source_session_event_id || "—";
    const evidence = item.source_event_context && typeof item.source_event_context === "object" ? item.source_event_context : {};
    const deviceCount = Number(evidence.distinctDeviceCount ?? evidence.deviceCount ?? (evidence.deviceEvidence?.distinctDevices ? 2 : 0));
    const browserCount = Number(evidence.distinctBrowserCount ?? evidence.browserCount ?? (evidence.deviceEvidence?.distinctBrowsers ? 2 : 0));
    const signalCount = Number(item.signal_count || 1);
    const evidenceSummary = "Evidência protegida · " + signalCount + " observação(ões) · " +
      deviceCount + " dispositivo(s) distinto(s) · " + browserCount + " navegador(es) · " +
      String(item.source_event_review_status || "estado indisponível");
    const stageText = awaitingObsidian ? "Obsidian · reavaliação independente" :
      awaitingAdmin ? "Aguardando parecer administrativo" :
      item.status==="accepted" ? "Contestação aceita pelo Obsidian" :
      item.status==="rejected"&&item.admin_decision==="reject_customer" ? "Contestação rejeitada pelo administrador" :
      item.status==="rejected" ? "Contestação rejeitada pelo Obsidian" : String(item.review_stage || item.status || "—");
    const administratorProposal = awaitingObsidian && item.admin_proposal
      ? '<p class="queue-proposal"><strong>Parecer administrativo enviado ao Obsidian</strong><br>' + escapeHtml(item.admin_proposal) + '</p>' : "";
    const obsidianOutcome = item.obsidian_note
      ? '<p class="queue-proposal"><strong>Decisão independente do Obsidian</strong><br>' + escapeHtml(item.obsidian_note) + '</p>' : "";
    const selector = awaitingAdmin
      ? '<input type="checkbox" class="contest-select" data-contest-key="' + escapeHtml(key) + '" ' +
        (checked ? "checked" : "") + ' aria-label="' + escapeHtml(t("Selecionar para o carrinho")) + '">'
      : '<span class="state-text">' + escapeHtml(stageText) + '</span>';
    return '<article class="queue-item" data-contest-case="' + escapeHtml(key) + '">' +
      '<div class="queue-item-main"><div class="queue-item-top"><strong>' + escapeHtml(account) + '</strong><time>' +
      escapeHtml(formatDate(item.submitted_at,{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})) +
      '</time></div><p>' + escapeHtml(reason) + '</p>' + administratorProposal + obsidianOutcome + '<span class="queue-meta">' +
      '<span>' + escapeHtml(t("Solicitação")) + ' <code>' + escapeHtml(String(item.id || "")) + '</code></span>' +
      '<span>' + escapeHtml(t("Ocorrência")) + ' ' + escapeHtml(occurrence) + '</span>' +
      '<span>' + escapeHtml(t("Tipo")) + ' ' + escapeHtml(item.occurrence_type || "—") + '</span>' +
      '<span>' + escapeHtml(item.occurrence_status || "—") + '</span>' +
      '<span>' + escapeHtml(t("Detectada em")) + ' ' + escapeHtml(formatDate(item.detected_at,{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})) + '</span>' +
      '<span>' + escapeHtml(t("ID da ocorrência")) + ' <code>' + escapeHtml(item.occurrence_id || "—") + '</code></span>' +
      '<span>' + escapeHtml(t("Evento de origem")) + ' <code>' + escapeHtml(sourceEventId) + '</code></span>' +
      '<span>' + escapeHtml(evidenceSummary) + '</span>' +
      '<span>' + escapeHtml(t("Estado")) + ' ' + escapeHtml(stageText) + '</span>' +
      (awaitingObsidian && item.obsidian_review_after ? '<span>Revisão prevista · ' +
        escapeHtml(formatDate(item.obsidian_review_after,{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})) + '</span>' : '') +
      '</span></div><div class="queue-selector">' + selector + '</div></article>';
  }).join("");
  return toolHeader("Fila de contestações","O parecer administrativo é uma proposta fundamentada. O Obsidian verifica as evidências e decide o resultado quando o administrador apoia o cliente.") +
    filters + '<div class="queue-list">' + rows + '</div>' + renderCartDock();
}
function renderCartDock() {
  if (!selectedContests.size) return "";
  return '<div class="cart-dock"><div><strong>' + selectedContests.size + " " + escapeHtml(t("item(ns) selecionado(s)")) +
    '</strong><small>' + escapeHtml(t("Revisar carrinho")) + '</small></div><button class="action-button" type="button" data-action="review-cart">' +
    escapeHtml(t("Revisar carrinho")) + '</button></div>';
}
function renderCartReview() {
  const items = [...selectedContests.entries()];
  if (!items.length) return toolHeader("Revisão do carrinho","Nenhuma contestação selecionada.") +
    '<button class="secondary-button" type="button" data-action="back-tools">' + escapeHtml(t("Voltar")) + '</button>';
  const rows = items.map(([key,item]) => {
    const occurrenceId = String(item.occurrence_id || "");
    const eventId = String(item.source_session_event_id || "");
    const canPropose = item.review_stage === "awaiting_admin" &&
      new Date(item.available_to_admin_at || 0).getTime() <= Date.now();
    if (!canPropose) return '<article class="cart-review-item"><strong>' +
      escapeHtml(item.account_display_name || t("Conta")) + '</strong><p>' +
      escapeHtml(t("Esta contestação já foi encaminhada ao Obsidian ou ainda não está liberada para revisão.")) +
      '</p></article>';
    return '<article class="cart-review-item" data-contest-case="' + escapeHtml(key) + '">' +
      '<strong>' + escapeHtml(item.account_display_name || t("Conta")) + '</strong>' +
      '<p>' + escapeHtml(item.reason || t("Sem descrição adicional.")) + '</p>' +
      '<p class="queue-meta">Solicitação <code>' + escapeHtml(String(item.id || "")) +
      '</code> · ocorrência <code>' + escapeHtml(occurrenceId || "—") +
      '</code> · evento de origem <code>' + escapeHtml(eventId || "—") + '</code></p>' +
      '<label class="field-label" for="contest-opinion-' + escapeHtml(String(item.id || "").slice(0,8)) + '">' +
      escapeHtml(t("Parecer fundamentado · mínimo de dez linhas")) + '</label>' +
      '<textarea class="contest-opinion" id="contest-opinion-' + escapeHtml(String(item.id || "").slice(0,8)) +
      '" data-contest-proposal rows="12" maxlength="12000" required placeholder="' +
      escapeHtml("1. Identificação do caso: " + occurrenceId + "\n2. Evento de origem: " + (eventId || "[ID do evento]") +
        "\n3. Evidências verificadas no registro protegido.\n4. Relação entre as sessões observadas.\n5. Identificadores de dispositivo comparados.\n6. Continuidade temporal analisada.\n7. Histórico das advertências.\n8. Política e intervalo aplicáveis.\n9. Explicação do cliente considerada.\n10. Fundamentação da proposta ao Obsidian.") +
      '"></textarea>' +
      '<div class="section-intro">' +
      '<button class="secondary-button" type="button" data-action="submit-contest-opinion" data-contest-key="' + escapeHtml(key) +
      '" data-decision="reject_customer">' + escapeHtml(t("Rejeitar contestação")) + '</button>' +
      '<button class="action-button" type="button" data-action="submit-contest-opinion" data-contest-key="' + escapeHtml(key) +
      '" data-decision="support_customer">' + escapeHtml(t("Enviar proposta ao Obsidian")) + '</button>' +
      '</div><p class="data-note">' + escapeHtml(t("O texto é armazenado como parecer e verificado por hash. Ele nunca é executado como código.")) + '</p></article>';
  }).join("");
  return toolHeader("Revisão do carrinho","Cada caso precisa de um parecer próprio. Rejeitar encerra a contestação; apoiar o cliente encaminha a proposta para o julgamento independente do Obsidian.") +
    '<div class="cart-review-list">' + rows + '</div>' +
    '<div class="section-intro"><button class="secondary-button" type="button" data-action="clear-cart">' +
    escapeHtml(t("Limpar seleção")) + '</button><button class="secondary-button" type="button" data-action="back-tools">' +
    escapeHtml(t("Voltar à fila")) + '</button></div>';
}
function renderQuarantine(data) {
  const records = Array.isArray(data?.records) ? data.records : [];
  const unavailable = Array.isArray(data?.unavailable) ? data.unavailable : [];
  const rows = records.map(record => {
    const state = record.reviewState === "pending_review" ? qt("pending") :
      record.reviewState === "confirmed_threat" ? qt("confirmed") :
      record.reviewState === "false_positive" ? qt("falsePositive") :
      record.reviewState === "requires_followup" ? qt("followUpState") : String(record.reviewState || "—");
    const actions = record.reviewState === "pending_review"
      ? '<div class="quarantine-actions">' +
        '<button class="secondary-button" type="button" data-action="review-quarantine" data-resource-key="' + escapeHtml(record.resourceKey) + '" data-request-id="' + escapeHtml(record.requestId) + '" data-decision="confirmed_threat">' + escapeHtml(qt("threat")) + '</button>' +
        '<button class="secondary-button" type="button" data-action="review-quarantine" data-resource-key="' + escapeHtml(record.resourceKey) + '" data-request-id="' + escapeHtml(record.requestId) + '" data-decision="false_positive">' + escapeHtml(qt("falsePositive")) + '</button>' +
        '<button class="secondary-button" type="button" data-action="review-quarantine" data-resource-key="' + escapeHtml(record.resourceKey) + '" data-request-id="' + escapeHtml(record.requestId) + '" data-decision="requires_followup">' + escapeHtml(qt("followUp")) + '</button>' +
      '</div>'
      : '<span class="state-text">' + escapeHtml(qt("reviewed")) + '</span>';
    return '<article class="quarantine-item">' +
      '<div class="quarantine-head"><strong>' + escapeHtml(record.requestId || record.caseId || "—") + '</strong><span class="state-text">' + escapeHtml(state) + '</span></div>' +
      '<div class="quarantine-meta"><span>' + escapeHtml(qt("resource")) + ': ' + escapeHtml(record.resourceKey || "—") + '</span><span>' + escapeHtml(qt("status")) + ': ' + escapeHtml(record.status || "—") + '</span><span>' + escapeHtml(qt("occurred")) + ': ' + escapeHtml(formatDate(record.occurredAt,{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})) + '</span></div>' +
      '<p class="quarantine-digest">' + escapeHtml(qt("digest")) + ': <code>' + escapeHtml(String(record.contentDigest || "—").slice(0,20)) + '…</code></p>' +
      '<p class="quarantine-signals">' + escapeHtml(qt("signals")) + ': ' + escapeHtml([...(record.labels || []), ...(record.evidence || [])].join(" · ") || "—") + '</p>' +
      actions +
    '</article>';
  }).join("");
  const unavailableMarkup = unavailable.length
    ? '<p class="quiet-note">' + escapeHtml(qt("unavailable")) + ' ' + escapeHtml(unavailable.join(", ")) + '</p>'
    : "";
  return toolHeader(qt("title"),qt("description")) + unavailableMarkup +
    (rows ? '<div class="quarantine-list">' + rows + '</div>' :
      '<p class="quiet-note">' + escapeHtml(qt("empty")) + '</p>') +
    (records.length >= 100 ? '<p class="data-note">Showing the latest 100 records per resource.</p>' : "") +
    (records.some(record => record.reviewState === "false_positive")
      ? '<p class="data-note">' + escapeHtml(qt("replay")) + '</p>' : "");
}
function renderAudit(data) {
  const rows = Array.isArray(data?.events) ? data.events : [];
  return toolHeader("Histórico administrativo","Eventos e decisões em ordem cronológica.") +
    (!rows.length ? '<p class="quiet-note">' + escapeHtml(t("Sem registros disponíveis.")) + '</p>' :
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>' + escapeHtml(t("Data")) + '</th><th>' +
      escapeHtml(t("Operação")) + '</th><th>' + escapeHtml(t("Resultado")) + '</th><th>' + escapeHtml(t("Detalhes")) +
      '</th></tr></thead><tbody>' + rows.map(row => '<tr><td>' +
      escapeHtml(formatDate(row.created_at,{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit"})) +
      '</td><td>' + escapeHtml(row.operation_type || "—") + '</td><td>' +
      escapeHtml(row.result || "—") + '</td><td>' + escapeHtml(row.reason || "—") + '</td></tr>').join("") +
      '</tbody></table></div>');
}
function renderPlans(data) {
  const rows = Array.isArray(data?.plans) ? data.plans : [];
  return toolHeader("Planos e catálogo","Consulta de planos, disponibilidade e condições publicadas.") +
    (!rows.length ? '<p class="quiet-note">' + escapeHtml(t("Sem registros disponíveis.")) + '</p>' :
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Plano</th><th>' + escapeHtml(t("Preço")) +
      '</th><th>' + escapeHtml(t("Periodicidade")) + '</th><th>' + escapeHtml(t("Estado")) + '</th></tr></thead><tbody>' +
      rows.map(row => {
        const cents = safeCount(row.price_cents);
        const price = cents === null ? "—" : row.currency === "BRL"
          ? "R$ " + (cents / 100).toLocaleString(locale,{minimumFractionDigits:2})
          : formatNumber(cents);
        return '<tr><td>' + escapeHtml(row.name || row.code || "—") + '</td><td>' +
      escapeHtml(price) +
      '</td><td>' + escapeHtml(row.billing_interval || row.billing_mode || "—") + '</td><td>' +
      '<span class="state-text" data-state="' + (row.is_active && row.is_purchasable ? "active" : "inactive") + '">' +
      escapeHtml(row.is_active && row.is_purchasable ? t("Ativo") : t("Inativo")) + '</span></td></tr>';
      }).join("") +
      '</tbody></table></div>');
}
function renderAreas(data) {
  const areas = Array.isArray(data?.areas) ? data.areas : [];
  const policies = Array.isArray(data?.capacityPolicies) ? data.capacityPolicies : [];
  return toolHeader("Áreas e capacidade","Estado operacional das áreas e políticas de capacidade.") +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>Área</th><th>' + escapeHtml(t("Estado")) +
    '</th><th>' + escapeHtml(t("Atualizado")) + '</th></tr></thead><tbody>' +
    (areas.length ? areas.map(row => '<tr><td>' + escapeHtml(row.display_name || row.system_code || "—") +
      '</td><td>' + escapeHtml(row.operational_state || row.status_message || "—") + '</td><td>' +
      escapeHtml(formatDate(row.updated_at,{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})) +
      '</td></tr>').join("") : '<tr><td colspan="3">' + escapeHtml(t("Sem registros disponíveis.")) + '</td></tr>') +
    '</tbody></table></div><div class="section-intro"><span class="section-kicker">POLÍTICAS DE CAPACIDADE</span></div>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>Escopo</th><th>' + escapeHtml(t("Estado")) +
    '</th><th>Alvo</th></tr></thead><tbody>' +
    (policies.length ? policies.map(row => '<tr><td>' + escapeHtml(row.scope_key || "—") + '</td><td>' +
      escapeHtml(row.enabled ? t("Ativo") : t("Inativo")) + '</td><td>' + escapeHtml(row.target_state || "—") +
      '</td></tr>').join("") : '<tr><td colspan="3">' + escapeHtml(t("Sem registros disponíveis.")) + '</td></tr>') +
    '</tbody></table></div>';
}
function setActiveNav(view) {
  document.querySelectorAll(".sidebar-entry[data-view]:not(#folders-toggle)").forEach(button => {
    const active = button.dataset.view === view;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
}
function setViewHeader(view) {
  const meta = VIEW_META[view] || VIEW_META.overview;
  dashboardTitle.textContent = t(meta.title);
  dashboardSubtitle.textContent = t(meta.subtitle);
  contextLabel.textContent = meta.eyebrow;
  setActiveNav(view);
  updateDashboardPath();
}
function animateRender(markup, direction = 1) {
  dashboardContent.style.setProperty("--view-direction", (direction >= 0 ? 1 : -1) * 12 + "px");
  dashboardContent.classList.remove("is-entering");
  dashboardContent.innerHTML = markup;
  dashboardContent.setAttribute("aria-busy","false");
  void dashboardContent.offsetWidth;
  dashboardContent.classList.add("is-entering");
}
async function loadMetrics(force = false) {
  if (!force && metricsCache && Date.now() - metricsCacheAt < 30000) return metricsCache;
  if (metricsInFlight) return metricsInFlight;
  metricsInFlight = api("/admin/metrics", { headers: { "Accept": "application/json" }, cache: "no-store" })
    .then(data => {
      if (!data || data.ok !== true || typeof data.available !== "boolean" || typeof data.status !== "string") throw new Error(t("A leitura não está disponível no momento."));
      metricsCache = data;
      metricsCacheAt = Date.now();
      updateHeader(data);
      return data;
    }).finally(() => { metricsInFlight = null; });
  return metricsInFlight;
}
async function loadOverview(force = false) {
  if (!force && overviewCache && Date.now() - overviewCacheAt < 60000) return overviewCache;
  if (overviewInFlight) return overviewInFlight;
  overviewInFlight = api("/admin/overview", { headers: { "Accept": "application/json" }, cache: "no-store" })
    .then(data => {
      if (!data || data.ok !== true || typeof data.available !== "boolean" || typeof data.status !== "string" || typeof data.platformStatus !== "string" || typeof data.financeStatus !== "string") throw new Error(t("A leitura não está disponível no momento."));
      overviewCache = data;
      overviewCacheAt = Date.now();
      return data;
    }).finally(() => { overviewInFlight = null; });
  return overviewInFlight;
}
async function loadView(view, direction = 1, force = false) {
  activeView = view;
  activeTool = "";
  activeDirection = direction;
  setViewHeader(view);
  setDashboardMessage("");
  dashboardContent.setAttribute("aria-busy","true");
  animateRender('<div class="section-intro"><span class="section-kicker">OBSIDIAN / LEITURA</span></div><div class="loading-line"></div><div class="loading-line"></div><div class="loading-line"></div>', direction);
  try {
    if (view === "overview") {
      const metrics = await loadMetrics(force);
      if (activeView !== view) return;
      animateRender(renderOverview(metrics), direction);
    } else if (view === "monitoring") {
      const results = await Promise.allSettled([loadMetrics(force), loadOverview(force)]);
      if (activeView !== view) return;
      const metrics = results[0].status === "fulfilled" ? results[0].value : null;
      const overview = results[1].status === "fulfilled" ? results[1].value : null;
      updateHeader(metrics);
      if (!metrics && !overview) throw results[0].reason || results[1].reason;
      animateRender(renderMonitoring(metrics, overview), direction);
    } else {
      animateRender(renderSettingsHome(), direction);
    }
  } catch (error) {
    if (activeView !== view) return;
    const message = requestErrorMessage(error,"Não foi possível atualizar os indicadores.");
    setDashboardMessage(message, "error");
    animateRender('<p class="quiet-note">' + escapeHtml(message) + '</p>', direction);
    if (error?.status === 401) {
      dashboardLayout.hidden = true;
      sidebar.hidden = true; closeSidebar();
      window.location.replace("https://southstabr.github.io/");
    }
  }
}
async function loadTool(tool) {
  activeView = "settings";
  activeTool = tool;
  setViewHeader("settings");
  setDashboardMessage("");
  dashboardContent.setAttribute("aria-busy","true");
  animateRender('<div class="loading-line"></div><div class="loading-line"></div><div class="loading-line"></div>', 1);
  try {
    let data;
    if (tool === "contests") {
      if (contestCache && contestCacheStatus===contestStatusFilter && Date.now() - contestCacheAt < 30000) data = contestCache;
      else {
        data = await api("/admin/contests?status=" + encodeURIComponent(contestStatusFilter), { headers: { "Accept": "application/json" }, cache: "no-store" });
        contestCache = data; contestCacheAt = Date.now(); contestCacheStatus = contestStatusFilter;
      }
      if (activeTool !== tool) return;
      const items = Array.isArray(data?.contests) ? data.contests : [];
      selectedContests = new Map([...selectedContests].filter(([key]) => items.some(item => contestKey(item) === key)));
      animateRender(renderContestQueue(data), 1);
    } else if (tool === "quarantine") {
      const resourceKeys = ["finance_d1","obsidian_metrics_d1","neon_directory","neon_accounts_a","neon_accounts_b","neon_accounts_c","core_ingress","studio_policy"];
      const settled = await Promise.allSettled(resourceKeys.map(async resourceKey => ({
        resourceKey,
        ...(await api("/admin/security/quarantine?resourceKey=" + encodeURIComponent(resourceKey) + "&limit=100", {
          headers: { "Accept": "application/json" }, cache: "no-store"
        }))
      })));
      const records = [];
      const unavailable = [];
      for (let index = 0; index < settled.length; index++) {
        const item = settled[index];
        if (item.status === "fulfilled") records.push(...(Array.isArray(item.value.records) ? item.value.records : []));
        else unavailable.push(resourceKeys[index]);
      }
      data = { records: records.sort((a,b) => Number(b.occurredAt || 0) - Number(a.occurredAt || 0)), unavailable };
      if (activeTool === tool) animateRender(renderQuarantine(data), 1);
    } else if (tool === "audit") {
      data = await api("/admin/audit", { headers: { "Accept": "application/json" }, cache: "no-store" });
      if (activeTool === tool) animateRender(renderAudit(data), 1);
    } else if (tool === "plans") {
      data = await api("/admin/plans", { headers: { "Accept": "application/json" }, cache: "no-store" });
      if (activeTool === tool) animateRender(renderPlans(data), 1);
    } else if (tool === "areas") {
      data = await api("/admin/areas", { headers: { "Accept": "application/json" }, cache: "no-store" });
      if (activeTool === tool) animateRender(renderAreas(data), 1);
    }
  } catch (error) {
    if (error?.status === 401) {
      dashboardLayout.hidden = true;
      sidebar.hidden = true; closeSidebar();
      window.location.replace("https://southstabr.github.io/");
      return;
    }
    if (activeTool !== tool) return;
    const message = requestErrorMessage(error,"Não foi possível carregar esta ferramenta.");
    setDashboardMessage(message, "error");
    animateRender(toolHeader(tool === "contests" ? "Fila de contestações" : tool === "audit" ? "Histórico administrativo" : tool === "plans" ? "Planos e catálogo" : "Áreas e capacidade", "Sem descrição adicional.") +
      '<p class="quiet-note">' + escapeHtml(message) + '</p>', 1);
  }
}
function renderAlerts() {
  const alerts = buildAlerts(metricsCache, overviewCache);
  if (!metricsCache && !overviewCache) {
    alertsContent.innerHTML = '<p class="quiet-note">' + escapeHtml(t("Não há dados suficientes para confirmar o estado dos alertas.")) + '</p>';
    alertDot.hidden = true;
    return;
  }
  alertDot.hidden = alerts.length === 0;
  alertsContent.innerHTML = alerts.length
    ? alerts.map(alert => '<div class="alert-row" data-severity="' + alert.severity + '"><i aria-hidden="true"></i><div><strong>' +
      escapeHtml(alert.title) + '</strong><p>' + escapeHtml(alert.detail) + '</p></div></div>').join("")
    : '<p class="quiet-note">' + escapeHtml(t("Nenhum alerta ativo nesta leitura.")) + '</p>';
}
function openAlerts(open) {
  alertsPanel.hidden = !open;
  alertsToggle.setAttribute("aria-expanded",String(open));
  if (open) {
    renderAlerts();
    void Promise.allSettled([loadMetrics(),loadOverview()]).then(() => {
      if (!alertsPanel.hidden) renderAlerts();
    });
  }
}
function refreshCartDock() {
  const oldDock = dashboardContent.querySelector(".cart-dock");
  if (oldDock) oldDock.remove();
  const list = dashboardContent.querySelector(".queue-list");
  if (list && selectedContests.size) list.insertAdjacentHTML("afterend",renderCartDock());
}
dashboardContent.addEventListener("click", event => {
  const toolButton = event.target.closest("[data-tool]");
  if (toolButton) { setSelectedArchiveTool(toolButton.dataset.tool); void loadTool(toolButton.dataset.tool); return; }
  const contestFilter = event.target.closest("[data-contest-status]");
  if (contestFilter) {
    const nextStatus = contestFilter.dataset.contestStatus || "pending";
    if (["pending","accepted","rejected","withdrawn","all"].includes(nextStatus) && nextStatus!==contestStatusFilter) {
      contestStatusFilter = nextStatus;
      contestCache = null;
      contestCacheStatus = "";
      void loadTool("contests");
    }
    return;
  }
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "back-tools") { activeTool = ""; animateRender(renderSettingsHome(),-1); }
  if (action === "review-cart") { activeTool = "cart"; animateRender(renderCartReview(),1); }
  if (action === "clear-cart") { selectedContests.clear(); activeTool = "contests"; void loadTool("contests"); }
  if (action === "submit-contest-opinion") {
    const button = event.target.closest('[data-action="submit-contest-opinion"]');
    const key = button?.dataset.contestKey || "";
    const item = selectedContests.get(key);
    const caseNode = button?.closest("[data-contest-case]");
    const textarea = caseNode?.querySelector("[data-contest-proposal]");
    const proposal = String(textarea?.value || "").trim();
    const lines = proposal.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const decision = button?.dataset.decision || "";
    if (!button || button.disabled || !item || !["support_customer","reject_customer"].includes(decision)) return;
    if (proposal.length < 100 || lines.length < 10) {
      setDashboardMessage(t("O parecer precisa ter pelo menos dez linhas preenchidas e cem caracteres."), "error");
      textarea?.focus();
      return;
    }
    if (decision === "support_customer" &&
        (!item.occurrence_id || !item.source_session_event_id ||
         !proposal.includes(item.occurrence_id) || !proposal.includes(item.source_session_event_id))) {
      setDashboardMessage(t("A proposta favorável precisa citar o ID exato da ocorrência e o ID do evento de origem."), "error");
      textarea?.focus();
      return;
    }
    button.disabled = true;
    void (async () => {
      try {
        const result = await api("/admin/contests/review", {
          method: "POST",
          body: JSON.stringify({
            contestId: item.id,
            shardId: item.shardId,
            decision,
            proposal
          })
        });
        if (result?.ok !== true || result?.contest?.id !== item.id) {
          throw new Error(t("O servidor não confirmou o registro do parecer."));
        }
        selectedContests.delete(key);
        contestCache = null;
        setDashboardMessage(
          decision === "support_customer"
            ? t("Parecer enviado. O Obsidian fará a reavaliação independente.")
            : t("Contestação rejeitada e decisão administrativa registrada."),
          "success"
        );
        activeTool = "contests";
        await loadTool("contests", 1, true);
      } catch (error) {
        if (error?.status === 401) {
          window.location.replace("https://southstabr.github.io/");
          return;
        }
        setDashboardMessage(requestErrorMessage(error,t("O parecer não pôde ser registrado.")), "error");
      } finally {
        button.disabled = false;
      }
    })();
    return;
  }
  if (action === "review-quarantine") {
    const button = event.target.closest('[data-action="review-quarantine"]');
    if (!button || button.disabled) return;
    button.disabled = true;
    void (async () => {
      try {
        const result = await api("/admin/security/quarantine/review", {
          method: "POST",
          body: JSON.stringify({
            resourceKey: button.dataset.resourceKey,
            requestId: button.dataset.requestId,
            decision: button.dataset.decision
          })
        });
        if (result?.ok !== true || result?.reviewed !== true || result?.replay !== "not_performed") {
          throw new Error("The server did not confirm a safe quarantine review.");
        }
        setDashboardMessage(qt("saved"), "success");
        await loadTool("quarantine");
      } catch (error) {
        if (error?.status === 401) {
          window.location.replace("https://southstabr.github.io/");
          return;
        }
        setDashboardMessage(requestErrorMessage(error,"The quarantine review could not be recorded."), "error");
      } finally {
        button.disabled = false;
      }
    })();
    return;
  }
});
dashboardContent.addEventListener("change", event => {
  const checkbox = event.target.closest(".contest-select");
  if (!checkbox) return;
  const key = checkbox.dataset.contestKey;
  const item = (contestCache?.contests || []).find(entry => contestKey(entry) === key);
  if (!item) { checkbox.checked = false; return; }
  if (checkbox.checked) selectedContests.set(key,item);
  else selectedContests.delete(key);
  refreshCartDock();
});
sidebar.addEventListener("click",event=>{
  const folderTrigger=event.target.closest("[data-folder-toggle]");
  if(folderTrigger){
    const key=folderTrigger.dataset.folderToggle;
    const panel=[...sidebar.querySelectorAll("[data-folder-content]")].find(item=>item.dataset.folderContent===key);
    const expanded=folderTrigger.getAttribute("aria-expanded")==="true";
    folderTrigger.setAttribute("aria-expanded",String(!expanded));
    if(panel)panel.hidden=expanded;
    if(!expanded)expandConsoleFolder(key.split("/").slice(0,-1).join("/"));
    setConsoleDirectory(key);
    return;
  }
  const fileButton=event.target.closest("[data-file]");
  if(fileButton) updateConsoleSelection(fileButton.dataset.file);
});
consoleRun?.addEventListener("click",()=>void runSelectedConsoleFile());
returnConsole?.addEventListener("click",()=>setConsolePane("editor"));
consoleMobileTabs?.addEventListener("click",event=>{
  const button=event.target.closest("[data-console-pane]");
  if(button)setConsolePane(button.dataset.consolePane);
});
consoleMobileTabs?.addEventListener("keydown",event=>{
  if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
  const tabs=[...consoleMobileTabs.querySelectorAll("[data-console-pane]")];
  const current=tabs.indexOf(document.activeElement);
  const next=event.key==="Home"?0:event.key==="End"?tabs.length-1:
    (current+(event.key==="ArrowRight"?1:-1)+tabs.length)%tabs.length;
  event.preventDefault();
  setConsolePane(tabs[next].dataset.consolePane);
  tabs[next].focus();
});

obsidianEditor?.addEventListener("input",renderScriptEditor);
obsidianEditor?.addEventListener("focus",()=>{renderScriptSuggestions();});

obsidianEditor?.addEventListener("click",updateEditorCursor);
obsidianEditor?.addEventListener("keyup",updateEditorCursor);
obsidianEditor?.addEventListener("scroll",()=>{
  if(scriptEditorHighlight){scriptEditorHighlight.scrollTop=obsidianEditor.scrollTop;scriptEditorHighlight.scrollLeft=obsidianEditor.scrollLeft;}
  if(scriptEditorGutter)scriptEditorGutter.scrollTop=obsidianEditor.scrollTop;
});
obsidianEditor?.addEventListener("keydown",event=>{
  if(event.key==="Tab"){
    const first=scriptSuggestions?.querySelector("[data-completion]");
    if(first){event.preventDefault();applyScriptCompletion(first.dataset.completion);}
  }
  if((event.ctrlKey||event.metaKey)&&event.key==="Enter"){
    event.preventDefault();
    void runSelectedConsoleFile();
  }
});
scriptSuggestions?.addEventListener("click",event=>{
  const item=event.target.closest("[data-completion]");
  if(item)applyScriptCompletion(item.dataset.completion);
});
consoleClearOutput?.addEventListener("click",clearConsoleOutput);
consoleProblems?.setAttribute("hidden","");
const terminalTabButtons=[...document.querySelectorAll("[data-terminal-tab]")];
terminalTabButtons.forEach(button=>{
  button.addEventListener("click",()=>setTerminalTab(button.dataset.terminalTab));
  button.addEventListener("keydown",event=>{
    if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
    const current=terminalTabButtons.indexOf(document.activeElement);
    const next=event.key==="Home"?0:event.key==="End"?terminalTabButtons.length-1:
      (current+(event.key==="ArrowRight"?1:-1)+terminalTabButtons.length)%terminalTabButtons.length;
    event.preventDefault();
    setTerminalTab(terminalTabButtons[next].dataset.terminalTab);
    terminalTabButtons[next].focus();
  });
});
setConsolePane("explorer");
renderScriptEditor();


accountToggle.addEventListener("click",()=>{const expanded=accountToggle.getAttribute("aria-expanded")==="true";accountToggle.setAttribute("aria-expanded",String(!expanded));accountActions.hidden=expanded;accountToggle.closest(".account-drawer")?.classList.toggle("is-expanded",!expanded);if(!expanded)accountConfirm.hidden=true;});
accountDelete.addEventListener("click",()=>{accountActions.hidden=true;accountToggle.setAttribute("aria-expanded","false");accountToggle.closest(".account-drawer")?.classList.remove("is-expanded");accountConfirm.hidden=false;accountConfirmLogout.focus();});
accountCancel.addEventListener("click",()=>{accountConfirm.hidden=true;accountToggle.focus();});
function openSidebar() {
  if (sidebar.hidden) return;
  setConsolePane("explorer");
}
function closeSidebar() {
  const restoreFocus = sidebar.contains(document.activeElement);
  setConsolePane("editor");
  if (restoreFocus) obsidianEditor?.focus();
}
sidebarClose?.addEventListener("click",closeSidebar);
sidebarBackdrop?.addEventListener("click",closeSidebar);
document.addEventListener("keydown",event => {
  if (event.key === "Escape" && activeConsolePane === "explorer") {
    closeSidebar();
  }
});
alertsToggle.addEventListener("click",() => openAlerts(alertsPanel.hidden));
alertsClose.addEventListener("click",() => openAlerts(false));
document.addEventListener("click",event => {
  if (!alertsPanel.hidden && !alertsPanel.contains(event.target) && !alertsToggle.contains(event.target)) openAlerts(false);
});
async function endAdministratorSession(){if(accountConfirmLogout.disabled)return;accountConfirmLogout.disabled=true;accountConfirmLogout.setAttribute("aria-busy","true");try{const result=await api("/admin/auth/logout",{method:"POST"});if(result?.ok!==true)throw new Error("O servidor não confirmou o encerramento da sessão.");dashboardLayout.hidden=true;sidebar.hidden=true;closeSidebar();window.location.replace("https://southstabr.github.io/");}catch(error){accountConfirm.hidden=true;setDashboardMessage(error.message||"Não foi possível confirmar o encerramento da sessão. Ela pode continuar ativa.","error");}finally{accountConfirmLogout.disabled=false;accountConfirmLogout.removeAttribute("aria-busy");}}
accountConfirmLogout.addEventListener("click",()=>void endAdministratorSession());
async function refreshActiveView() {
  if (refreshing || document.visibilityState === "hidden" || dashboardLayout.hidden || consolePreviewPane?.hidden) return;
  if (activeView === "settings" && activeTool === "contests") {
    refreshing = true;
    try {
      contestCache = null;
      contestCacheAt = 0;
      contestCacheStatus = "";
      await loadTool("contests");
    } finally {
      refreshing = false;
    }
    return;
  }
  if (activeView !== "overview" && activeView !== "monitoring") return;
  refreshing = true;
  try {
    metricsCache = null;
    metricsCacheAt = 0;
    const metrics = await loadMetrics(true);
    if (activeView === "overview") animateRender(renderOverview(metrics),1);
    else {
      overviewCache = null;
      overviewCacheAt = 0;
      const overview = await loadOverview(true);
      if (activeView === "monitoring") animateRender(renderMonitoring(metrics,overview),1);
    }
    renderAlerts();
    setDashboardMessage("");
  } catch (error) {
    if (error?.status === 401) {
      dashboardLayout.hidden = true;
      sidebar.hidden = true; closeSidebar();
      window.location.replace("https://southstabr.github.io/");
      return;
    }
    setDashboardMessage(requestErrorMessage(error,"Não foi possível atualizar os indicadores."),"error");
  } finally {
    refreshing = false;
  }
}
window.addEventListener("southstar:languagechange",event => {
  const next = event.detail?.language;
  if (!COPY[next] || next === locale) return;
  locale = next;
  if (editorLanguage) editorLanguage.textContent = locale.toUpperCase();
  updateConsoleSelection(selectedConsoleFile);
  setViewHeader(activeView);
  renderConsoleHistory();
  if (!alertsPanel.hidden) renderAlerts();
  if (activeView === "settings" && activeTool) {
    if (activeTool === "cart") animateRender(renderCartReview(),1);
    else void loadTool(activeTool);
  } else {
    void loadView(activeView,1,false);
  }
});
document.addEventListener("visibilitychange",() => {
  if (document.visibilityState === "visible" && !dashboardLayout.hidden) {
    void verifyAdminSession().then(valid => {
      if (valid) void refreshActiveView();
    });
  }
});
window.addEventListener("pagehide",() => { if (refreshTimer) clearInterval(refreshTimer); });
function renderAdminAccessError(error) {
  const retryLabels = { "pt-BR": "Tentar novamente", "es-AR": "Volver a intentar", "en-CA": "Try again" };
  const detail = isCapacityDenial(error)
    ? requestErrorMessage(error, "A sessão administrativa não pôde ser confirmada.")
    : t("O painel permanece bloqueado até a autenticação ser confirmada.");
  const panel = document.createElement("div");
  panel.className = "access-error__panel";

  const identity = document.createElement("div");
  identity.className = "access-error__identity";
  identity.textContent = "SOUTHSTABR CONTROL";
  const mark = document.createElement("span");
  mark.className = "access-error__mark";
  mark.setAttribute("aria-hidden", "true");
  mark.innerHTML = '<svg viewBox="0 0 48 48" fill="none"><path d="M24 4.5 39.5 13.4v17.2L24 39.5 8.5 30.6V13.4L24 4.5Z" stroke="currentColor" stroke-width="1.4"/><path d="M24 14v11m0 6v.2" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="24" cy="24" r="18.5" stroke="currentColor" stroke-opacity=".25"/></svg>';

  const eyebrow = document.createElement("span");
  eyebrow.className = "access-error__eyebrow";
  eyebrow.textContent = t("Estado não confirmado");
  const heading = document.createElement("h1");
  heading.textContent = t("A sessão administrativa não pôde ser confirmada.");
  const description = document.createElement("p");
  description.className = "access-error__description";
  description.textContent = detail;
  const assurance = document.createElement("div");
  assurance.className = "access-error__assurance";
  const assuranceMark = document.createElement("span");
  assuranceMark.setAttribute("aria-hidden","true");
  assuranceMark.textContent = "✓";
  const assuranceCopy = document.createElement("div");
  const assuranceTitle = document.createElement("strong");
  assuranceTitle.textContent = locale === "en-CA"
    ? "Access remains protected"
    : locale === "es-AR" ? "El acceso sigue protegido" : "O acesso continua protegido";
  const assuranceDetail = document.createElement("p");
  assuranceDetail.textContent = locale === "en-CA"
    ? "The workspace is locked until the administrator session can be confirmed."
    : locale === "es-AR"
      ? "El espacio de trabajo permanece bloqueado hasta confirmar la sesión administrativa."
      : "O espaço de trabalho permanece bloqueado até a confirmação da sessão administrativa.";
  assuranceCopy.append(assuranceTitle,assuranceDetail);
  assurance.append(assuranceMark,assuranceCopy);
  const actions = document.createElement("div");
  actions.className = "access-error__actions";
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "access-error__retry";
  retry.textContent = retryLabels[locale] || retryLabels["pt-BR"];
  retry.addEventListener("click", () => void start());
  const note = document.createElement("p");
  note.className = "access-error__note";
  note.textContent = locale === "en-CA"
    ? "Access will remain locked until Obsidian confirms the administrator session."
    : locale === "es-AR"
      ? "El acceso seguirá bloqueado hasta que Obsidian confirme la sesión administrativa."
      : "O acesso continuará bloqueado até o Obsidian confirmar a sessão administrativa.";
  actions.append(retry);
  panel.append(identity, mark, eyebrow, heading, description, assurance, actions, note);
  accessError.replaceChildren(panel);
  accessError.hidden = false;
  accessError.setAttribute("aria-label", t("A sessão administrativa não pôde ser confirmada."));
}

let startInProgress = false;
let sessionCheckInFlight = null;
function lockAdminWorkspace(error) {
  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = null;
  dashboardLayout.hidden = true;
  sidebar.hidden = true;
  sidebar.setAttribute("aria-hidden","true");
  closeSidebar();
  renderAdminAccessError(error);
}
async function verifyAdminSession() {
  if (sessionCheckInFlight) return sessionCheckInFlight;
  sessionCheckInFlight = (async () => {
    try {
      const result = await api("/admin/auth/me", {
        headers: { "Accept": "application/json" },
        cache: "no-store"
      });
      if (result?.ok === true && result.user?.role === "admin") return true;
      const error = Object.assign(new Error(t("A sessão administrativa não pôde ser confirmada.")), { status: 401 });
      lockAdminWorkspace(error);
      window.location.replace("https://southstabr.github.io/");
      return false;
    } catch (error) {
      lockAdminWorkspace(error);
      if (error?.status === 401 || error?.status === 403) {
        window.location.replace("https://southstabr.github.io/");
      }
      return false;
    }
  })().finally(() => { sessionCheckInFlight = null; });
  return sessionCheckInFlight;
}
async function start() {
  if (startInProgress) return;
  startInProgress = true;
  const retry = accessError.querySelector(".access-error__retry");
  if (retry) retry.disabled = true;
  try {
    const result = await api("/admin/auth/me", { cache: "no-store" });
    if (result?.ok === true && result.user?.role === "admin") {
      accessError.hidden = true;
      dashboardLayout.hidden = false;
      sidebar.hidden = false;
      sidebar.setAttribute("aria-hidden","false");
      dashboardContent.replaceChildren();
      updateConsoleSelection("main-script");
      setConsolePane("editor");
      if (refreshTimer) clearInterval(refreshTimer);
      refreshTimer = setInterval(() => {
        void verifyAdminSession().then(valid => {
          if (valid) void refreshActiveView();
        });
      },60000);
      return;
    }
    const error = Object.assign(new Error(t("A sessão administrativa não pôde ser confirmada.")), { status: 401 });
    lockAdminWorkspace(error);
    window.location.replace("https://southstabr.github.io/");
  } catch (error) {
    lockAdminWorkspace(error);
    if (error?.status === 401 || error?.status === 403) {
      window.location.replace("https://southstabr.github.io/");
    }
  } finally {
    startInProgress = false;
    const retryButton = accessError.querySelector(".access-error__retry");
    if (retryButton) retryButton.disabled = false;
    await window.__southstabrReleasePreloader?.();
  }
}
window.addEventListener("southstabr:availability-restored", () => {
  if (!accessError.hidden) {
    accessError.hidden = true;
    void start();
  } else if (!dashboardLayout.hidden) {
    void verifyAdminSession().then(valid => {
      if (valid) void refreshActiveView();
    });
  }
});
void start();