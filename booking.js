import { rpc, esc, br, watchAgenda } from "./api.js";
import { fotos, perfil } from "./fotos.js";
import { contact } from "./contato.js";

const $ = (id) => document.getElementById(id);
const form = document.querySelector("form"),
  go = $("go"),
  msg = $("msg");
const query = new URLSearchParams(location.search);
let catalog,
  service,
  prof,
  step = 0,
  month,
  date,
  hour,
  seq = 0;

function show(n, focus = true) {
  step = n;
  $("erro").textContent = "";
  $("retry").hidden = true;
  seq++;
  msg.textContent = "";
  const sections = [...form.querySelectorAll("section")];
  sections.forEach((el, i) => (el.hidden = i !== n));
  $("step").textContent = "Etapa " + (n + 1) + " de 6";
  $("resumo").textContent = [
    n && n < 5 && service?.nome,
    n > 1 && n < 5 && prof?.nome,
    n === 4 && hour && br(hour),
  ]
    .filter(Boolean)
    .join(" · ");
  document.querySelector("progress").value = n + 1;
  $("back").hidden = !n;
  go.hidden = n === 2 || n === 3;
  go.disabled = n === 0 ? !service : n === 1 && !prof;
  go.textContent = n === 5 ? "Enviar solicitação" : "Continuar";
  if (n === 2) calendar();
  if (n === 3) slots();
  if (n === 5) {
    const dados = [
      ["Serviço", service.nome],
      ["Profissional", prof.nome],
      ["Data e hora", br(hour) + " · Brasília"],
      ["Duração", service.duracao + " min"],
      ["Nome", $("client").value.trim()],
      ["WhatsApp", $("phone").value],
      [
        "Avisos automáticos",
        $("notify").checked ? "Solicitados" : "Não solicitados",
      ],
    ];
    $("review").innerHTML = dados
      .map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`)
      .join("");
  }
  if (focus) {
    const title = sections[n].querySelector("h2");
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    form.scrollIntoView({ block: "start" });
  }
}

function choices(id, items, current, choose) {
  const group = $(id);
  group.innerHTML = items
    .map((item) => {
      const images = id === "service" ? fotos(item) : [perfil(item).img];
      const meta =
        id === "service"
          ? [item.categoria, item.duracao + " min"].filter(Boolean).join(" · ")
          : item.especialidade;
      return `<label class="opcao">
      <input type="radio" name="${id}" value="${esc(item.id)}" ${current === item ? "checked" : ""}>
      <span class="imagem">${images.map((src) => `<img alt="" loading="lazy" src="${src}">`).join("")}</span>
      <span class="texto"><strong>${esc(item.nome)}</strong>
      ${meta ? `<small>${esc(meta)}</small>` : ""}
      ${item.descricao ? `<span>${esc(item.descricao)}</span>` : ""}</span>
    </label>`;
    })
    .join("");
  group.onchange = (e) => {
    choose(items.find((item) => item.id === e.target.value));
    date = hour = null;
    month = catalog.hoje.slice(0, 7);
    go.disabled = false;
  };
}
form.addEventListener(
  "error",
  (e) => {
    if (e.target.matches(".imagem img")) e.target.remove();
  },
  true,
);

function providers() {
  const linked = catalog.profissionais.filter((p) =>
    catalog.vinculos.some((v) => v.serv === service?.id && v.prof === p.id),
  );
  prof =
    linked.find((p) => p.id === (prof?.id || query.get("p"))) ||
    (linked.length === 1 ? linked[0] : null);
  choices("prof", linked, prof, (p) => {
    prof = p;
  });
  $("empty").textContent = linked.length
    ? ""
    : "Ainda não há profissional vinculada a este serviço. Escolha outro procedimento.";
}

function move(delta) {
  const d = new Date(month + "-01T12:00Z");
  d.setUTCMonth(d.getUTCMonth() + delta);
  month = d.toISOString().slice(0, 7);
  calendar();
}
$("prev").onclick = () => move(-1);
$("next").onclick = () => move(1);
function option(label, selected, action) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.setAttribute("aria-pressed", String(selected));
  b.onclick = action;
  return b;
}
async function calendar() {
  const id = ++seq,
    grid = $("days"),
    start = new Date(month + "-01T12:00Z");
  $("month").textContent = start.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  $("prev").disabled = month <= catalog.hoje.slice(0, 7);
  $("next").disabled = month >= catalog.ate.slice(0, 7);
  grid.replaceChildren();
  $("hint").textContent = "Consultando agenda…";
  try {
    const free = await rpc("dias_livres", {
      p: prof.id,
      s: service.id,
      mes: month + "-01",
    });
    if (id !== seq) return;
    for (const day of ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]) {
      const el = document.createElement("small");
      el.textContent = day;
      grid.append(el);
    }
    for (let i = 0; i < start.getUTCDay(); i++)
      grid.append(document.createElement("span"));
    while (start.toISOString().startsWith(month)) {
      const d = start.toISOString().slice(0, 10);
      const b = option(start.getUTCDate(), date === d, () => {
        if (date !== d) hour = null;
        date = d;
        show(3);
      });
      b.disabled = !free.includes(d);
      b.setAttribute("aria-label", br(d).trim());
      grid.append(b);
      start.setUTCDate(start.getUTCDate() + 1);
    }
    $("hint").textContent = free.length
      ? "Escolha um dos dias destacados."
      : "Sem horários disponíveis neste mês.";
  } catch (e) {
    if (id === seq) $("hint").textContent = e.message;
  }
}
async function slots() {
  const id = ++seq,
    times = $("times");
  $("date").textContent = "Horários · " + br(date);
  times.textContent = "Consultando horários…";
  try {
    const list = await rpc("horarios", { p: prof.id, s: service.id, d: date });
    if (id !== seq) return;
    times.textContent = list.length
      ? ""
      : "Sem horários disponíveis. Volte para escolher outro dia.";
    for (const t of list)
      times.append(
        option(t, hour === date + "T" + t, () => {
          hour = date + "T" + t;
          show(4);
        }),
      );
  } catch (e) {
    if (id === seq) times.textContent = e.message;
  }
}
$("back").onclick = () => show(step - 1);
form.onsubmit = async (e) => {
  e.preventDefault();
  if (form.inert || go.disabled || go.hidden) return;
  const n = $("client").value.trim(),
    w = $("phone").value;
  if (step === 4) {
    const nomeOk = n.length >= 2 && n.length <= 100;
    const telOk =
      /^[+\d() .-]+$/.test(w) &&
      /^(55)?[1-9]\d[2-9]\d{7,8}$/.test(w.replace(/\D/g, ""));
    $("client").setAttribute("aria-invalid", !nomeOk);
    $("phone").setAttribute("aria-invalid", !telOk);
    if (!nomeOk || !telOk) {
      $("erro").textContent = "Confira seu nome e o WhatsApp com DDD.";
      (nomeOk ? $("phone") : $("client")).focus();
      return;
    }
  }
  if (step < 5) return show(step + 1);
  form.inert = true;
  msg.textContent = "Enviando…";
  msg.scrollIntoView({ block: "center" });
  try {
    const receipt = await rpc("pedir_horario", {
      p: prof.id,
      s: service.id,
      h: hour,
      n,
      w,
      avisos: $("notify").checked,
    });
    if (!receipt?.prazo || !receipt.chave)
      throw Error(
        "Não foi possível verificar o pedido. Consulte o estúdio antes de reenviar.",
      );
    form.hidden = true;
    $("receipt").hidden = false;
    $("details").textContent = [service.nome, prof.nome, br(hour)].join(" · ");
    $("limit").textContent =
      "Solicitação pendente até " + br(receipt.prazo) + " (Brasília).";
    const link = new URL("minha-agenda.html", location.href);
    link.hash = receipt.chave;
    $("follow").href = link.href;
    $("copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(link.href);
        $("copied").textContent = "Link copiado. Guarde-o em local seguro.";
      } catch {
        $("private").hidden = false;
        $("private").value = link.href;
        $("private").select();
      }
    };
    msg.textContent = "";
    $("receipt").focus();
    return;
  } catch (e) {
    form.inert = false;
    if (e.message.includes("indisponível")) show(3);
    msg.textContent =
      e instanceof TypeError
        ? "Conexão interrompida. Consulte o estúdio antes de reenviar."
        : e.message;
  }
  msg.scrollIntoView({ block: "center" });
};
$("phone").addEventListener("input", (e) => {
  const input = e.target;
  const end = input.selectionStart === input.value.length;
  let digits = input.value.replace(/\D/g, "");
  if (
    digits.startsWith("55") &&
    (digits.length > 11 || input.value.startsWith("+"))
  ) {
    digits = digits.slice(2);
  }
  if (!end || digits.length > 11 || digits.length < 3) return;
  const local = digits.slice(2);
  input.value =
    "(" +
    digits.slice(0, 2) +
    ") " +
    (local.length > 4 ? local.slice(0, -4) + "-" + local.slice(-4) : local);
});

async function init() {
  const id = ++seq;
  $("retry").hidden = true;
  try {
    const data = await rpc("catalogo");
    if (id !== seq) return;
    if (!data.servicos.length) {
      form.hidden = true;
      msg.textContent = "Nenhum serviço disponível.";
      $("retry").hidden = false;
      return;
    }
    if (!form.hidden && JSON.stringify(data) === JSON.stringify(catalog))
      return;
    const primeiraVisita = !catalog;
    catalog = data;
    month = catalog.hoje.slice(0, 7);
    const selected =
      service?.id ||
      query.get("s") ||
      catalog.vinculos.find((v) => v.prof === query.get("p"))?.serv;
    service = catalog.servicos.find((s) => s.id === selected);
    choices("service", catalog.servicos, service, (s) => {
      service = s;
      providers();
    });
    providers();
    form.hidden = false;
    show(0, false);
    if (service && primeiraVisita)
      $("service input:checked")
        .closest("label")
        .scrollIntoView({ block: "center" });
  } catch {
    if (id !== seq) return;
    msg.textContent =
      "Não foi possível atualizar o catálogo. Confira a conexão e tente novamente.";
    $("retry").hidden = false;
  }
}
$("retry").onclick = init;
init();
contact();
let refreshTimer;
function refresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    if (!catalog || form.hidden || form.inert || document.hidden) return;
    if (step === 0 && !form.contains(document.activeElement)) init();
    if (step === 2) calendar();
    if (step === 3) slots();
  }, 300);
}
document.addEventListener("visibilitychange", refresh);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) refresh();
});
setInterval(refresh, 60000);
watchAgenda(refresh).catch(() => {});
