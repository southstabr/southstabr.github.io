import { coreRequest as api } from "../assets/js/shared/core-api.js?v=southstabr-core-api-v7";
import { initialiseLanguage, resolveInitialLanguage } from "../assets/js/shared/language-runtime.js?v=southstabr-first-paint-r2";
import { readSharedPreferences } from "../assets/js/shared/preferences-cookie.js?v=southstabr-cookie-preferences-v3";

const ADMIN_CATALOGS = {
  "pt-BR": "../assets/js/shared/language-catalog.pt-BR.js?v=southstabr-home-copy-r4",
  "es-AR": "../assets/js/shared/language-catalog.es-AR.js?v=southstabr-home-copy-r4",
  "en-CA": "../assets/js/shared/language-catalog.en-CA.js?v=southstabr-home-copy-r4"
};
let locale = resolveInitialLanguage(readSharedPreferences()?.language);
const initialModule = await import(ADMIN_CATALOGS[locale]);
const initialCatalog = initialModule.LANGUAGE_CATALOG[locale];

const COPY = {
  "pt-BR": {
    "Visão geral":"Visão geral","Monitoramento":"Monitoramento","Configurações":"Configurações",
    "Indicadores gerais da plataforma, apresentados a partir das leituras autorizadas pelo Obsidian.":"Indicadores gerais da plataforma, apresentados a partir das leituras autorizadas pelo Obsidian.",
    "Saúde da infraestrutura, atividade dos clientes e tendências agregadas.":"Saúde da infraestrutura, atividade dos clientes e tendências agregadas.",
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
    "Saúde da infraestrutura, atividade dos clientes e tendências agregadas.":"Estado de la infraestructura, actividad de clientes y tendencias agregadas.",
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
    "Saúde da infraestrutura, atividade dos clientes e tendências agregadas.":"Infrastructure health, customer activity and aggregated trends.",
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
const dashboardContent = document.querySelector("#dashboard-content");
const dashboardTitle = document.querySelector("#dashboard-title");
const dashboardSubtitle = document.querySelector("#dashboard-subtitle");
const contextLabel = document.querySelector("#context-label");
const dashboardMessage = document.querySelector("#dashboard-message");
const accessError = document.querySelector("#access-error");
const logoutButton = document.querySelector("#logout-button");
const bottomNav = document.querySelector("#bottom-nav");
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
  settings: { title: "Configurações", eyebrow: "CONFIGURAÇÕES", subtitle: "Ferramentas administrativas, solicitações e histórico de decisões." }
};
let activeView = "overview";
let activeTool = "";
let activeRange = "24h";
let activeClientRange = "30d";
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
let activeDirection = 1;
let lastMetricSignature = "";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[char]);
}
function safeCount(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}
function formatNumber(value) {
  const number = safeCount(value);
  return number === null ? "—" : new Intl.NumberFormat(locale).format(number);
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
function brailleDigits(value) {
  const patterns = { "0":"⠚", "1":"⠁", "2":"⠃", "3":"⠉", "4":"⠙", "5":"⠑", "6":"⠋", "7":"⠛", "8":"⠓", "9":"⠊" };
  const digits = String(safeCount(value) ?? "").replace(/\D/g, "");
  return digits ? "⠼" + [...digits].map(digit => patterns[digit] || "").join("") : "—";
}
function metricMarkup(label, value, detail, key, updated = false, partial = false, braille = false) {
  const numeric = safeCount(value);
  const display = numeric === null ? "—" : formatNumber(numeric);
  const brailleText = braille && numeric !== null ? brailleDigits(numeric) : "";
  return '<div class="metric" data-metric="' + escapeHtml(key || label) + '">' +
    '<span class="metric-label">' + escapeHtml(t(label)) + (partial ? '<em class="metric-partial">' + escapeHtml(t("Parcial")) + '</em>' : '') + '</span>' +
    '<strong class="metric-value' + (updated ? " is-updated" : "") + (braille ? " metric-value--braille" : " metric-value--standard") + '" aria-label="' + escapeHtml(t(label) + ": " + display) + '">' +
      (braille ? '<span class="braille-glyphs" aria-hidden="true">' + escapeHtml(brailleText || "—") + '</span>' : '') +
      '<span class="metric-latin' + (braille ? "" : " metric-latin--large") + '" aria-hidden="true">' + escapeHtml(display) + '</span>' +
    '</strong><small class="metric-detail">' + escapeHtml(t(detail)) + '</small></div>';
}
function requestErrorMessage(error, fallback) {
  if ([429,503,504].includes(Number(error?.status))) {
    return t("Obsidian temporariamente limitado. Nenhum dado foi liberado; a validação será retomada quando a capacidade estiver disponível.");
  }
  if ([401,403].includes(Number(error?.status))) {
    return t("A leitura foi negada ou não pôde ser validada pelo Obsidian. Nenhum dado foi exibido.");
  }
  return error?.message || t(fallback);
}
function setDashboardMessage(message, kind = "") {
  dashboardMessage.textContent = message || "";
  dashboardMessage.dataset.kind = kind;
  dashboardMessage.hidden = !message;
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
function disclosureState(data) {
  const level = String(data?.disclosure?.level || data?.access?.disclosure || "").toLowerCase();
  if (level === "none" || data?.disclosure?.allowed === false) return "blocked";
  if (level === "partial" || data?.disclosure?.partial === true) return "partial";
  const required = ["registeredUsers", "onlineUsers", "concurrentSessions", "activeOperations", "queuedOperations"];
  const present = required.filter(key => safeCount(data?.[key]) !== null).length;
  const historyPresent = Array.isArray(data?.history) && data.history.length > 0;
  const dailyPresent = Array.isArray(data?.dailyHistory) && data.dailyHistory.length > 0;
  return present === required.length && Array.isArray(data?.history) ? "full" :
    present > 0 || historyPresent || dailyPresent ? "partial" : "blocked";
}
function disclosureNote(data) {
  const state = disclosureState(data);
  if (state === "blocked") return '<p class="data-note">' + escapeHtml(t("A leitura foi negada ou não pôde ser validada pelo Obsidian. Nenhum dado foi exibido.")) + '</p>';
  if (state === "partial") {
    const withheld = Array.isArray(data?.disclosure?.withheldFields) ? data.disclosure.withheldFields : [];
    const suffix = withheld.length ? " " + t("Campos não disponibilizados") + ": " + withheld.map(escapeHtml).join(", ") + "." : "";
    return '<p class="data-note">' + escapeHtml(t("A resposta contém apenas parte dos campos esperados. Os campos ausentes permanecerão sem preenchimento.")) + suffix + '</p>';
  }
  return '<p class="data-note">' + escapeHtml(t("Dados agregados. Nenhum identificador individual é necessário nesta visualização.")) + '</p>';
}
function chartRows(data, range, key) {
  const rows = Array.isArray(data?.history) ? data.history : [];
  if (range === "24h") return rows.filter(row => row?.[key] !== null && row?.[key] !== undefined)
    .map(row => ({ at: row.sampled_at, value: Number(row[key]), partial: Boolean(row?.partialFields?.includes(key)) }))
    .filter(row => Number.isFinite(row.value) && row.value >= 0);
  const daily = Array.isArray(data?.dailyHistory) ? data.dailyHistory : [];
  const limit = range === "7d" ? 7 : 30;
  const dailyKey = key === "online_users" ? "peak_online_users" :
    key === "concurrent_sessions" ? "peak_concurrent_sessions" :
    key === "active_operations" ? "peak_active_operations" :
    key === "queued_operations" ? "peak_queued_operations" :
    key === "admitted_operations" ? "total_operations" :
    key === "new_profiles" ? "newProfiles" :
    key === "contests" ? "contests" :
    key === "penalties" ? "penalties" :
    key === "accepted_contests" ? "acceptedContests" :
    key === "rejected_contests" ? "rejectedContests" : null;
  if (!dailyKey) return [];
  return daily.slice(-limit).filter(row => row?.[dailyKey] !== null && row?.[dailyKey] !== undefined)
    .map(row => ({ at: row.day, value: Number(row[dailyKey]), partial: Array.isArray(row?.partialFields) && row.partialFields.includes(dailyKey) }))
    .filter(row => Number.isFinite(row.value) && row.value >= 0);
}
function chartMarkup(title, description, data, key, range, wide = false) {
  const rows = chartRows(data, range, key);
  const values = rows.length > 90 ? rows.filter((_, index) => index % Math.ceil(rows.length / 90) === 0 || index === rows.length - 1) : rows;
  const latest = values.length ? formatNumber(values[values.length - 1].value) : "—";
  const partial = values.some(row => row.partial) || data?.disclosure?.level === "partial" ||
    (Array.isArray(data?.history) && disclosureState(data) === "partial");
  const label = range === "24h" ? t("Últimas 24 horas") : range === "7d" ? t("7 dias") : t("30 dias");
  let plot = '<div class="chart-empty"><strong>' + escapeHtml(t("Sem histórico suficiente")) + '</strong><p>' +
    escapeHtml(t("O histórico será formado somente com leituras reais do Obsidian.")) + '</p></div>';
  if (values.length) {
    const width = 720, height = 142, left = 4, right = 716, top = 10, bottom = 126;
    const max = Math.max(1, ...values.map(row => row.value));
    const points = values.map((row, index) => {
      const x = values.length < 2 ? width / 2 : left + index * (right - left) / (values.length - 1);
      const y = bottom - (row.value / max) * (bottom - top);
      return { x, y };
    });
    const line = points.map((point, index) => (index ? "L" : "M") + point.x.toFixed(1) + " " + point.y.toFixed(1)).join(" ");
    const area = line + " L " + right + " " + bottom + " L " + left + " " + bottom + " Z";
    const grid = [38, 76, 114].map(y => '<line class="chart-gridline" x1="0" y1="' + y + '" x2="720" y2="' + y + '"/>').join("");
    const last = points[points.length - 1];
    plot = '<div class="chart-plot"><svg viewBox="0 0 720 142" preserveAspectRatio="none" role="img" aria-label="' +
      escapeHtml(t(title) + ", " + latest) + '">' + grid +
      '<path class="chart-area" d="' + area + '"/><path class="chart-line" d="' + line + '"/>' +
      '<circle class="chart-point" cx="' + last.x.toFixed(1) + '" cy="' + last.y.toFixed(1) + '" r="4.2"/></svg></div>' +
      '<div class="chart-axis"><span>' + escapeHtml(formatDate(values[0].at, range === "24h" ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "short" })) +
      '</span><span>' + escapeHtml(formatDate(values[Math.floor(values.length / 2)].at, range === "24h" ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "short" })) +
      '</span><span>' + escapeHtml(formatDate(values[values.length - 1].at, range === "24h" ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "short" })) + '</span></div>';
  }
  return '<section class="chart-section' + (wide ? " chart-section--wide" : "") + '">' +
    '<div class="chart-head"><div class="chart-head-copy"><span class="section-kicker">' + escapeHtml(label) +
    '</span>' + (partial ? '<span class="chart-partial">' + escapeHtml(t("Parcial")) + '</span>' : '') +
    '<h2>' + escapeHtml(t(title)) + '</h2><p>' + escapeHtml(t(description)) + '</p></div>' +
    '<div><strong class="chart-value">' + escapeHtml(latest) + '</strong><small class="chart-status">' +
    escapeHtml(values.length ? partial ? t("Parcial") : t("Atualizado") : t("Sem amostra")) + '</small></div></div>' + plot + '</section>';
}
function rangeControls() {
  return '<div class="range-switch" aria-label="Período">' +
    '<button type="button" data-range="24h" aria-pressed="' + (activeRange === "24h") + '">' + escapeHtml(t("Últimas 24 horas")) + '</button>' +
    '<button type="button" data-range="7d" aria-pressed="' + (activeRange === "7d") + '">' + escapeHtml(t("7 dias")) + '</button>' +
    '<button type="button" data-range="30d" aria-pressed="' + (activeRange === "30d") + '">' + escapeHtml(t("30 dias")) + '</button></div>';
}
function renderCharts(data, monitoring = false) {
  const history = Array.isArray(data?.history) ? data.history : [];
  const daily = Array.isArray(data?.dailyHistory) ? data.dailyHistory : [];
  const available = activeRange === "24h" ? history.length > 0 : daily.length > 0;
  const chartData = available ? data : { ...data, history: [], dailyHistory: [] };
  const rows = [
    chartMarkup("Presença online", "Pessoas distintas com sessão ativa.", chartData, "online_users", activeRange),
    chartMarkup("Concorrência de sessões", "Sessões válidas observadas pelo Obsidian.", chartData, "concurrent_sessions", activeRange),
    chartMarkup("Operações em andamento", "Operações admitidas e ainda em execução.", chartData, "active_operations", "24h"),
    chartMarkup("Pressão da fila", "Solicitações aguardando capacidade de execução.", chartData, "queued_operations", "24h"),
    chartMarkup("Operações admitidas", "Volume de solicitações admitidas pelo coordenador.", chartData, "admitted_operations", activeRange, true)
  ];
  return '<div class="section-intro"><span class="section-kicker">' + escapeHtml(t("Indicadores agregados")) + '</span>' +
    rangeControls() + '</div><div class="chart-grid">' + rows.join("") + '</div>';
}
function renderOverview(data) {
  if (data?.disclosure?.level === "none" || data?.disclosure?.allowed === false) {
    return '<div class="status-banner"><div class="status-banner-copy"><strong>' +
      escapeHtml(t("Dados retidos pelo Obsidian")) + '</strong><p>' +
      escapeHtml(t("A leitura foi negada ou não pôde ser validada pelo Obsidian. Nenhum dado foi exibido.")) +
      '</p></div><span class="severity-tag" data-severity="critical">' + escapeHtml(t("Leitura bloqueada")) + '</span></div>';
  }
  const hasHistoricalData = (Array.isArray(data?.history) && data.history.length > 0) ||
    (Array.isArray(data?.dailyHistory) && data.dailyHistory.length > 0);
  if (!data || (data.available !== true && !hasHistoricalData)) {
    return '<div class="section-intro"><span class="section-kicker">OBSIDIAN / TELEMETRIA</span><span class="read-state" data-state="partial">' +
      escapeHtml(t("Sem amostra")) + '</span></div><div class="status-banner"><div class="status-banner-copy"><strong>' +
      escapeHtml(t("A primeira amostra ainda não foi registrada.")) + '</strong><p>' +
      escapeHtml(t("O histórico será formado somente com leituras reais do Obsidian.")) + '</p></div><span class="severity-tag">' +
      escapeHtml(t("Aguardando leitura")) + '</span></div>';
  }
  if (disclosureState(data) === "blocked") {
    return '<div class="status-banner"><div class="status-banner-copy"><strong>' +
      escapeHtml(t("Dados retidos pelo Obsidian")) + '</strong><p>' +
      escapeHtml(t("A leitura foi negada ou não pôde ser validada pelo Obsidian. Nenhum dado foi exibido.")) +
      '</p></div><span class="severity-tag" data-severity="critical">' + escapeHtml(t("Leitura bloqueada")) + '</span></div>';
  }
  const fields = [
    ["Contas cadastradas", data.registeredUsers, "Perfis de clientes"],
    ["Usuários online", data.onlineUsers, "Presença online"],
    ["Sessões simultâneas", data.concurrentSessions, "Concorrência de sessões"],
    ["Operações em andamento", data.activeOperations, "Operações admitidas"],
    ["Operações na fila", data.queuedOperations, "Pressão da fila"],
    ["Pico de operações de dados", data.peakDataOperations, "Conexões observadas"]
  ];
  const signature = fields.map(item => safeCount(item[1]) ?? "x").join("|");
  const changed = signature !== lastMetricSignature;
  lastMetricSignature = signature;
  const partial = disclosureState(data) === "partial";
  const metrics = fields.map((item,index) => metricMarkup(item[0], item[1], item[2], item[0], changed, partial, index === 1 || index === 2)).join("");
  return '<div class="section-intro"><span class="section-kicker">OBSIDIAN / TELEMETRIA</span><span class="read-state" data-state="' +
    (partial ? "partial" : "full") + '">' + escapeHtml(t(partial ? "Leitura parcial" : "Leitura autorizada")) + '</span></div>' +
    '<section class="metric-grid" aria-label="Indicadores principais">' + metrics + '</section>' +
    '<div class="section-intro"><span class="section-kicker">SÉRIES / TEMPORALIDADE</span>' + rangeControls() + '</div>' +
    '<div class="chart-grid">' +
    chartMarkup("Presença online", "Pessoas distintas com sessão ativa.", data, "online_users", activeRange) +
    chartMarkup("Concorrência de sessões", "Sessões válidas observadas pelo Obsidian.", data, "concurrent_sessions", activeRange) +
    chartMarkup("Operações em andamento", "Operações admitidas e ainda em execução.", data, "active_operations", "24h") +
    chartMarkup("Pressão da fila", "Solicitações aguardando capacidade de execução.", data, "queued_operations", "24h") +
    chartMarkup("Operações admitidas", "Volume de solicitações admitidas pelo coordenador.", data, "admitted_operations", activeRange, true) +
    '</div>' + disclosureNote(data) + (changed ? '<span class="sr-only" aria-live="polite">' + escapeHtml(t("Atualizado")) + '</span>' : "");
}
function aggregateShard(databases, key) {
  const shards = Object.values(databases?.accounts || {});
  const values = shards.map(shard => safeCount(shard?.[key]));
  const known = values.filter(value => value !== null);
  return {
    value: known.length ? known.reduce((total,value) => total + value,0) : null,
    partial: known.length !== shards.length || !shards.length
  };
}
function mergeDailyTrends(overview) {
  const shards = Object.values(overview?.databases?.accounts || {});
  if (!shards.length) return [];
  const days = new Set();
  for (const shard of shards) {
    if (!Array.isArray(shard.dailyTrends)) continue;
    for (const row of shard.dailyTrends) {
      const day = String(row?.day || "").slice(0,10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(day)) days.add(day);
    }
  }
  const fields = ["newProfiles","contests","penalties","acceptedContests","rejectedContests"];
  return [...days].sort().map(day => {
    const rows = shards.map(shard => Array.isArray(shard.dailyTrends)
      ? shard.dailyTrends.find(row => String(row?.day || "").slice(0,10) === day)
      : null);
    const result = { day, partialFields: [] };
    for (const field of fields) {
      const values = rows.map(row => safeCount(row?.[field]));
      const known = values.filter(value => value !== null);
      result[field] = known.length ? known.reduce((total,value) => total + value,0) : null;
      if (known.length !== shards.length) result.partialFields.push(field);
    }
    return result;
  });
}
function clientRangeControls() {
  return '<div class="range-switch" aria-label="Período de clientes">' +
    '<button type="button" data-client-range="7d" aria-pressed="' + (activeClientRange === "7d") + '">' + escapeHtml(t("7 dias")) + '</button>' +
    '<button type="button" data-client-range="30d" aria-pressed="' + (activeClientRange === "30d") + '">' + escapeHtml(t("30 dias")) + '</button></div>';
}
function databaseRows(overview, metrics) {
  const directory = overview?.databases?.directory;
  const accounts = overview?.databases?.accounts || {};
  const rows = [
    { name: "DIRECTORY", state: directory?.state },
    { name: "ACCOUNTS A", state: accounts?.A?.state },
    { name: "ACCOUNTS B", state: accounts?.B?.state },
    { name: "ACCOUNTS C", state: accounts?.C?.state },
    { name: "D1 / FINANCE", state: overview?.databases?.financeD1?.state },
    { name: "D1 / TELEMETRIA", state: overview?.databases?.telemetryD1?.state }
  ];
  return rows;
}
function buildAlerts(metrics, overview) {
  const alerts = [];
  const state = String(metrics?.status || "").toLowerCase();
  if (["pressure","critical","unavailable"].includes(state)) {
    const title = state === "critical" ? t("Crítico") : state === "unavailable" ? t("Indisponível") : t("Pressão operacional");
    alerts.push({ severity: "critical", title, detail: t("A infraestrutura requer atenção.") });
  } else if (["attention","high_consumption","limited","temporarily_limited","degraded"].includes(state)) {
    const title = state === "high_consumption" ? t("Alto consumo") : state === "limited" || state === "temporarily_limited" ? t("Temporariamente limitado") : t("Atenção");
    alerts.push({ severity: "warning", title, detail: t("A infraestrutura requer atenção.") });
  }
  for (const db of databaseRows(overview, metrics)) {
    if (db.state === "unavailable") alerts.push({ severity: "critical", title: t("Falha de conexão") + " · " + db.name, detail: t("A leitura de um componente não foi confirmada.") });
  }
  return alerts;
}
function renderFlowLine() {
  return '<section class="flow-line" aria-label="Fluxo lógico de dados">' +
    '<div class="flow-stage"><span>01 / INTERFACE</span><strong>SOUTHSTABR CONTROL</strong></div>' +
    '<div class="flow-arrow" aria-hidden="true">↓</div>' +
    '<div class="flow-stage"><span>02 / TRANSPORTE</span><strong>CORE GATEWAY</strong></div>' +
    '<div class="flow-arrow" aria-hidden="true">↓</div>' +
    '<div class="flow-stage flow-stage--authority"><span>03 / AUTORIDADE ÚNICA</span><strong>OBSIDIAN</strong><small>Identidade · autorização · segurança · execução</small></div>' +
    '<div class="flow-arrow" aria-hidden="true">↓</div>' +
    '<div class="flow-stage"><span>04 / RECURSOS</span><strong>NEON + CLOUDFLARE D1</strong></div>' +
    '<p class="flow-note">' + escapeHtml(t("A interface não abre conexões com bancos. O Obsidian controla cada leitura e operação.")) + '</p>' +
    '</section>';
}
function renderMonitoring(metrics, overview) {
  if (metrics && disclosureState(metrics) === "blocked") metrics = null;
  if (overview && (overview.disclosure?.level === "none" || overview.disclosure?.allowed === false)) overview = null;
  const databases = databaseRows(overview, metrics);
  const confirmed = databases.filter(item => item.state === "connected").length;
  const unknown = databases.filter(item => !["connected","unavailable"].includes(item.state)).length;
  const unavailable = databases.length - confirmed - unknown;
  const healthState = String(metrics?.status || "").toLowerCase();
  const criticalHealth = ["pressure","critical","unavailable"].includes(healthState) || unavailable > 0;
  const warningHealth = ["attention","high_consumption","limited","temporarily_limited","degraded"].includes(healthState) ||
    unknown > 0 || (!healthState || healthState !== "normal");
  const overall = criticalHealth ? "critical" : warningHealth ? "warning" : "normal";
  const severity = overall === "critical" ? "critical" : overall === "warning" ? "warning" : "normal";
  const stateLabel = unavailable > 0 || healthState === "unavailable" ? t("Indisponível") :
    healthState === "critical" ? t("Crítico") : criticalHealth ? t("Sob pressão") : warningHealth ? t("Atenção") : t("Normal");
  const profiles = aggregateShard(overview?.databases, "customer_profiles");
  const activeAccounts = aggregateShard(overview?.databases, "active_customer_profiles");
  const subscriptions = aggregateShard(overview?.databases, "active_subscriptions");
  const contests = aggregateShard(overview?.databases, "pending_contests");
  const acceptedContests = aggregateShard(overview?.databases, "accepted_contests");
  const rejectedContests = aggregateShard(overview?.databases, "rejected_contests");
  const recentContests = aggregateShard(overview?.databases, "contests_30d");
  const occurrences = aggregateShard(overview?.databases, "occurrences");
  const penalties = aggregateShard(overview?.databases, "penalties_total");
  const openPenalties = aggregateShard(overview?.databases, "penalties_open");
  const dbMarkup = databases.map(item => {
    const state = item.state === "connected" ? "connected" : item.state === "unavailable" ? "unavailable" : "unknown";
    const label = state === "connected" ? t("Conexão confirmada") : state === "unavailable" ? t("Conexão indisponível") : state === "no-sample" ? t("Sem amostra") : t("Estado não informado");
    return '<div class="database-row" data-state="' + state + '"><div class="database-name"><i class="database-indicator" aria-hidden="true"></i><div><strong>' +
      escapeHtml(item.name) + '</strong><small>' + escapeHtml(t("Estado geral")) + '</small></div></div><span class="database-state">' +
      escapeHtml(label) + '</span></div>';
  }).join("");
  const aggregates = [
    ["Perfis de clientes", profiles, "Contas"],
    ["Perfis ativos", activeAccounts, "Contas"],
    ["Assinaturas ativas", subscriptions, "Assinaturas"],
    ["Contestações pendentes", contests, "Contestações"],
    ["Contestações aprovadas", acceptedContests, "Contestações"],
    ["Contestações rejeitadas", rejectedContests, "Contestações"],
    ["Contestações nos últimos 30 dias", recentContests, "Contestações"],
    ["Multas registradas", penalties, "Cobranças"],
    ["Multas em aberto", openPenalties, "Cobranças"],
    ["Ocorrências registradas", occurrences, "Ocorrências"]
  ];
  const clientTrends = { dailyHistory: mergeDailyTrends(overview) };
  const partialAggregates = aggregates.some(item => item[1].partial);
  const overviewPartial = !overview || overview?.disclosure?.level === "partial" || unknown > 0 || partialAggregates;
  const aggregateMarkup = aggregates.map(item => '<div class="aggregate"><span>' + escapeHtml(t(item[0])) +
    (item[1].partial ? '<em class="metric-partial">' + escapeHtml(t("Parcial")) + '</em>' : '') +
    '</span><strong>' + escapeHtml(formatNumber(item[1].value)) + '</strong><small>' + escapeHtml(t(item[2])) + '</small></div>').join("");
  return renderFlowLine() + '<div class="section-intro"><span class="section-kicker">INFRAESTRUTURA / ESTADO RESUMIDO</span><span class="read-state" data-state="' +
    (overviewPartial ? "partial" : "full") + '">' + escapeHtml(overviewPartial ? t("Leitura parcial") : t("Leitura autorizada")) + '</span></div>' +
    '<div class="status-banner"><div class="status-banner-copy"><strong>' + escapeHtml(stateLabel) +
    '</strong><p>' + escapeHtml(t("Conexões observadas")) + ": " + confirmed + "/" + databases.length +
    (unknown ? " · " + unknown + " " + escapeHtml(t("Estado não informado")) : "") + '</p></div><span class="severity-tag" data-severity="' +
    severity + '">' + escapeHtml(stateLabel) + '</span></div>' +
    '<div class="database-list">' + dbMarkup + '</div>' +
    '<div class="section-intro"><span class="section-kicker">CLIENTES / INDICADORES AGREGADOS</span></div>' +
    '<div class="aggregate-grid">' + aggregateMarkup + '</div>' +
    (partialAggregates ? '<p class="data-note">' + escapeHtml(t("Os totais parciais incluem somente os dados liberados pelo Obsidian.")) + '</p>' : '') +
    '<div class="section-intro"><span class="section-kicker">INCIDENTES / ALERTAS ATUAIS</span></div>' +
    renderIncidentList(buildAlerts(metrics, overview), metrics, overview) +
    '<div class="section-intro"><span class="section-kicker">CLIENTES / TENDÊNCIAS DIÁRIAS</span>' + clientRangeControls() + '</div>' +
    '<div class="chart-grid">' +
      chartMarkup("Novos perfis", "Novos perfis de cliente registrados.", clientTrends, "new_profiles", activeClientRange) +
      chartMarkup("Contestações por dia", "Solicitações de contestação recebidas.", clientTrends, "contests", activeClientRange) +
      chartMarkup("Multas por dia", "Multas registradas no período.", clientTrends, "penalties", activeClientRange) +
      chartMarkup("Decisões aprovadas por dia", "Decisões de contestações aprovadas.", clientTrends, "accepted_contests", activeClientRange) +
      chartMarkup("Decisões rejeitadas por dia", "Decisões de contestações rejeitadas.", clientTrends, "rejected_contests", activeClientRange) +
    '</div><div class="section-intro"><span class="section-kicker">INFRAESTRUTURA / TENDÊNCIAS OPERACIONAIS</span>' + rangeControls() + '</div>' +
    '<div class="chart-grid">' +
      chartMarkup("Presença online", "Pessoas distintas com sessão ativa.", metrics, "online_users", activeRange) +
      chartMarkup("Concorrência de sessões", "Sessões válidas observadas pelo Obsidian.", metrics, "concurrent_sessions", activeRange) +
      chartMarkup("Operações admitidas", "Volume de solicitações admitidas pelo coordenador.", metrics, "admitted_operations", activeRange, true) +
    '</div><p class="data-note">' + escapeHtml(t("Dados agregados. Nenhum identificador individual é necessário nesta visualização.")) + '</p>';
}
function buildIncidentTimeline(metrics) {
  const history = Array.isArray(metrics?.history) ? metrics.history : [];
  const events = [];
  let previous = null;
  for (const row of history) {
    const state = String(row?.status || "").toLowerCase();
    const critical = ["pressure","critical","unavailable"].includes(state);
    const warning = ["attention","high_consumption","limited","temporarily_limited","degraded"].includes(state);
    if (!(state === "normal" || critical || warning) || state === previous) continue;
    if (critical) {
      const title = state === "critical" ? t("Crítico") : state === "unavailable" ? t("Indisponível") : t("Pressão operacional");
      events.push({ severity:"critical", title, detail:t("A infraestrutura requer atenção."), at:row.sampled_at });
    } else if (warning) {
      const title = state === "high_consumption" ? t("Alto consumo") : state === "limited" || state === "temporarily_limited" ? t("Temporariamente limitado") : t("Atenção operacional");
      events.push({ severity:"warning", title, detail:t("A infraestrutura requer atenção."), at:row.sampled_at });
    } else if (previous && previous !== "normal") {
      events.push({ severity:"info", title:t("Sistema normalizado"), detail:t("Nenhum alerta ativo nesta leitura."), at:row.sampled_at });
    }
    previous = state;
  }
  return events.slice(-30).reverse();
}
function renderIncidentList(alerts, metrics, overview) {
  if (!metrics && !overview) return '<p class="quiet-note">' + escapeHtml(t("Não há dados suficientes para confirmar o estado dos alertas.")) + '</p>';
  const timeline = buildIncidentTimeline(metrics);
  const current = alerts.map(alert => ({ ...alert, at:metrics?.sampledAt || null }));
  const combined = [...current, ...timeline].filter((event,index,array) =>
    array.findIndex(candidate => candidate.title === event.title && candidate.at === event.at) === index
  ).sort((a,b) => new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime()).slice(0,30);
  if (!combined.length) return '<p class="quiet-note">' + escapeHtml(t("Nenhum alerta ativo nesta leitura.")) + '</p>';
  return '<div class="incident-list">' + combined.map(alert => '<div class="incident-row" data-severity="' + alert.severity +
    '"><i aria-hidden="true"></i><div><strong>' + escapeHtml(alert.title) + '</strong><p>' +
    escapeHtml(alert.detail) + '</p></div><time>' + escapeHtml(alert.at ? formatTime(alert.at) : "—") +
    '</time></div>').join("") + '</div>';
}
function renderSettingsHome() {
  const tools = [
    ["contests","Contestações","Fila de contestações","Revisar solicitações de contestação, sem executar decisões finais nesta interface.",'<path d="M5 3h10l4 4v14H5V3Zm9 1.8V8h3.2L14 4.8ZM8 12h8v1.6H8V12Zm0 3.5h8v1.6H8v-1.6Z"/>'],
    ["audit","Histórico administrativo","Histórico administrativo","Eventos e decisões em ordem cronológica.",'<path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 4v5.4l3.6 2.1-.9 1.5-4.5-2.7V6H13Z"/>'],
    ["plans","Planos e catálogo","Planos e catálogo","Consulta de planos, disponibilidade e condições publicadas.",'<path d="m12 2 9 5-9 5-9-5 9-5Zm-7.5 8.1L12 14.3l7.5-4.2L21 11l-9 5-9-5 1.5-.9Zm0 4L12 18.3l7.5-4.2L21 15l-9 5-9-5 1.5-.9Z"/>'],
    ["areas","Áreas e capacidade","Áreas e capacidade","Estado operacional das áreas e políticas de capacidade.",'<path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 3a7 7 0 0 1 6.9 6H5.1A7 7 0 0 1 12 5Zm0 14a7 7 0 0 1-6.9-6h13.8a7 7 0 0 1-6.9 6Zm0-7 3.8-3.8 1.4 1.4-5.2 5.2-2.7-2.7 1.4-1.4L12 12Z"/>']
  ];
  return '<div class="section-intro"><span class="section-kicker">' + escapeHtml(t("Ferramentas")) + '</span><span class="read-state">' +
    escapeHtml(t("Leitura autorizada")) + '</span></div><div class="tool-index">' +
    tools.map(item => '<button class="tool-entry" type="button" data-tool="' + item[0] + '">' +
      '<span class="tool-icon" aria-hidden="true"><svg viewBox="0 0 24 24">' + item[4] + '</svg></span><span><strong>' +
      escapeHtml(t(item[1])) + '</strong><small>' + escapeHtml(t(item[3])) + '</small></span><span class="tool-arrow" aria-hidden="true">›</span></button>').join("") +
    '</div><p class="data-note">' + escapeHtml(t("A interface não estima, completa ou inventa valores ausentes.")) + '</p>';
}
function toolHeader(title, description) {
  return '<header class="tool-header"><button class="back-button" type="button" data-action="back-tools" aria-label="' +
    escapeHtml(t("Voltar às ferramentas")) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 11H7.83l4.88-4.88L11.3 4.7 4 12l7.3 7.3 1.41-1.42L7.83 13H19v-2Z"/></svg></button>' +
    '<div><h2>' + escapeHtml(t(title)) + '</h2><p>' + escapeHtml(t(description)) + '</p></div></header>';
}
function contestKey(item) { return String(item?.shardId || "") + ":" + String(item?.id || ""); }
function renderContestQueue(data) {
  const items = Array.isArray(data?.contests) ? data.contests : [];
  if (!items.length) return toolHeader("Fila de contestações","Revisar solicitações de contestação, sem executar decisões finais nesta interface.") +
    '<p class="quiet-note">' + escapeHtml(t("Nenhuma solicitação pendente.")) + '</p>';
  const rows = items.map(item => {
    const key = contestKey(item);
    const checked = selectedContests.has(key);
    const account = item.account_display_name || item.account_username || t("Conta");
    const reason = item.reason || t("Sem descrição adicional.");
    const occurrence = item.occurrence_number ? "#" + item.occurrence_number : "—";
    const occurrenceType = item.occurrence_type || "—";
    const occurrenceState = item.occurrence_status || "—";
    return '<label class="queue-item"><input type="checkbox" class="contest-select" data-contest-key="' + escapeHtml(key) +
      '" ' + (checked ? "checked" : "") + ' aria-label="' + escapeHtml(t("Selecionar para o carrinho")) + '">' +
      '<span class="queue-item-main"><span class="queue-item-top"><strong>' + escapeHtml(account) + '</strong><time>' +
      escapeHtml(formatDate(item.submitted_at,{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})) +
      '</time></span><p>' + escapeHtml(reason) + '</p><span class="queue-meta"><span>' +
      escapeHtml(t("Solicitação")) + " " + escapeHtml(String(item.id || "").slice(0,8)) + '</span><span>' +
      escapeHtml(t("Ocorrência")) + " " + escapeHtml(occurrence) + '</span><span>' +
      escapeHtml(t("Tipo")) + " " + escapeHtml(occurrenceType) + '</span><span>' +
      escapeHtml(occurrenceState) + '</span><span>' + escapeHtml(t("Detectada em")) + " " +
      escapeHtml(formatDate(item.detected_at,{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})) + '</span></span></span></label>';
  }).join("");
  return toolHeader("Fila de contestações","Revisar solicitações de contestação, sem executar decisões finais nesta interface.") +
    '<div class="queue-list">' + rows + '</div>' + renderCartDock();
}
function renderCartDock() {
  if (!selectedContests.size) return "";
  return '<div class="cart-dock"><div><strong>' + selectedContests.size + " " + escapeHtml(t("item(ns) selecionado(s)")) +
    '</strong><small>' + escapeHtml(t("Revisar carrinho")) + '</small></div><button class="action-button" type="button" data-action="review-cart">' +
    escapeHtml(t("Revisar carrinho")) + '</button></div>';
}
function renderCartReview() {
  const items = [...selectedContests.values()];
  return toolHeader("Revisão do carrinho","Solicitações selecionadas") +
    '<div class="cart-review-list">' + items.map(item => '<div class="cart-review-item"><strong>' +
      escapeHtml(item.account_display_name || t("Conta")) + '</strong><p>' +
      escapeHtml(item.reason || t("Sem descrição adicional.")) + '</p><p class="queue-meta">' +
      escapeHtml(t("Solicitação")) + " " + escapeHtml(String(item.id || "").slice(0,8)) + " · " +
      escapeHtml(t("Ocorrência")) + " " + escapeHtml(item.occurrence_number ? "#" + item.occurrence_number : "—") + " · " +
      escapeHtml(t("Tipo")) + " " + escapeHtml(item.occurrence_type || "—") + " · " +
      escapeHtml(item.occurrence_status || "—") + '</p><p class="queue-meta">' +
      escapeHtml(t("Detectada em")) + " " + escapeHtml(formatDate(item.detected_at,{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})) + '</p></div>').join("") +
    '</div><div class="safety-notice"><strong>' + escapeHtml(t("Envio protegido ainda não disponível")) + '</strong><br>' +
    escapeHtml(t("O endpoint atual permite uma decisão final direta. Ele não será utilizado: o fluxo solicitado exige que o Obsidian receba a proposta, faça uma reavaliação independente e registre sua própria decisão.")) +
    '</div><p class="data-note">' + escapeHtml(t("Nenhum dado pessoal é necessário para esta etapa de preparação.")) + '</p>' +
    '<div class="section-intro"><button class="secondary-button" type="button" data-action="clear-cart">' + escapeHtml(t("Limpar seleção")) +
    '</button><button class="action-button" type="button" disabled aria-disabled="true">' + escapeHtml(t("Enviar para reavaliação")) + '</button></div>';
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
  document.querySelectorAll(".nav-item").forEach(button => {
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
      if (!data || data.ok !== true || typeof data.available !== "boolean") throw new Error(t("A leitura não está disponível no momento."));
      if (data.available && data.history !== undefined && !Array.isArray(data.history)) throw new Error(t("A resposta contém apenas parte dos campos esperados. Os campos ausentes permanecerão sem preenchimento."));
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
      if (!data || data.ok !== true || (!data.databases && !data.disclosure)) throw new Error(t("A leitura não está disponível no momento."));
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
      bottomNav.hidden = true;
      window.location.replace("/account/?mode=login&next=%2Fadmin%2F");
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
      if (contestCache && Date.now() - contestCacheAt < 30000) data = contestCache;
      else {
        data = await api("/admin/contests?status=pending", { headers: { "Accept": "application/json" }, cache: "no-store" });
        contestCache = data; contestCacheAt = Date.now();
      }
      if (activeTool !== tool) return;
      const items = Array.isArray(data?.contests) ? data.contests : [];
      selectedContests = new Map([...selectedContests].filter(([key]) => items.some(item => contestKey(item) === key)));
      animateRender(renderContestQueue(data), 1);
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
  const clientRangeButton = event.target.closest("[data-client-range]");
  if (clientRangeButton) {
    activeClientRange = clientRangeButton.dataset.clientRange || "30d";
    if (activeView === "monitoring") void Promise.allSettled([loadMetrics(),loadOverview()]).then(results => {
      if (activeView !== "monitoring") return;
      animateRender(renderMonitoring(results[0].status === "fulfilled" ? results[0].value : null,
        results[1].status === "fulfilled" ? results[1].value : null),1);
    });
    return;
  }
  const rangeButton = event.target.closest("[data-range]");
  if (rangeButton) {
    activeRange = rangeButton.dataset.range || "24h";
    if (activeView === "overview" && metricsCache) animateRender(renderOverview(metricsCache),1);
    else if (activeView === "monitoring") {
      void Promise.allSettled([loadMetrics(),loadOverview()]).then(results => {
        if (activeView !== "monitoring") return;
        animateRender(renderMonitoring(results[0].status === "fulfilled" ? results[0].value : null,
          results[1].status === "fulfilled" ? results[1].value : null),1);
      });
    }
    return;
  }
  const toolButton = event.target.closest("[data-tool]");
  if (toolButton) { void loadTool(toolButton.dataset.tool); return; }
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "back-tools") { activeTool = ""; animateRender(renderSettingsHome(),-1); }
  if (action === "review-cart") { activeTool = "cart"; animateRender(renderCartReview(),1); }
  if (action === "clear-cart") { selectedContests.clear(); activeTool = "contests"; void loadTool("contests"); }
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
document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    const next = button.dataset.view;
    if (!next || next === activeView) return;
    const order = ["overview","monitoring","settings"];
    void loadView(next,order.indexOf(next) > order.indexOf(activeView) ? 1 : -1);
  });
});
alertsToggle.addEventListener("click",() => openAlerts(alertsPanel.hidden));
alertsClose.addEventListener("click",() => openAlerts(false));
document.addEventListener("click",event => {
  if (!alertsPanel.hidden && !alertsPanel.contains(event.target) && !alertsToggle.contains(event.target)) openAlerts(false);
});
logoutButton.addEventListener("click", async () => {
  if (logoutButton.disabled) return;
  logoutButton.disabled = true;
  logoutButton.setAttribute("aria-busy","true");
  try {
    const result = await api("/admin/auth/logout",{method:"POST"});
    if (result?.ok !== true) throw new Error("The server did not confirm administrator sign-out.");
    logoutButton.hidden = true;
    dashboardLayout.hidden = true;
    bottomNav.hidden = true;
    window.location.replace("/account/?mode=login&next=%2Fadmin%2F");
  } catch (error) {
    setDashboardMessage(error.message || "Administrator sign-out could not be confirmed. The session may still be active.", "error");
  } finally {
    logoutButton.disabled = false;
    logoutButton.removeAttribute("aria-busy");
  }
});
async function refreshActiveView() {
  if (refreshing || document.visibilityState === "hidden" || dashboardLayout.hidden) return;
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
    setDashboardMessage(requestErrorMessage(error,"Não foi possível atualizar os indicadores."),"error");
  } finally {
    refreshing = false;
  }
}
window.addEventListener("southstar:languagechange",event => {
  const next = event.detail?.language;
  if (!COPY[next] || next === locale) return;
  locale = next;
  setViewHeader(activeView);
  if (!alertsPanel.hidden) renderAlerts();
  if (activeView === "settings" && activeTool) {
    if (activeTool === "cart") animateRender(renderCartReview(),1);
    else void loadTool(activeTool);
  } else {
    void loadView(activeView,1,false);
  }
});
document.addEventListener("visibilitychange",() => {
  if (document.visibilityState === "visible") void refreshActiveView();
});
window.addEventListener("pagehide",() => { if (refreshTimer) clearInterval(refreshTimer); });
async function start() {
  try {
    const result = await api("/admin/auth/me");
    if (result?.ok === true && result.user?.role === "admin") {
      dashboardLayout.hidden = false;
      bottomNav.hidden = false;
      logoutButton.hidden = false;
      dashboardContent.innerHTML = '<p class="quiet-note">' + escapeHtml(t("Carregando leitura autorizada…")) + '</p>';
      await loadView("overview",1,true);
      refreshTimer = setInterval(() => void refreshActiveView(),60000);
      return;
    }
    window.location.replace("/account/?mode=login&next=%2Fadmin%2F");
  } catch (error) {
    dashboardLayout.hidden = true;
    bottomNav.hidden = true;
    logoutButton.hidden = true;
    accessError.textContent = [429,503,504].includes(Number(error?.status))
      ? requestErrorMessage(error,"A sessão administrativa não pôde ser confirmada.")
      : t("A sessão administrativa não pôde ser confirmada.") + " " + t("O painel permanece bloqueado até a autenticação ser confirmada.");
    accessError.hidden = false;
  } finally {
    window.__southstabrReleasePreloader?.();
  }
}
void start();