import {rpc, photo, br} from "./api.js";
const $=id=>document.getElementById(id), form=document.querySelector("form"),
  service=$("service"), prof=$("prof"), msg=$("msg"), go=$("go");
let catalog, step=0, month, date, hour, seq=0;
function show(n){
  step=n; seq++; msg.textContent="";
  [...form.querySelectorAll("section")].forEach((el,i)=>el.hidden=i!==n);
  $("step").textContent="Etapa "+(n+1)+" de 5";
  document.querySelector("progress").value=n+1;
  $("back").hidden=!n; go.hidden=n===1||n===2;
  go.textContent=n===4?"Enviar solicitação":"Continuar";
  if(n===0) choose();
  if(n===1) calendar();
  if(n===2) slots();
  if(n===4) $("review").textContent=[service.selectedOptions[0].text,$("info").textContent,prof.selectedOptions[0].text,br(hour),$("client").value,$("phone").value].join(" · ");
  if(n) form.scrollIntoView({block:"nearest"});
}
function choose(){
  const item=catalog.servicos.find(x=>x.id===service.value);
  $("pic").src=item.foto?photo(item.foto).replaceAll("&amp;","&"):"assets/vinho.webp";
  $("info").textContent=item.duracao+" min"+(item.descricao?" · "+item.descricao:"");
  go.disabled=!prof.value||!catalog.expediente.includes(prof.value);
  prof.disabled=!prof.value;
  $("empty").textContent=go.disabled?"A agenda ainda não possui horários disponíveis para este serviço.":"";
}
function providers(){
  const selected=prof.value||new URLSearchParams(location.search).get("p");
  prof.replaceChildren();
  for(const p of catalog.profissionais)
    if(catalog.vinculos.some(v=>v.serv===service.value&&v.prof===p.id))
      prof.add(new Option(p.nome,p.id,false,p.id===selected));
  choose();
}
function move(delta){
 const d=new Date(month+"-01T12:00Z");d.setUTCMonth(d.getUTCMonth()+delta);
 month=d.toISOString().slice(0,7);calendar();
}
$("prev").onclick=()=>move(-1);$("next").onclick=()=>move(1);
function option(label,selected,action){
 const b=document.createElement("button"); b.type="button";b.textContent=label;
 b.setAttribute("aria-pressed",String(selected));b.onclick=action;return b;
}
async function calendar(){
 const id=++seq, grid=$("days"), start=new Date(month+"-01T12:00Z");
 $("month").textContent=start.toLocaleDateString("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"});
 $("prev").disabled=month<=catalog.hoje.slice(0,7);$("next").disabled=month>=catalog.ate.slice(0,7);
 grid.replaceChildren();$("hint").textContent="Consultando agenda…";
 try{
  const free=await rpc("dias_livres",{p:prof.value,s:service.value,mes:month+"-01"});
  if(id!==seq)return;
  for(const day of ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"]){
    const el=document.createElement("small");el.textContent=day;grid.append(el);
  }
  for(let i=0;i<start.getUTCDay();i++)grid.append(document.createElement("span"));
  while(start.toISOString().startsWith(month)){
   const d=start.toISOString().slice(0,10);
   const b=option(start.getUTCDate(),date===d,()=>{date=d;show(2)});
   b.disabled=!free.includes(d);b.setAttribute("aria-label",br(d).trim());grid.append(b);
   start.setUTCDate(start.getUTCDate()+1);
  }
  $("hint").textContent=free.length?"Escolha um dos dias destacados.":"Sem horários disponíveis neste mês.";
 }catch(e){if(id===seq)$("hint").textContent=e.message}
}
async function slots(){
 const id=++seq,times=$("times");$("date").textContent="Horários · "+br(date);
 times.textContent="Consultando horários…";
 try{
 const list=await rpc("horarios",{p:prof.value,s:service.value,d:date});
 if(id!==seq)return;
 times.textContent=list.length?"":"Sem horários disponíveis. Volte para escolher outro dia.";
 for(const t of list)times.append(option(t,hour===date+"T"+t,()=>{hour=date+"T"+t;show(3)}));
 }catch(e){if(id===seq)times.textContent=e.message}
}
$("back").onclick=()=>show(step-1);
form.onsubmit=async e=>{
 e.preventDefault();if(form.inert||go.disabled||go.hidden)return;
 const n=$("client").value.trim(), w=$("phone").value;
 if(step===3&&(n.length<2||!/^(55)?[1-9]\d[2-9]\d{7,8}$/.test(w.replace(/\D/g,"")))){
   msg.textContent="Confira seu nome e o WhatsApp com DDD.";msg.scrollIntoView();return;
 }
 if(step<4)return show(step+1);
 form.inert=true;msg.textContent="Enviando…";
 try{
  const receipt=await rpc("pedir_horario",{p:prof.value,s:service.value,h:hour,n,w,avisos:$("notify").checked});
  form.hidden=true;
  $("receipt").hidden=false;
  $("details").textContent=[service.selectedOptions[0].text,prof.selectedOptions[0].text,br(hour)].join(" · ");
  $("limit").textContent="Solicitação pendente até "+br(receipt.prazo)+" (Brasília).";
  const link=new URL("minha-agenda.html",location.href);
  link.hash=receipt.chave;
  $("follow").href=link.href;
  $("copy").onclick=async()=>{
    try{await navigator.clipboard.writeText(link.href);$("copied").textContent="Link copiado. Guarde-o em local seguro."}
    catch{$("private").hidden=false;$("private").value=link.href;$("private").select()}
  };
  msg.textContent="";
  $("receipt").focus();
  return;
 }catch(e){
  form.inert=false;if(e.message.includes("indisponível"))show(2);msg.textContent=e.message;
 }
 msg.scrollIntoView();
};
async function init(){
 catalog=await rpc("catalogo");month=catalog.hoje.slice(0,7);
 const q=new URLSearchParams(location.search);
 if(!catalog.servicos.length){msg.textContent="Nenhum serviço disponível.";return}
 for(const s of catalog.servicos)service.add(new Option(s.nome,s.id));
 service.value=catalog.servicos.find(s=>s.id===q.get("s"))?.id||catalog.vinculos.find(v=>v.prof===q.get("p"))?.serv||catalog.servicos[0].id;
 service.onchange=providers;prof.onchange=choose;providers();form.hidden=false;show(0);
}
init().catch(e=>msg.textContent=e.message);

import {contact} from "./contato.js";
contact();
let refreshTimer;
function refresh(){
 clearTimeout(refreshTimer);
 refreshTimer=setTimeout(async()=>{
  if(!catalog||form.hidden||form.inert||document.hidden)return;
  if(step===1)return calendar();
  if(step===2)return slots();
  if(step===0){
   try{
    const data=await rpc("catalogo");
    if(step!==0||!data.servicos.length)return;
    const prior=service.value;catalog=data;
    service.replaceChildren(...data.servicos.map(s=>new Option(s.nome,s.id,false,s.id===prior)));
    providers();
   }catch{msg.textContent="Não foi possível atualizar. Tente novamente."}
  }
 },300);
}
document.addEventListener("visibilitychange",refresh);
window.addEventListener("pageshow",e=>{if(e.persisted)refresh()});
setInterval(refresh,60000);
import("./api.js").then(mod=>mod.watchAgenda?.(refresh)).catch(()=>{});
