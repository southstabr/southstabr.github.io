const identityForm=document.querySelector("#identity-form");
const secondForm=document.querySelector("#second-form");
const status=document.querySelector("#auth-status");
const showStatus=message=>{status.textContent=message;status.hidden=false};
identityForm.addEventListener("submit",event=>{
  event.preventDefault();
  status.hidden=true;
  identityForm.hidden=true;
  secondForm.hidden=false;
  document.querySelector("#owner-extra").focus();
});
document.querySelector("#back-button").addEventListener("click",()=>{
  secondForm.hidden=true;
  identityForm.hidden=false;
  status.hidden=true;
  document.querySelector("#owner-password").focus();
});
secondForm.addEventListener("submit",event=>{
  event.preventDefault();
  showStatus("A autenticação protegida ainda não está conectada ao Obsidian. Nenhuma credencial foi enviada ou validada. O acesso permanece bloqueado até a integração do serviço no servidor.");
  document.querySelector("#owner-extra").value="";
});