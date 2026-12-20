import { loginClient, api, rpc, price, money, esc, br } from "./api.js";
const $ = (x) => document.querySelector(x),
  view = $("#view"),
  msg = $("#msg"),
  nav = $("nav");
const tables = [
  "profissionais",
  "servicos",
  "profissionais_servicos",
  "agendamentos",
  "clientes",
  "horarios_profissionais",
  "bloqueios_agenda",
  "atendimentos",
  "configuracoes",
  "historico_agendamentos",
];
const tabs = [
  "Resumo",
  "Agenda",
  "Pendentes",
  "Disponibilidade",
  "Clientes",
  "Serviços",
  "Profissionais",
  "Caixa",
];
const days = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];
const now = () =>
  new Date()
    .toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" })
    .replace(" ", "T");
let day = now().slice(0, 10),
  week = false,
  tab = 0,
  from = day.slice(0, 8) + "01",
  to = day,
  auth;
let P, S, V, A, C, H, B, F, R, L;
const plus = (d, n) =>
  new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
const find = (list, id) => list.find((x) => x.id === id);
const name = (list, id) => esc(find(list, id)?.nome);
const button = (label, act = "", id = "", cls = "light") =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  act +
  '" data-id="' +
  id +
  '">' +
  label +
  "</button>";
const field = (n, title, val = "", type = "text", attrs = "required") =>
  "<label>" +
  title +
  '<input name="' +
  n +
  '" type="' +
  type +
  '" value="' +
  esc(val) +
  '" ' +
  attrs +
  "></label>";
const select = (n, title, items, val) =>
  "<label>" +
  title +
  '<select name="' +
  n +
  '" required>' +
  items
    .map(
      ([id, label]) =>
        '<option value="' +
        esc(id) +
        '" ' +
        (String(id) === String(val) ? "selected" : "") +
        ">" +
        esc(label) +
        "</option>",
    )
    .join("") +
  "</select></label>";
const pick = (n, list, v) =>
  select(
    n,
    n === "prof" ? "Profissional" : "Serviço",
    list.map((x) => [x.id, x.nome]),
    v,
  );
const form = (kind, id, body, label = "Salvar") =>
  '<form data-kind="' +
  kind +
  '" data-id="' +
  (id || "") +
  '"><div class="grid">' +
  body +
  "</div><button>" +
  label +
  "</button></form>";
const details = (title, body) =>
  "<details><summary>" + title + "</summary>" + body + "</details>";
const metric = (title, value) =>
  "<article><small>" + title + "</small><h2>" + value + "</h2></article>";
const sum = (rows) => money(rows.reduce((a, b) => a + Number(b.valor), 0));
const empty = "Nenhum registro neste período.";
const tel = (a) => find(C, a.cliente)?.whatsapp || "";
function booking(a = {}) {
  return form(
    "reserva",
    a.id,
    field("n", "Cliente", a.nome) +
      field("w", "WhatsApp com DDD", tel(a), "tel") +
      pick(
        "s",
        S.filter((x) => x.ativo),
        a.serv,
      ) +
      pick(
        "prof",
        P.filter((x) => x.ativo),
        a.prof,
      ) +
      field(
        "h",
        "Data e horário",
        a.inicio?.slice(0, 16) || "",
        "datetime-local",
        "required",
      ) +
      "<div><small>Use um horário aberto para este serviço. A agenda verifica a disponibilidade ao salvar.</small></div>",
    a.id ? "Reagendar" : "Criar confirmado",
  );
}
const instant = (t) =>
  new Date(t).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
