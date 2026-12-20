// Exclusivamente em cluster PostgreSQL local descartável em socket Unix, sem rede.
const { Client } = require("pg"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const host = process.env.DG_SOCKET;
assert(host?.startsWith("/"));
const connect = async () => {
  const c = new Client({
    host,
    port: 5458,
    database: "postgres",
    user: process.env.USER,
  });
  await c.connect();
  return c;
};
async function test() {
  const c = await connect();
  assert.equal(
    (await c.query("select to_regclass('public.profiles') x")).rows[0].x,
    null,
  );
  {
    await c.query(`
create schema extensions;create role service_role;create role anon;create role authenticated; create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz);
create table auth.identities(user_id uuid,provider text,identity_data jsonb);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select '{"app_metadata":{"provider":"google"}}'::jsonb$$;
`);
    await c.query("set search_path=public,extensions");
    for (const f of fs.readdirSync("supabase/migrations").sort())
      await c.query(fs.readFileSync("supabase/migrations/" + f, "utf8"));
    await c.query(`
      insert into dg.autorizacao(email) values('owner@example.invalid');
      insert into auth.users select gen_random_uuid(),email,now(),null from unnest(array['other@example.invalid','owner@example.invalid']) email;
      insert into auth.identities select id,'google',jsonb_build_object('email',email,'email_verified',true) from auth.users;
      select set_config('test.uid',id::text,false) from auth.users where email='other@example.invalid';
      set role authenticated;
      do $$ begin assert not public.acesso_painel(); end $$;
      reset role;
      select set_config('test.uid',id::text,false) from auth.users where email='owner@example.invalid';
      do $$ begin assert not public.acesso_painel(); end $$;
      insert into profiles(id) select auth.uid();
      set role authenticated;
      do $$ begin assert public.acesso_painel(); assert public.acesso_painel(); end $$;
      reset role;
    `);
  }
  await c.query(
    "grant execute on function dg.especial,dg.pascoa to authenticated",
  );
  await c.query(fs.readFileSync("tests/fluxos.sql", "utf8"));
  await c.query(fs.readFileSync("tests/ecossistema.sql", "utf8"));
  await c.query("select set_config('test.uid',id::text,false) from profiles");
  await c.query(fs.readFileSync("tests/gestao.sql", "utf8"));
  await c.query(fs.readFileSync("tests/links.sql", "utf8"));
  console.log("SQL OK");
  // A instalação local começa sem prazo configurado. Reproduzir os 120 minutos do estúdio.
  await c.query("update configuracoes set validade_min=120");
  const p = "10000000-0000-4000-8000-000000000001",
    s = "20000000-0000-4000-8000-000000000001";
  const d = (
    await c.query(
      "select ((now() at time zone 'America/Sao_Paulo')::date+4)::text d",
    )
  ).rows[0].d;
  const shift = await c.query(
    "insert into bloqueios_agenda(prof,data,inicio,fim,tipo) values($1,$2,'09:00','18:00','extra') returning id",
    [p, d],
  );
  const race = async (w) => {
    const x = await connect();
    try {
      await x.query("begin; set local role anon");
      await x.query("select reservar($1,$2,$3,'Local',$4)", [
        p,
        s,
        d + " 09:00",
        w,
      ]);
      await x.query("select pg_sleep(0.1)");
      return true;
    } catch (e) {
      assert.equal(e.message, "Horário indisponível");
      return false;
    } finally {
      await x.query("rollback");
      await x.end();
    }
  };
  // Commit necessário para que a segunda transação enxergue a ocupação.
  const one = await connect();
  await one.query("begin; set local role anon");
  await one.query("select reservar($1,$2,$3,'Local','61900000001')", [
    p,
    s,
    d + " 09:00",
  ]);
  const second = race("61900000002");
  await new Promise((r) => setTimeout(r, 250));
  await one.query("commit");
  await one.end();
  assert.equal(await second, false);
  console.log("Concorrência OK");
  await c.query("select set_config('test.uid',id::text,false) from profiles");
  await c.query("set role authenticated");
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const a = await b.newPage({
    locale: "pt-BR",
    viewport: { width: 375, height: 810 },
  });
  a.setDefaultTimeout(6500);
  const shot = async (name) => {
    if (!process.env.DG_SHOTS) return;
    await a.screenshot({
      path: process.env.DG_SHOTS + "/" + name + ".png",
      animations: "disabled",
      fullPage: !(await a.locator("dialog").count()),
    });
  };
  a.on("pageerror", (e) => console.error(e.message));
  a.on("console", (m) => {
    if (m.type() === "warning") console.log(m.text().slice(0, 50));
  });
  a.on("dialog", (x) => x.accept());
  const tables = [
    "mensagens",
    "pedidos_privacidade",
    "profiles",
    "profissionais",
    "servicos",
    "profissionais_servicos",
    "horarios_profissionais",
    "bloqueios_agenda",
    "agendamentos",
    "clientes",
    "historico_agendamentos",
    "atendimentos",
    "configuracoes",
  ];
  const localDb = async (path, data, method) => {
    const table = path.split("?")[0];
    if (table === "rpc/dias_especiais")
      return (await c.query("select dias_especiais()::text d")).rows.map(
        (x) => x.d,
      );
    if (table === "rpc/acesso_painel")
      return (await c.query("select acesso_painel() ok")).rows[0].ok;
    if (table === "rpc/situacao") {
      await c.query("select situacao($1,$2,$3)", [
        data.reserva,
        data.destino,
        data.nota,
      ]);
      return null;
    }
    if (table === "rpc/horarios")
      return (
        await c.query("select horarios($1,$2,$3) h", [data.p, data.s, data.d])
      ).rows.map((x) => x.h);
    if (table === "rpc/catalogo")
      return (await c.query("select catalogo() c")).rows[0].c;
    if (table === "rpc/dias_livres")
      return (
        await c.query("select dias_livres($1,$2,$3)::text d", [
          data.p,
          data.s,
          data.mes,
        ])
      ).rows.map((x) => x.d);
    if (table === "rpc/pedir_horario")
      return (
        await c.query("select pedir_horario($1,$2,$3,$4,$5,$6) v", [
          data.p,
          data.s,
          data.h,
          data.n,
          data.w,
          data.avisos,
        ])
      ).rows[0].v;
    if (table === "rpc/minha_agenda")
      return (await c.query("select minha_agenda($1) v", [data.chaves])).rows[0]
        .v;
    if (table === "rpc/renovar_link")
      return (await c.query("select renovar_link($1) v", [data.reserva]))
        .rows[0].v;
    if (table === "rpc/retornos_devidos")
      return (await c.query("select retornos_devidos() v")).rows[0].v;
    if (table === "rpc/solicitar")
      return (
        await c.query("select solicitar($1,$2,$3,$4,$5,$6)::text v", [
          data.p,
          data.s,
          data.h,
          data.n,
          data.w,
          data.avisos,
        ])
      ).rows[0].v;
    if (table === "rpc/reservar") {
      await c.query("select reservar($1,$2,$3,$4,$5)", [
        data.p,
        data.s,
        data.h,
        data.n,
        data.w,
      ]);
      return null;
    }
    if (table === "rpc/salvar_agenda")
      return (
        await c.query("select salvar_agenda($1::jsonb,$2)", [
          JSON.stringify(data.itens),
          data.importar,
        ])
      ).rows[0].salvar_agenda;
    assert(tables.includes(table));
    if (table === "atendimentos" && method === "POST") {
      await c.query(
        "insert into atendimentos(cliente,prof,serv,valor,pagamento,instante) values($1,$2,$3,$4,$5,$6)",
        [
          data.cliente,
          data.prof,
          data.serv,
          data.valor,
          data.pagamento,
          data.instante,
        ],
      );
      return null;
    }
    assert.equal(method, "GET");
    return (
      await c.query("select to_jsonb(t) j from " + table + " t")
    ).rows.map((x) => x.j);
  };
  // All UI requests share one local pg connection.
  let queue = Promise.resolve();
  await a.exposeFunction("localDb", (...args) => {
    const result = queue.then(() => localDb(...args));
    queue = result.catch(() => {});
    return result;
  });
  await a.route("**/api.js", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: fs
        .readFileSync("../admdg/api.js", "utf8")
        .replace(
          /export async function loginClient[^]*?export const rpc/,
          'export const loginClient=async()=>({auth:{getSession:async()=>({data:{session:true}}),onAuthStateChange(){}}}); export const api=(path,data,method=data?"POST":"GET")=>window.localDb(path,data,method); export const rpc',
        ),
    }),
  );
  const base = "http://localhost:8091/";
  await a.goto(base + "agendamento.html?s=" + s);
  await a.waitForSelector("#service");
  assert.match(await a.innerText("#info"), /120 min/);
  const click = async (name) =>
    a.getByRole("button", { name, exact: true }).first().click();
  assert(!/R\$/.test(await a.innerText("body")));
  await click("Continuar");
  await a.waitForSelector("#days button");
  if (
    (await a.innerText("#month")) !==
    new Date(d + "T12:00Z").toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })
  )
    await a.click("#next");
  await a.locator("#days button:enabled").first().click();
  await click("11:00");
  await a.fill("#client", "Cliente local");
  await a.fill("#phone", "123");
  await click("Continuar");
  await a.waitForSelector("text=Confira seu nome");
  await a.fill("#phone", "61900000003");
  if (process.env.DG_PASSKEY) {
    const session = await a.context().newCDPSession(a);
    await session.send("WebAuthn.enable");
    await session.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        ctap2Version: "ctap2_1",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        hasPrf: true,
        automaticPresenceSimulation: true,
      },
    });
    await a.click("#saveContact");
    await a.waitForSelector("#unlock");
    await a.fill("#client", "");
    await a.fill("#phone", "");
    await a.click("#unlock");
    await a.waitForFunction(
      () => document.getElementById("phone").value === "61900000003",
    );
    assert.equal(await a.inputValue("#client"), "Cliente local");
    await a.click("#forget");
    console.log("Passkey OK");
  }
  await a.check("#notify");
  await click("Continuar");
  await click("Voltar");
  assert.equal(await a.inputValue("#client"), "Cliente local");
  await click("Continuar");
  await click("Enviar solicitação");
  await a.waitForSelector("#receipt");
  assert(await a.isVisible("#follow"));
  assert(
    (
      await c.query(
        "select abs(extract(epoch from (expira-criado))-7200)<2 as correto from agendamentos where nome='Cliente local'",
      )
    ).rows[0].correto,
  );
  await shot("comprovante");
  const privateLink = await a.getAttribute("#follow", "href");
  await a.click("#follow");
  await a.waitForSelector("text=Aguardando confirmação");
  assert(await a.isEnabled("#consultar"));
  assert(!a.url().includes("#"));
  assert(!(await a.locator("[data-event]").count()));
  const wa = new URL(await a.getAttribute("#reservas a", "href"));
  assert.equal(wa.pathname, "/5561993895357");
  assert(wa.searchParams.get("text").includes("Cliente local"));
  await shot("minha-agenda");
  const adm = "http://127.0.0.1:8092/";
  const startDashboard = Date.now();
  await a.goto(adm);
  const request = a
    .locator(".pedido")
    .filter({ hasText: "Cliente local" })
    .first();
  await request.waitFor();
  console.log("Resumo local (ms)", Date.now() - startDashboard);
  await shot("pedidos");
  if (process.env.DG_SHOTS) {
    for (const width of [320,360,375,390,414,430,480,768,1024,1280,1366,1440,1600,1920]) {
      await a.setViewportSize({width, height: width < 768 ? 700 : 900});
      if (await a.evaluate(() => document.documentElement.scrollWidth > innerWidth))
        throw new Error("Resumo ultrapassou a largura de " + width);
      await shot("resumo-" + width);
    }
  }
  await a.setViewportSize({ width: 1366, height: 860 });
  await shot("resumo-desktop");
  await a.setViewportSize({ width: 375, height: 810 });
  await request.getByRole("button", { name: "Aprovar" }).click();
  await a.waitForSelector("text=Agendamento confirmado.");
  await a.goto(privateLink);
  await a.waitForSelector("[data-event]");
  const ics = a.waitForEvent("download");
  await a.click("[data-event]");
  const cal = fs.readFileSync(await (await ics).path(), "utf8");
  assert.match(cal, /DTSTART:\d{8}T140000Z/);
  assert.match(cal, /DTEND:\d{8}T160000Z/);
  assert(!cal.includes(privateLink.split("#")[1]));
  await shot("confirmada");
  await a.goto(adm);
  assert.equal(
    (await c.query("select * from mensagens where estado='pendente'")).rowCount,
    3,
  );
  await click("Resumo");
  await a
    .locator(".event")
    .filter({ hasText: "Cliente local" })
    .first()
    .click();
  await click("Cancelar agendamento");
  await shot("cancelamento");
  await click("Confirmar cancelamento");
  await a.waitForSelector("text=Atualizado.");
  assert.equal(
    (
      await c.query(
        "select * from mensagens where estado='cancelada' and tipo<>'pedido'",
      )
    ).rowCount,
    3,
  );
  assert(
    (
      await c.query("select * from horarios($1,$2,$3) h where h='11:00'", [
        p,
        s,
        d,
      ])
    ).rowCount === 1,
  );
  await a.goto(privateLink);
  await a.waitForSelector("text=Cancelado");
  assert(!(await a.locator("[data-event],#reservas a").count()));
  await a.goto(base + "agendamento.html?s=" + s);
  await a.waitForSelector("#service");
  await click("Continuar");
  await a.waitForSelector("#days button");
  if (
    (await a.innerText("#month")) !==
    new Date(d + "T12:00Z").toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })
  )
    await a.click("#next");
  await a.locator("#days button:enabled").first().click();
  await a.getByRole("button", { name: "11:00" }).waitFor();
  await a.goto(adm);
  await a
    .locator(".pedido")
    .filter({ hasText: "Local" })
    .first()
    .getByRole("button", { name: "Recusar" })
    .click();
  await click("Confirmar recusa");
  await a.waitForSelector("text=Atualizado.");
  assert.equal(
    (await c.query("select * from agendamentos where desfecho='recusado'"))
      .rowCount,
    1,
  );
  await click("Agenda");
  await a.fill("[name=diaAgenda]", d);
  await click("+ Novo agendamento");
  await a.fill("[data-find]", "61900000003");
  await a.locator(".results button").first().click();
  assert.equal(await a.inputValue("[name=n]"), "Cliente local");
  await a.selectOption("dialog [name=s]", s);
  await a.locator("dialog .slot").filter({ hasText: "11:00" }).click();
  await a.fill("dialog [name=notas]", "Sem envio de mensagens");
  await a.locator("dialog").evaluate((x) => (x.scrollTop = 0));
  await shot("novo-celular");
  await a.setViewportSize({ width: 1280, height: 1050 });
  await a.locator("dialog").evaluate((x) => (x.scrollTop = 0));
  await shot("novo-agendamento");
  await a.setViewportSize({ width: 375, height: 810 });
  await click("Criar confirmado");
  await a.waitForSelector("text=Salvo com sucesso.");
  assert.equal(
    (
      await c.query(
        "select * from agendamentos where origem='painel' and status='confirmado' and consentimento is null",
      )
    ).rowCount,
    1,
  );
  await a.waitForSelector("#openSlots b");
  await shot("agenda-celular");
  await a.locator(".event.confirmado").first().click();
  await click("Gerar link privado");
  const manualURL = await a.inputValue("dialog textarea");
  assert.equal(new URL(manualURL).hash.length, 65);
  await click("Fechar");
  await a.locator(".event.confirmado").first().click();
  await a.getByText("Editar reserva", { exact: true }).click();
  await a.locator("dialog .slot").filter({ hasText: "13:00" }).first().click();
  await click("Salvar alterações");
  await a.waitForSelector("text=Salvo com sucesso.");
  const updated = (
    await c.query("select minha_agenda($1) v", [
      [new URL(manualURL).hash.slice(1)],
    ])
  ).rows[0].v[0];
  assert.equal(updated.inicio.slice(11, 16), "13:00");
  assert(updated.versao > 0);
  await a.setViewportSize({ width: 1440, height: 950 });
  await click("Ver semana");
  await a.waitForSelector("#openSlots b");
  await shot("agenda-computador");
  await a.setViewportSize({ width: 375, height: 810 });
  await click("Clientes");
  await shot("clientes");
  await click("Ver retornos");
  await a.waitForSelector("dialog");
  await click("Fechar");
  await a.fill("#search", "61900000003");
  await a.locator(".person").first().click();
  await shot("detalhes-cliente");
  await click("Fechar");
  await click("Resumo");
  await a.waitForSelector("#openSlots b");
  await shot("dashboard");
  await a.setViewportSize({ width: 375, height: 810 });
  await click("Agenda");
  await click("Importar agenda");
  await a.waitForSelector("#source");
  await shot("importacao");
  await click("Fechar");
  await click("Ver mês");
  await a.waitForSelector(".month");
  for (const t of [
    "Relatórios",
    "Resumo",
    "Agenda",
    "Clientes",
    "Disponibilidade",
    "Serviços",
    "Profissionais",
    "Caixa",
  ]) {
    await click(t);
    assert.equal(
      await a.evaluate(() => document.documentElement.scrollWidth),
      375,
      t,
    );
  }
  await a.setViewportSize({ width: 320, height: 700 });
  for (const t of [
    "Disponibilidade",
    "Serviços",
    "Profissionais",
    "Agenda",
    "Resumo",
    "Clientes",
    "Pendentes",
    "Caixa",
  ]) {
    await click(t);
    assert.equal(
      await a.evaluate(() => document.documentElement.scrollWidth),
      320,
      t,
    );
  }
  await a.getByText("Registrar atendimento").click();
  await a.fill("[name=cliente]", "Cliente local");
  await a.fill("[name=valor]", "50");
  await click("Salvar");
  await a.waitForSelector("text=Salvo com sucesso.");
  await click("Filtrar");
  await a.getByText("Cliente local", { exact: false }).first().waitFor();
  const download = a.waitForEvent("download");
  await click("Exportar CSV");
  assert(
    fs
      .readFileSync(await (await download).path(), "utf8")
      .includes("Cliente local"),
  );
  console.log("UI local OK");
  await b.close();
  await c.end();
}
test().catch((e) => {
  console.error(e);
  process.exit(1);
});
