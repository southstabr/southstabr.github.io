import {coreRequest as api} from "./core-api.js?v=southstabr-core-api-v12";

await window.SouthstarLanguage?.ready;

const locale=()=>{
 const value=String(document.documentElement.lang||"en-CA").toLowerCase();
 return value.startsWith("pt")?"pt-BR":value.startsWith("es")?"es-AR":"en-CA";
};
const copy={
 "en-CA":{
  individual:"INDIVIDUAL",family:"FAMILY",period:"/ 30 days",areaCount:n=>n+" areas",areas:"Areas",notImplemented:"not implemented yet",friends:"Friend requests and favourites included.",guests:n=>n+" invited guest places; paying owner excluded.",available:"Available for purchase",unavailable:"Not currently available for purchase",inactive:"Not currently offered",unavailablePage:"The live plan catalogue is temporarily unavailable. Plan prices and access are not being inferred from this page.",
  catalogue:"The plan names, prices, included areas, Family guest places, social features and purchase availability below are read from Southstabr Core when this page loads.",
  termsIntro:"These five current memberships are displayed from the live Southstabr Core catalogue. The listed prices and access areas are account entitlements, not marketing estimates.",
  checkout:"Stripe Checkout is used for any plan that Southstabr Core marks as available for purchase. Each paid membership provides a 30-day access period. Renewal is manual; the checkout does not authorise recurring charges or automatic renewal. Southstabr Core stores the Checkout Session, Payment Intent, amount, currency and payment status needed to reconcile the order. It does not store full card numbers or card security codes.",
  verification:"Each pending registration is linked to a unique order and Stripe Checkout Session. Access is activated only after Core verifies the signed Stripe payment event, the live-mode state, the expected plan, amount and currency. A browser return page, screenshot or payer message is not proof of payment.",
  provider:"Stripe is the hosted checkout provider for plans made available for purchase. Payment methods depend on the provider's live configuration and the relevant transaction. Pix is shown only when Stripe makes it available for that checkout. Southstabr does not initiate direct bank-account debits. Additional fees and penalties are separate payment requests.",
  profile:"A separate public profile identifier is generated for each account. An optional display name is stored separately from the login username. The public identifier can be shared for profile lookup, but it is not a password, session token or authentication credential. Plus and Premium individual memberships include friend requests and favourites. A friendship exists only after the recipient accepts; both accounts must have the eligible individual feature. Each person uses their own account and can have up to ten friends. Family guest invitations are separate and do not create friendships.",
  privacyCheckout:"Stripe provides hosted checkout for each plan that is currently marked purchasable in Southstabr Core. The provider receives payment credentials directly. Southstabr Core receives the Checkout Session, Payment Intent, plan, amount, currency, payment status and event references needed to reconcile the transaction. No full card number or card security code is stored by Southstabr.",
  privacyPaymentRecords:"The current catalogue, including prices, area entitlements, guest places and purchase availability, is fetched from Southstabr Core. All current plans are priced in Brazilian reais (BRL) and each paid membership provides 30 days of access. The page displays the current availability state; a plan can be purchased only when Core confirms it is active and purchasable.",
  privacyDetail:"Southstabr Core stores the provider identifiers and payment state needed to reconcile each transaction, but does not store full card numbers or card security codes. Additional fees or penalties, if enabled, are separate charge records and require provider-verified payment confirmation. Pix is available only when enabled by the payment provider; Southstabr does not initiate direct bank-account debits.",
  provider:"Stripe is the hosted checkout provider for plans made available for purchase. Payments are reconciled through signed provider events. Additional charge types are separate payment requests and are not created merely by viewing or selecting a plan. Southstabr does not initiate direct bank-account debits. Neon hosts the Southstabr Core account database and backend. GitHub Pages delivers the public website. Cloudflare D1 stores Finance records and encrypted recovery backups. Personal Dictionary content remains in the browser's local storage. Each provider processes information only as needed for its service under its own contractual and privacy terms."
 },
 "pt-BR":{
  individual:"INDIVIDUAL",family:"FAMÍLIA",period:"/ 30 dias",areaCount:n=>n+" áreas",areas:"Áreas",notImplemented:"ainda não implementada",friends:"Pedidos de amizade e favoritos incluídos.",guests:n=>n+" vagas para convidados; a pessoa titular pagante não entra nessa contagem.",available:"Disponível para contratação",unavailable:"Ainda indisponível para contratação",inactive:"Não oferecido no momento",unavailablePage:"O catálogo de planos está temporariamente indisponível. Preços e permissões não serão deduzidos desta página.",
  catalogue:"Os nomes, preços, áreas incluídas, vagas familiares, recursos sociais e disponibilidade para contratação abaixo são consultados no Southstabr Core quando esta página é carregada.",
  termsIntro:"Estes cinco planos atuais são exibidos a partir do catálogo ativo do Southstabr Core. Os preços e as áreas listados representam as permissões reais da conta, não estimativas de marketing.",
  checkout:"O Stripe Checkout é utilizado para qualquer plano que o Southstabr Core marque como disponível para contratação. Cada plano pago concede um período de acesso de 30 dias. A renovação é manual; o checkout não autoriza cobranças recorrentes nem renovação automática. O Southstabr Core armazena os identificadores da sessão de checkout, Payment Intent, valor, moeda e situação do pagamento necessários para conciliar o pedido. O sistema não armazena números completos de cartão nem códigos de segurança.",
  verification:"Cada cadastro pendente é vinculado a um pedido único e a uma sessão do Stripe Checkout. O acesso só é ativado depois que o Core confirma o evento de pagamento assinado, o modo de produção, o plano, o valor e a moeda esperados. Uma página de retorno, captura de tela ou mensagem do pagador não comprova o pagamento.",
  provider:"O Stripe é o provedor de checkout hospedado para os planos disponíveis para contratação. Os meios de pagamento dependem da configuração ativa do provedor e da transação. O Pix só é exibido quando o Stripe o disponibiliza para aquele checkout. O Southstabr não realiza débitos bancários diretos. Taxas e multas adicionais são solicitações de pagamento separadas.",
  profile:"Um identificador público separado é gerado para cada conta. Um nome de exibição opcional fica separado do nome de usuário de acesso. O identificador público pode ser compartilhado para localizar um perfil, mas não é senha, token de sessão nem credencial de autenticação. Os planos individuais Plus e Premium incluem pedidos de amizade e favoritos. A amizade só existe depois que a pessoa destinatária aceita; as duas contas precisam ter o recurso individual elegível. Cada pessoa usa a própria conta e pode ter até dez amigos. Convites familiares são independentes e não criam amizades.",
  privacyCheckout:"O Stripe oferece checkout hospedado para cada plano que esteja marcado como disponível para contratação no Southstabr Core. O provedor recebe diretamente os dados de pagamento. O Southstabr Core recebe os identificadores da sessão de checkout, Payment Intent, plano, valor, moeda, situação do pagamento e eventos necessários para reconciliar a transação. O Southstabr não armazena o número completo do cartão nem o código de segurança.",
  privacyPaymentRecords:"O catálogo atual, incluindo preços, áreas liberadas, vagas para convidados e disponibilidade de contratação, é consultado no Southstabr Core. Todos os planos atuais são cobrados em reais brasileiros (BRL), e cada plano pago concede 30 dias de acesso. A página mostra a disponibilidade atual; um plano só pode ser contratado quando o Core confirma que está ativo e disponível para venda.",
  privacyDetail:"O Southstabr Core armazena os identificadores do provedor e a situação do pagamento necessários para conciliar cada transação, mas não guarda números completos de cartão nem códigos de segurança. Taxas ou multas adicionais, se habilitadas, são registros de cobrança separados e exigem confirmação do pagamento pelo provedor. O Pix só fica disponível quando habilitado pelo provedor; o Southstabr não realiza débitos bancários diretos.",
  provider:"O Stripe é o provedor de checkout hospedado para os planos disponíveis para contratação. Os pagamentos são conciliados por eventos assinados do provedor. Cobranças adicionais são solicitações de pagamento separadas e não são criadas apenas por visualizar ou selecionar um plano. O Southstabr não inicia débitos bancários diretos. A Neon hospeda o banco de contas e o backend do Southstabr Core. O GitHub Pages entrega o site público. O Cloudflare D1 armazena os registros do Finance e os backups de recuperação criptografados. O conteúdo do Personal Dictionary permanece no armazenamento local do navegador. Cada provedor processa informações somente quando necessário para seu serviço, conforme seus próprios termos contratuais e de privacidade."
 },
 "es-AR":{
  individual:"INDIVIDUAL",family:"FAMILIA",period:"/ 30 días",areaCount:n=>n+" áreas",areas:"Áreas",notImplemented:"todavía no implementada",friends:"Solicitudes de amistad y favoritos incluidos.",guests:n=>n+" plazas para invitados; la persona titular que paga no se cuenta.",available:"Disponible para contratar",unavailable:"Todavía no disponible para contratar",inactive:"No se ofrece actualmente",unavailablePage:"El catálogo de planes no está disponible temporalmente. Esta página no deducirá precios ni permisos.",
  catalogue:"Los nombres, precios, áreas incluidas, plazas Familia, funciones sociales y disponibilidad para contratar se consultan en Southstabr Core al cargar esta página.",
  termsIntro:"Estos cinco planes actuales se muestran desde el catálogo activo de Southstabr Core. Los precios y las áreas enumerados representan los permisos reales de la cuenta, no estimaciones de marketing.",
  checkout:"Stripe Checkout se utiliza para cualquier plan que Southstabr Core marque como disponible para contratar. Cada plan pago ofrece un período de acceso de 30 días. La renovación es manual; el checkout no autoriza cargos recurrentes ni renovación automática. Southstabr Core almacena los identificadores de sesión de checkout, Payment Intent, importe, moneda y estado del pago necesarios para conciliar la operación. No almacena números completos de tarjeta ni códigos de seguridad.",
  verification:"Cada registro pendiente está vinculado a un pedido único y a una sesión de Stripe Checkout. El acceso se activa solo después de que Core verifica el evento de pago firmado, el modo real, el plan, el importe y la moneda esperados. Una página de retorno, captura de pantalla o mensaje del pagador no demuestra el pago.",
  provider:"Stripe es el proveedor de checkout alojado para los planes disponibles para contratar. Los medios de pago dependen de la configuración activa del proveedor y de la transacción. Pix solo se muestra cuando Stripe lo ofrece para ese checkout. Southstabr no inicia débitos bancarios directos. Los cargos adicionales son solicitudes de pago separadas.",
  profile:"Se genera un identificador público separado para cada cuenta. Un nombre visible opcional se almacena por separado del usuario de inicio de sesión. El identificador público puede compartirse para buscar un perfil, pero no es una contraseña, un token de sesión ni una credencial de autenticación. Los planes individuales Plus y Premium incluyen solicitudes de amistad y favoritos. La amistad existe solo después de que la persona destinataria acepta; ambas cuentas deben tener la función individual elegible. Cada persona usa su propia cuenta y puede tener hasta diez amigos. Las invitaciones Familia son independientes y no crean amistades.",
  privacyCheckout:"Stripe ofrece checkout alojado para cada plan marcado como disponible para contratar en Southstabr Core. El proveedor recibe directamente los datos de pago. Southstabr Core recibe los identificadores de sesión de checkout, Payment Intent, plan, importe, moneda, estado del pago y eventos necesarios para conciliar la transacción. Southstabr no almacena el número completo de la tarjeta ni su código de seguridad.",
  privacyPaymentRecords:"El catálogo actual, incluidos precios, áreas habilitadas, plazas para invitados y disponibilidad para contratar, se consulta en Southstabr Core. Todos los planes actuales se cobran en reales brasileños (BRL) y cada plan pago ofrece 30 días de acceso. La página muestra la disponibilidad actual; un plan solo puede contratarse cuando Core confirma que está activo y disponible para la venta.",
  privacyDetail:"Southstabr Core almacena los identificadores del proveedor y el estado del pago necesarios para conciliar cada operación, pero no guarda números completos de tarjeta ni códigos de seguridad. Los cargos adicionales, si están habilitados, son registros separados y requieren confirmación de pago del proveedor. Pix solo está disponible cuando el proveedor lo habilita; Southstabr no inicia débitos bancarios directos.",
  provider:"Stripe es el proveedor de checkout alojado para los planes habilitados para contratar. Los pagos se concilian mediante eventos firmados del proveedor. Los cargos adicionales son solicitudes de pago separadas y no se crean simplemente por ver o seleccionar un plan. Southstabr no inicia débitos bancarios directos. Neon aloja la base de datos de cuentas y el backend de Southstabr Core. GitHub Pages entrega el sitio público. Cloudflare D1 almacena los registros de Finance y las copias de recuperación cifradas. El contenido de Personal Dictionary permanece en el almacenamiento local del navegador. Cada proveedor procesa información solo cuando es necesario para su servicio, conforme a sus propios términos contractuales y de privacidad.",
 }
};
const t=copy[locale()];
const formatMoney=(amount,currency)=>{
 try{return new Intl.NumberFormat(locale(),{style:"currency",currency:currency||"BRL"}).format(Number(amount||0)/100);}
 catch{return "R$ "+(Number(amount||0)/100).toFixed(2);}
};
function cardFor(plan,existing){
 const card=existing||document.createElement("article");
 card.className="plan-reference-card";
 card.dataset.planCode=plan.code;
 card.replaceChildren();
 const kind=document.createElement("span");
 kind.textContent=Number(plan.family_seats||0)>0?t.family:t.individual;
 const heading=document.createElement("h3");
 heading.textContent=plan.name;
 const price=document.createElement("strong");
 price.textContent=formatMoney(plan.price_cents,plan.currency)+" "+t.period;
 const details=document.createElement("p");
 const areas=Array.isArray(plan.systems)?plan.systems:[];
 const areaNames=areas.map(item=>(item.name||item.code)+(item.implemented===false?" ("+t.notImplemented+")":"")).filter(Boolean);
 const detailsParts=[t.areaCount(areas.length||Number(plan.features?.["areas.total_limit"]?.value??plan.features?.["areas.total_limit"]??plan.system_codes?.length??0))+(areaNames.length?": "+areaNames.join(", "):"")];
 if(Number(plan.family_seats||0)>0)detailsParts.push(t.guests(Number(plan.family_seats)));
 if(plan.features?.["social.friends"]===true)detailsParts.push(t.friends);
 const state=!plan.is_active?t.inactive:plan.is_purchasable?t.available:t.unavailable;
 detailsParts.push(state);
 details.textContent=detailsParts.join(" ");
 card.append(kind,heading,price,details);
 return card;
}
function render(root,plans){
 const existing=[...root.querySelectorAll("[data-plan-code]")];
 const byCode=new Map(existing.map(card=>[card.dataset.planCode,card]));
 const active=plans.filter(plan=>plan.is_active===true).sort((a,b)=>Number(a.sort_order||0)-Number(b.sort_order||0));
 const nodes=active.map(plan=>cardFor(plan,byCode.get(plan.code)));
 root.replaceChildren(...nodes);
}
function setText(selector,value){
 for(const node of document.querySelectorAll(selector))node.textContent=value;
}
async function initialise(){
 const roots=[...document.querySelectorAll("[data-public-plan-catalogue]")];
 if(!roots.length)return;
 try{
  const result=await api("/plans");
  if(!Array.isArray(result.plans)||!result.plans.length)throw new Error("empty_plan_catalogue");
  for(const root of roots)render(root,result.plans);
  setText("[data-legal-plan-disclosure]",t.catalogue);
  setText("[data-legal-plan-intro]",t.termsIntro);
  setText("[data-legal-checkout-disclosure]",t.checkout);
  setText("[data-legal-verification-disclosure]",t.verification);
  setText("[data-legal-provider-disclosure]",t.provider);
  setText("[data-profile-privacy-disclosure]",t.profile);
  setText("[data-privacy-checkout-disclosure]",t.privacyCheckout);
  setText("[data-privacy-payment-detail]",t.privacyDetail);
  setText("[data-privacy-plan-disclosure]",t.privacyPaymentRecords);
  setText("[data-privacy-provider-disclosure]",t.provider);
 }catch(error){
  for(const root of roots)root.replaceChildren();
  for(const selector of ["[data-legal-plan-disclosure]","[data-legal-plan-intro]","[data-legal-checkout-disclosure]","[data-legal-verification-disclosure]","[data-legal-provider-disclosure]","[data-profile-privacy-disclosure]","[data-privacy-checkout-disclosure]","[data-privacy-payment-detail]","[data-privacy-plan-disclosure]","[data-privacy-provider-disclosure]"])setText(selector,t.unavailablePage);
  console.warn("Public plan catalogue could not be loaded.",error.message);
 }
}
void initialise();