function card(a) {
  const open = ["aguardando", "confirmado"].includes(a.status);
  return (
    "<article><small>" +
    br(a.inicio) +
    " – " +
    a.fim.slice(11, 16) +
    " · " +
    name(P, a.prof) +
    "</small><h3>" +
    esc(a.nome) +
    " &nbsp; <mark>" +
    a.status +
    "</mark></h3><p>" +
    esc(a.servico) +
    " · " +
    a.duracao +
    " min · " +
    price(a) +
    '</p><div class="row"><a rel="noreferrer" target="_blank" href="https://wa.me/55' +
    encodeURIComponent(tel(a)) + "?text=" +
    encodeURIComponent(`Olá, ${a.nome}! Aqui é do DG Nails. Podemos conversar sobre ${a.servico} em ${br(a.inicio)}?`) +
    '">' +
    esc(tel(a)) +
    " ↗</a>" +
    (open
      ? button(
          a.status === "aguardando" ? "Aprovar" : "Concluir",
          a.status === "aguardando" ? "confirmado" : "concluido",
          a.id,
          "",
        ) + button(a.status === "aguardando" ? "Recusar" : "Cancelar", "cancelado", a.id)
      : "") +
    "</div>" +
    (open ? details("Editar reserva", booking(a)) : "") +
    details(
      "Histórico · " + a.origem,
      L.filter((x) => x.registro === a.id)
        .map(
          (x) =>
            "<p>" +
            instant(x.instante) +
            " · " +
            (x.autor ? "Gestão" : "Site") +
            " · " +
            (x.anterior?.status || "Pedido") +
            " → " +
            x.novo.status +
            " · " +
            br(x.novo.inicio) +
            " " +
            esc(x.novo.observacao) +
            "</p>",
        )
        .join(""),
    ) +
    "</article>"
  );
}
const cards = (rows) => rows.map(card).join("") || empty;
function overview() {
  const today = now().slice(0, 10),
    list = A.filter((a) => a.inicio.startsWith(today));
  return (
    "<p>" +
    br(today) +
    "</p>" +
    (!H.length && !B.some((b) => ["extra", "substituir"].includes(b.tipo))
      ? "<p><mark>Abra horários em Disponibilidade para receber pedidos.</mark></p>"
      : "") +
    '<div class="grid">' +
    metric("Confirmados hoje", list.filter(a => a.status === "confirmado").length) +
    metric(
      "Pendentes · total",
      A.filter((a) => a.status === "aguardando").length,
    ) +
    metric(
      "Concluídos hoje",
      list.filter((a) => a.status === "concluido").length,
    ) +
    metric(
      "Cancelados hoje",
      list.filter((a) => a.status === "cancelado").length,
    ) +
    metric("Caixa hoje", sum(F.filter((x) => x.instante.startsWith(today)))) +
    "</div><h2>Hoje</h2>" +
    cards(list) +
    "<h2>Próximos dias</h2>" +
    cards(
      A.filter(
        (a) =>
          a.inicio.slice(0, 10) > today &&
          ["aguardando", "confirmado"].includes(a.status),
      ).slice(0, 6),
    )
  );
}
let statusFilter = "";
function agenda() {
  return (
    '<div class="row">' +
    button("Anterior", "prev") +
    '<input aria-label="Data" type=date id="day" style="width:auto" value="' +
    day +
    '">' +
    button("Próximo", "next") +
    button(week ? "Ver dia" : "Ver 7 dias", "week") +
    "</div>" +
    select("filtro", "Mostrar", [["todos","Todos"],["aguardando","Pendentes"],["confirmado","Confirmados"],["cancelado","Cancelados"],["concluido","Concluídos"]], statusFilter || "todos") +
    details("Novo agendamento", booking()) +
    Array.from({ length: week ? 7 : 1 }, (_, i) => {
      const d = plus(day, i),
        dow = new Date(d).getUTCDay();
      return (
        "<h2>" +
        days[dow] +
        " · " +
        br(d) +
        "</h2>" +
        P.filter((x) => x.ativo)
          .map((x) => {
            const ex = B.filter((b) => b.prof === x.id && b.data === d);
            const shifts = ex.some((b) => b.tipo === "substituir")
              ? []
              : H.filter((h) => h.prof === x.id && h.dia === dow);
            return (
              "<p>" +
              esc(x.nome) +
              " · " +
              (ex.some((b) => b.tipo === "fechado")
                ? "Fechado"
                : [...shifts, ...ex.filter((b) => b.tipo !== "bloqueio")]
                    .map(range)
                    .join(", ") || "Sem expediente") +
              " " +
              ex
                .filter((b) => b.tipo === "bloqueio")
                .map(
                  (b) =>
                    "<mark>Bloqueio " +
                    range(b) +
                    " " +
                    esc(b.motivo) +
                    "</mark>",
                )
                .join(" ") +
              "</p>"
            );
          })
          .join("") +
        cards(A.filter(a => a.inicio.startsWith(d) && (!statusFilter || statusFilter === a.status)))
      );
    }).join("")
  );
}
const range = (x) => x.inicio.slice(0, 5) + "–" + x.fim.slice(0, 5);
function shift(weekly, x = {}) {
  const table = weekly ? tables[5] : tables[6];
  return (
    form(
      table,
      x.id,
      pick("prof", P, x.prof) +
        (weekly
          ? select(
              "dia",
              "Dia semanal",
              days.map((d, i) => [i, d]),
              x.dia,
            )
          : field("data", "Data", x.data || day, "date") +
            select(
              "tipo",
              "Ação",
              [
                ["bloqueio", "Bloquear período"],
                ["fechado", "Fechar dia inteiro"],
                ["substituir", "Substituir expediente"],
                ["extra", "Abrir extra"],
              ],
              x.tipo,
            ) +
            field("motivo", "Motivo interno", x.motivo, "text", "")) +
        field("inicio", "Início", x.inicio?.slice(0, 5), "time") +
        field("fim", "Fim", x.fim?.slice(0, 5), "time"),
    ) + (x.id ? button("Remover", "delete", table + "/" + x.id) : "")
  );
}
function availability() {
  const r = R[0];
  return (
    "<p>Sem turno cadastrado, o dia fica fechado. Adicione um turno por período. Substituir troca todos os turnos semanais daquela data. Bloqueios prevalecem e não cancelam reservas existentes.</p><h2>Semana padrão</h2>" +
    details("Adicionar turno", shift(true)) +
    H.map((x) =>
      details(
        name(P, x.prof) + " · " + days[x.dia] + " · " + range(x),
        shift(true, x),
      ),
    ).join("") +
    "<h2>Exceções e bloqueios</h2>" +
    details("Nova exceção ou bloqueio", shift(false)) +
    B.map((x) =>
      details(
        br(x.data) +
          " · " +
          name(P, x.prof) +
          " · " +
          x.tipo +
          " " +
          (x.tipo === "fechado" ? "" : range(x)) +
          " " +
          esc(x.motivo),
        shift(false, x),
      ),
    ).join("") +
    details(
      "Regras de reserva",
      form(
        "configuracoes",
        "true",
        [
          ["passo", "Intervalo (min)"],
          ["antecedencia", "Antecedência (h)"],
          ["dias", "Dias futuros"],
          ["limite", "Pedidos por WhatsApp/h"],
        ]
          .map(([k, t]) => field(k, t, r[k], "number"))
          .join(""),
      ),
    )
  );
}
function catalog(service) {
  const list = service ? S : P,
    table = service ? "servicos" : "profissionais";
  function editor(x = {}) {
    return form(
      table,
      x.id,
      field("nome", "Nome", x.nome) +
        (service
          ? field("categoria", "Categoria", x.categoria, "text", "") +
            field(
              "preco",
              "Preço (R$)",
              x.preco,
              "number",
              "required min=0 step=.01",
            ) +
            select("a_partir", "Tipo de preço", [[false,"Fixo"],[true,"A partir de"]], x.a_partir ?? false) +
            field(
              "duracao",
              "Duração (min)",
              x.duracao ?? 60,
              "number",
              "required min=1 max=1440",
            )
          : field("especialidade", "Especialidade", x.especialidade)) +
        field("foto", "Foto (arquivo ou URL HTTPS)", x.foto, "text", "") +
        field("descricao", "Descrição", x.descricao, "text", "") +
        select(
          "ativo",
          "Situação",
          [
            [true, "Ativo"],
            [false, "Inativo"],
          ],
          x.ativo,
        ),
    );
  }
  return (
    details(
      service ? "Cadastrar serviço" : "Cadastrar profissional",
      editor(),
    ) +
    "<p>Após salvar, abra o cadastro para associar " +
    (service ? "profissionais." : "serviços.") +
    "</p>" +
    list
      .map((x) =>
        details(
          esc(x.nome) +
            " · " +
            (x.ativo ? "Ativo" : "Inativo") +
            (service
              ? " · " + price(x) + " · " + x.duracao + " min"
              : ""),
          editor(x) +
            "<h3>" +
            (service ? "Profissionais" : "Serviços") +
            "</h3>" +
            (service ? P : S)
              .map((y) => {
                const prof = service ? y.id : x.id,
                  serv = service ? x.id : y.id,
                  linked = V.some((v) => v.prof === prof && v.serv === serv);
                return (
                  "<p>" +
                  esc(y.nome) +
                  " " +
                  button(
                    linked ? "Desvincular" : "Associar",
                    linked ? "unlink" : "link",
                    prof + "/" + serv,
                  ) +
                  "</p>"
                );
              })
              .join(""),
        ),
      )
      .join("")
  );
}
function clients() {
  return (
    C.map((x) => {
      const history = A.filter((a) => a.cliente === x.id),
        done = history.filter((a) => a.status === "concluido");
      return details(
        esc(x.nome) +
          " · " +
          esc(x.whatsapp) +
          " · " +
          done.length +
          " concluídos",
        (done.length
          ? "Primeiro " +
            br(done[0].inicio) +
            " · Último " +
            br(done.at(-1).inicio)
          : "") +
          form(
            "clientes",
            x.id,
            field("notas", "Notas internas", x.notas, "text", ""),
          ) +
          cards(history),
      );
    }).join("") || "Ainda não há clientes."
  );
}
const filtered = () =>
  F.filter(
    (x) => x.instante.slice(0, 10) >= from && x.instante.slice(0, 10) <= to,
  );
