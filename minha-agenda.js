import { rpc, br, esc } from "./api.js";
const $ = (id) => document.getElementById(id);
const labels = {
  aguardando: "Aguardando confirmação",
  confirmado: "Confirmado",
  cancelado: "Cancelado",
  recusado: "Recusado",
  expirado: "Expirado",
  concluido: "Concluído",
};
const keys = new Set();
let current = [],
  seq = 0,
  timer,
  rendered = "";
const stamp = (t) =>
  new Date(t).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
const clean = (s) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/\r\n?|\n/g, "\\n")
    .replace(/[,;]/g, "\\$&");
function fold(line) {
  let out = "",
    len = 0;
  for (const c of line) {
    const size = new TextEncoder().encode(c).length;
    if (len + size > 75) {
      out += "\r\n ";
      len = 1;
    }
    out += c;
    len += size;
  }
  return out;
}
function download(a) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DG Nails//Agenda//PT",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    "UID:" + a.id + "@aparthursilva21-creator.github.io",
    "SEQUENCE:" + a.versao,
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(a.utc_inicio),
    "DTEND:" + stamp(a.utc_fim),
    "STATUS:CONFIRMED",
    "SUMMARY:" + clean("DG Nails · " + a.servico),
    "DESCRIPTION:" +
      clean(
        "Profissional: " +
          a.profissional +
          "\nChegue pontualmente. Para alterações, fale com Dionésia no WhatsApp (61) 99389-5357.",
      ),
    "LOCATION:" +
      clean(
        "QN 412 Conjunto C, Lote 1/2, Loja 6, Samambaia Norte, Brasília - DF",
      ),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  const url = URL.createObjectURL(
    new Blob([lines.map(fold).join("\r\n")], {
      type: "text/calendar;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "DG-Nails.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const upcoming = (a) =>
  ["aguardando", "confirmado"].includes(a.status) &&
  Date.parse(a.utc_fim) > Date.now();
function card(a) {
  const request = `Olá, Dionésia! Sou ${a.nome}. Gostaria de solicitar o cancelamento do meu agendamento de ${a.servico} com ${a.profissional} em ${br(a.inicio)}. Obrigada!`;
  return `<article><small>${labels[a.status]}</small><h2>${esc(a.servico)}</h2>
 <p>${br(a.inicio)} até ${a.fim.slice(11, 16)}<br>Com ${esc(a.profissional)}</p>
 ${
   upcoming(a)
     ? `${
         a.status === "confirmado"
           ? `<button data-event="${a.id}">Adicionar à minha agenda</button>
 <p>Abra o arquivo .ics no calendário para incluir o evento. O arquivo não sincroniza alterações. Se o horário mudar, substitua o evento anterior.</p>`
           : "<p>Aguarde a aprovação do estúdio.</p>"
       }
 <a href="https://wa.me/5561993895357?text=${encodeURIComponent(request)}" target="_blank" rel="noreferrer">Solicitar cancelamento</a>
 <p>Envie a mensagem no WhatsApp. Somente o estúdio pode efetivar o cancelamento.</p>`
     : a.status === "cancelado"
       ? "<p>Se você adicionou este evento ao calendário, remova-o manualmente.</p>"
       : ""
 }</article>`;
}
async function refresh(extra) {
  if (!keys.size && !extra) return;
  const id = ++seq;
  try {
    if (extra && keys.size && !keys.has(extra)) {
      const check = await rpc("minha_agenda", { chaves: [extra] });
      if (id !== seq) return;
      if (!check.length) {
        $("aviso").textContent = "Link inválido, substituído ou vencido.";
        return;
      }
    }
    const result = await rpc("minha_agenda", {
      chaves: [...new Set([...keys, ...(extra ? [extra] : [])])],
    });
    if (id !== seq) return;
    if (extra && result.length) keys.add(extra);

    current = result;
    const future = result.filter(upcoming),
      past = result.filter((a) => !upcoming(a)).reverse();
    const html =
      (future.length
        ? "<h2>Próximos horários</h2>" + future.map(card).join("")
        : "") +
      (past.length ? "<h2>Histórico</h2>" + past.map(card).join("") : "");
    if (rendered !== html) {
      $("reservas").innerHTML = html;
      rendered = html;
    }
    $("acoes").hidden = !keys.size;
    $("aviso").textContent =
      result.length === keys.size && result.length
        ? ""
        : "Link inválido, substituído ou vencido.";
  } catch {
    if (id !== seq) return;
    $("aviso").textContent =
      "Não foi possível atualizar. Confira a conexão e tente novamente.";
    rendered = "";
    $("reservas").replaceChildren();
    current = [];
    if (extra) keys.add(extra);
    $("acoes").hidden = false;
  }
}
function add(raw) {
  const token = raw.trim().split("#").pop();
  if (!/^[a-f0-9]{64}$/.test(token) || keys.size >= 20) {
    $("aviso").textContent = "Confira o link. Limite de 20 links por consulta.";
    return;
  }
  refresh(token);
}
function clear() {
  seq++;
  keys.clear();
  current = [];
  rendered = "";
  $("reservas").replaceChildren();
  $("chave").value = "";
  $("aviso").textContent = "";
  $("acoes").hidden = true;
}
$("acesso").onsubmit = (e) => {
  e.preventDefault();
  add($("chave").value);
  $("chave").value = "";
  scrollTo(0, 0);
};
$("atualizar").onclick = () => refresh();
$("sair").onclick = clear;
$("reservas").onclick = async (e) => {
  const id = e.target.dataset.event;
  if (!id) return;
  e.target.disabled = true;
  await refresh();
  const a = current.find((a) => a.id === id);
  if (a?.status === "confirmado" && upcoming(a)) download(a);
  e.target.disabled = false;
};
function readLink() {
  if (!location.hash) return;
  const fragment = location.hash;
  history.replaceState(null, "", location.pathname);
  clear();
  add(fragment);
}
if ($("consultar")) {
  $("consultar").disabled = false;
  $("consultar").textContent = "Abrir atendimento";
}
readLink();
addEventListener("hashchange", readLink);
addEventListener("pagehide", clear);
function update() {
  clearTimeout(timer);
  if (!document.hidden && keys.size) timer = setTimeout(() => refresh(), 350);
}
document.addEventListener("visibilitychange", update);
setInterval(update, 60000);
import("./api.js").then((mod) => mod.watchAgenda?.(update)).catch(() => {});
