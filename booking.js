import { rpc, price, photo, br } from "./api.js";
const $ = (id) => document.getElementById(id);
const form = document.querySelector("form"),
  service = $("service"),
  prof = $("prof"),
  date = $("date"),
  times = $("times"),
  msg = $("msg");
let schedule, h,
  seq = 0;
async function start() {
  const c = await rpc("catalogo"),
    q = new URLSearchParams(location.search);
  const list = c.servicos;
  schedule = c.expediente;
  if (!list.length) {
    msg.textContent = "Nenhum serviço disponível.";
    return;
  }
  for (const s of list) service.add(new Option(s.nome, s.id));
  service.value =
    list.find((s) => s.id === q.get("s"))?.id ||
    c.vinculos.find((v) => v.prof === q.get("p"))?.serv ||
    list[0].id;
  date.min = c.hoje;
  date.max = c.ate;
  function change() {
    const s = list.find((x) => x.id === service.value);
    $("pic").src = photo(s.foto).replaceAll("&amp;", "&");
    $("info").textContent =
      price(s) + " · " + s.duracao + " min" + (s.descricao ? " — " + s.descricao : "");
    prof.replaceChildren();
    for (const p of c.profissionais)
      if (c.vinculos.some((v) => v.prof === p.id && v.serv === s.id))
        prof.add(new Option(p.nome, p.id, false, q.get("p") === p.id));
    slots();
  }
  service.onchange = change;
  prof.onchange = date.onchange = slots;
  change();
  form.hidden = false;
  msg.textContent = "";
}
async function slots() {
  const id = ++seq;
  $("contact").hidden = true;
  h = null;
  prof.disabled = !prof.value;
  date.disabled = !prof.value || (schedule && !schedule.includes(prof.value));
  if (date.disabled) {
    date.value = "";
    times.textContent = "A agenda ainda não possui horários disponíveis para este serviço.";
    return;
  }
  times.textContent = "";
  if (!date.value || !date.checkValidity()) return;
  times.textContent = "Buscando horários…";
  try {
    const horas = await rpc("horarios", {
      p: prof.value,
      s: service.value,
      d: date.value,
    });
    if (seq !== id) return;
    times.textContent = horas.length
      ? ""
      : "Sem horários disponíveis. Escolha outra data.";
    for (const t of horas) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "light";
      b.textContent = t;
      b.setAttribute("aria-pressed", "false");
      b.onclick = () => {
        for (const el of times.children) el.setAttribute("aria-pressed", String(el === b));
        for (const el of times.children) el.className = "light";
        b.className = "";
        h = date.value + "T" + t;
        $("contact").hidden = false;
        $("review").textContent = [
          service.selectedOptions[0].text,
          prof.selectedOptions[0].text,
          br(h),
          $("info").textContent.split(" — ")[0],
        ].join(" · ");
      };
      times.append(b);
    }
  } catch (e) {
    if (seq === id) times.textContent = e.message;
  }
}
form.onsubmit = async (e) => {
  e.preventDefault();
  if (!h || form.inert || !h.startsWith(date.value + "T")) return;
  if ($("client").value.trim().length < 2 || !/^(55)?[1-9]\d[2-9]\d{7,8}$/.test($("phone").value.replace(/\D/g, ""))) {
    msg.textContent = "Confira seu nome e o WhatsApp com DDD.";
    msg.scrollIntoView();
    return;
  }
  const args = {
    p: prof.value,
    s: service.value,
    h,
    n: $("client").value,
    w: $("phone").value,
  };
  form.inert = true;
  msg.textContent = "Enviando…";
  try {
    await rpc("reservar", args);
    form.hidden = true;
    msg.textContent =
      "Solicitação enviada! Seu horário aguarda aprovação. " +
      $("review").textContent;
  } catch (e) {
    msg.textContent = e.message;
    form.inert = false;
    if (e.message.includes("indisponível")) slots();
  }
  msg.scrollIntoView();
};
start().catch((e) => (msg.textContent = e.message));