function cash() {
  const rows = filtered();
  return (
    details(
      "Registrar atendimento",
      form(
        "atendimentos",
        "",
        field("cliente", "Cliente") +
          pick("prof", P) +
          pick("serv", S) +
          field(
            "valor",
            "Valor (R$)",
            "",
            "number",
            "min=0 step=.01 required",
          ) +
          select(
            "pagamento",
            "Pagamento",
            ["Pix", "Cartão de Crédito", "Cartão de Débito", "Dinheiro"].map(
              (v) => [v, v],
            ),
          ) +
          field(
            "instante",
            "Data e horário",
            now().slice(0, 16),
            "datetime-local",
          ),
      ),
    ) +
    form(
      "periodo",
      "",
      field("from", "De", from, "date") + field("to", "Até", to, "date"),
      "Filtrar",
    ) +
    '<div class="grid">' +
    metric("Receita", sum(rows)) +
    metric("Atendimentos", rows.length) +
    metric(
      "Ticket médio",
      money(rows.reduce((a, b) => a + Number(b.valor), 0) / (rows.length || 1)),
    ) +
    "</div>" +
    ["pagamento", "prof", "serv"]
      .map((k) =>
        details(
          "Por " +
            { prof: "profissional", serv: "serviço", pagamento: "pagamento" }[
              k
            ],
          Array.from(new Set(rows.map((x) => x[k])))
            .map((v) => {
              const group = rows.filter((x) => x[k] === v);
              return (
                "<p>" +
                (k === "pagamento" ? esc(v) : name(k === "prof" ? P : S, v)) +
                " · " +
                group.length +
                " · " +
                sum(group) +
                "</p>"
              );
            })
            .join("") || empty,
        ),
      )
      .join("") +
    button("Exportar CSV", "csv") +
    (rows
      .map(
        (x) =>
          "<article>" +
          br(x.instante) +
          " · " +
          name(P, x.prof) +
          "<h3>" +
          esc(x.cliente) +
          " · " +
          money(x.valor) +
          "</h3><p>" +
          name(S, x.serv) +
          " · " +
          esc(x.pagamento) +
          "</p>" +
          button("Excluir", "delete", "atendimentos/" + x.id) +
          "</article>",
      )
      .join("") || empty)
  );
}
function csv() {
  const lines = [
    ["Data", "Profissional", "Cliente", "Serviço", "Valor", "Pagamento"],
    ...filtered().map((x) => [
      br(x.instante),
      find(P, x.prof).nome,
      x.cliente,
      find(S, x.serv).nome,
      String(x.valor).replace(".", ","),
      x.pagamento,
    ]),
  ];
  const data = lines
    .map((l) =>
      l
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^\s*[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(";"),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.download = "DG-" + from + ".csv";
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", data], { type: "text/csv" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function draw() {
  nav.innerHTML =
    tabs.map((t, i) => button(t, "tab", i, tab === i ? "on" : "")).join("") +
    button("Atualizar", "reload");
  view.innerHTML =
    "<h1>" +
    tabs[tab] +
    "</h1>" +
    [
      overview,
      agenda,
      () => cards(A.filter((a) => a.status === "aguardando")),
      availability,
      clients,
      () => catalog(true),
      () => catalog(false),
      cash,
    ][tab]();
  for (const f of view.querySelectorAll('form[data-kind="reserva"]'))
    syncProviders(f);
  for (const type of view.querySelectorAll('select[name="tipo"]'))
    if (type.value === "fechado")
      type.dispatchEvent(new Event("change", { bubbles: true }));
}
function syncProviders(f) {
  const services = f.elements.s,
    providers = f.elements.prof;
  for (const option of providers.options) {
    option.disabled = !V.some(
      (v) => v.serv === services.value && v.prof === option.value,
    );
  }
  if (!providers.selectedOptions[0] || providers.selectedOptions[0].disabled)
    providers.value =
      [...providers.options].find((o) => !o.disabled)?.value || "";
}

async function read(t) {
  let rows = [];
  for (;;) {
    const page = await api(
      t +
        "?order=" +
        (t === "profissionais_servicos" ? "prof,serv" : "id") +
        "&limit=500&offset=" +
        rows.length,
    );
    rows.push(...page);
    if (page.length < 500) return rows;
  }
}
async function load() {
  if (!(await rpc("acesso_painel"))) {
    view.replaceChildren();
    nav.replaceChildren();
    throw Error("Conta sem acesso administrativo. No primeiro acesso, aguarde a vinculação manual da proprietária.");
  }
  [P, S, V, A, C, H, B, F, R, L] = await Promise.all(tables.map(read));
  A.sort((a, b) => a.inicio.localeCompare(b.inicio));
  F.sort((a, b) => b.instante.localeCompare(a.instante));
  L.sort((a, b) => b.instante.localeCompare(a.instante));
  draw();
}
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
async function run(fn) {
  view.inert = nav.inert = true;
  msg.textContent = "Carregando…";
  try {
    const result = await fn();
    msg.textContent = result || "";
  } catch (e) {
    msg.textContent = e.message;
  } finally {
    view.inert = nav.inert = false;
  }
}
view.onchange = (e) => {
  if (e.target.name === "filtro") { statusFilter = e.target.value === "todos" ? "" : e.target.value; draw(); }
  if (e.target.name === "s") syncProviders(e.target.form);
  if (e.target.id === "day" && e.target.value) {
    day = e.target.value;
    draw();
  }
  if (e.target.name === "tipo") {
    for (const k of ["inicio", "fim"])
      e.target.form.elements[k].disabled = e.target.value === "fechado";
  }
};
view.onsubmit = (e) => {
  e.preventDefault();
  const f = e.target,
    { kind, id } = f.dataset,
    data = Object.fromEntries(new FormData(f));
  run(async () => {
    if (kind === "periodo") {
      if (data.from > data.to) throw Error("Confira o período.");
      from = data.from;
      to = data.to;
      draw();
      return;
    }
    if (kind === "reserva") {
      const { prof, ...rest } = data;
      await rpc("reservar", {
        ...rest,
        p: prof,
        manual: true,
        editar: id || null,
      });
      day = data.h.slice(0, 10);
    } else {
      if (data.tipo === "fechado") {
        data.inicio = "00:00";
        data.fim = "24:00";
      }
      if (data.inicio && data.inicio >= data.fim)
        throw Error("O fim deve ser posterior ao início.");
      if (data.ativo === "false" && id && !confirm("Salvar cadastro inativo?"))
        return;
      await api(kind + (id ? "?id=eq." + id : ""), data, id ? "PATCH" : "POST");
    }
    await load();
    return "Salvo com sucesso.";
  });
};
nav.onclick = view.onclick = (e) => {
  const { act, id } = e.target.dataset;
  if (!act) return;
  msg.textContent = "";
  if (act === "tab") {
    tab = Number(id);
    draw();
    nav.children[tab].scrollIntoView({ block: "nearest", inline: "nearest" });
    return;
  }
  if (act === "csv") return csv();
  if (["week", "prev", "next"].includes(act)) {
    if (act === "week") week = !week;
    else day = plus(day, (act === "prev" ? -1 : 1) * (week ? 7 : 1));
    draw();
    return;
  }
  if (
    ["cancelado", "delete", "unlink", "concluido"].includes(act) &&
    !confirm("Confirma esta alteração?")
  )
    return;
  run(async () => {
    const [first, second] = id.split("/");
    if (act === "delete") await api(first + "?id=eq." + second, null, "DELETE");
    else if (act === "link")
      await api(tables[2], { prof: first, serv: second });
    else if (act === "unlink")
      await api(
        tables[2] + "?prof=eq." + first + "&serv=eq." + second,
        null,
        "DELETE",
      );
    else if (act !== "reload")
      await rpc("situacao", {
        reserva: id,
        destino: act,
        nota: prompt("Observação opcional"),
      });
    await load();
    return "Atualizado.";
  });
};
run(async () => {
  auth = (await loginClient()).auth;
  let currentUser;
  auth.onAuthStateChange((event, session) => {
    if (currentUser && currentUser !== session?.user?.id) {
      view.replaceChildren();
      nav.replaceChildren();
      location.replace("caixa.html");
      return;
    }
    currentUser = session?.user?.id;
    if (event === "SIGNED_OUT") location.replace("caixa.html");
  });
  const { data, error } = await auth.getSession();
  if (error) throw error;
  if (!data.session) {
    view.innerHTML =
      '<article><small>ACESSO EXCLUSIVO</small><h1>Área da proprietária</h1><button id="login">Entrar com Google</button></article>';
    $("#login").onclick = () =>
      run(async () => {
        const { error } = await auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: new URL("caixa.html", location.href).href },
        });
        if (error) throw error;
      });
    return;
  }
  $("#out").hidden = false;
  $("#out").onclick = async () => {
    await auth.signOut({ scope: "local" });
    location.replace("caixa.html");
  };
  await load();
});
