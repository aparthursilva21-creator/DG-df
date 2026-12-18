create extension if not exists btree_gist with schema extensions;
create schema dg;
grant usage on schema dg to anon,authenticated;
create table profiles(id uuid primary key references auth.users, proprietaria boolean unique default true not null check(proprietaria));
create table configuracoes(id boolean primary key default true check(id), passo int not null default 30 check(passo between 5 and 240),
 antecedencia int not null default 2 check(antecedencia between 0 and 720), dias int not null default 60 check(dias between 1 and 365),
 limite int not null default 3 check(limite between 1 and 50), fuso text not null default 'America/Sao_Paulo');
insert into configuracoes default values;
create table profissionais(id uuid primary key default gen_random_uuid(), nome text not null check(trim(nome)<>''), especialidade text not null,
 foto text, descricao text, ativo boolean not null default true, firebase_id text unique);
create table servicos(id uuid primary key default gen_random_uuid(), nome text not null check(trim(nome)<>''), categoria text, descricao text, foto text,
 preco numeric(10,2) not null check(preco>=0 and preco<'Infinity'), duracao int not null default 60 check(duracao between 1 and 1440),
 ativo boolean not null default true, criado timestamptz default now(), atualizado timestamptz default now(), firebase_id text unique);
create table profissionais_servicos(prof uuid references profissionais, serv uuid references servicos, primary key(prof,serv));
create index on profissionais_servicos(serv);
create table horarios_profissionais(id uuid primary key default gen_random_uuid(), prof uuid not null references profissionais,
 dia int not null check(dia between 0 and 6), inicio time(0) not null, fim time(0) not null, check(inicio<fim));
create index on horarios_profissionais(prof,dia);
create table bloqueios_agenda(id uuid primary key default gen_random_uuid(),prof uuid not null references profissionais,
 data date not null, tipo text not null check(tipo in ('bloqueio','substituir','extra','fechado')), inicio time(0) not null, fim time(0) not null, motivo text,check(inicio<fim));
create index on bloqueios_agenda(prof,data);
create table clientes(id uuid primary key default gen_random_uuid(), nome text not null, whatsapp text unique not null, notas text, firebase_id text unique);
create table agendamentos(id uuid primary key default gen_random_uuid(),prof uuid not null references profissionais,serv uuid not null references servicos,
 cliente uuid not null references clientes,nome text not null,servico text not null,inicio timestamp not null, fim timestamp not null,
 preco numeric(10,2) not null,duracao int not null, status text not null check(status in ('aguardando','confirmado','concluido','cancelado')),
 origem text not null check(origem in ('site','painel')), criado timestamptz default now(), observacao text, firebase_id text unique,
 exclude using gist(prof with =,tsrange(inicio,fim,'[)') with &&) where(status<>'cancelado'));
create index on agendamentos(cliente);
create index on agendamentos(serv);
create index on agendamentos(inicio);
create table booking_rate_limits(whatsapp text not null, instante timestamptz not null default now());
create index on booking_rate_limits(whatsapp,instante);
create table atendimentos(id uuid primary key default gen_random_uuid(),cliente text not null,prof uuid not null references profissionais,
 serv uuid not null references servicos,valor numeric(10,2) not null check(valor>=0 and valor<'Infinity'),pagamento text not null, instante timestamp not null,firebase_id text unique);
create index on atendimentos(instante);
create table historico_agendamentos(id uuid primary key default gen_random_uuid(), tabela text not null, registro uuid, anterior jsonb, novo jsonb, autor uuid, instante timestamptz default now());
create index on historico_agendamentos(registro,instante);

create function dg.dona() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=auth.uid()) and coalesce(auth.jwt()->'app_metadata'->>'provider'='google',false)
$$;
create function dg.log() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.historico_agendamentos(tabela,registro,anterior,novo,autor)
 values(tg_table_name,case when tg_table_name not in ('configuracoes','profissionais_servicos') then coalesce(to_jsonb(new)->>'id',to_jsonb(old)->>'id')::uuid end,
 to_jsonb(old),to_jsonb(new),auth.uid());
 return null;
end $$;
create function dg.stamp() returns trigger language plpgsql set search_path='' as $$
begin new.atualizado=now(); return new; end $$;
create trigger stamp before update on servicos for each row execute function dg.stamp();
do $$
declare t text;
begin
 foreach t in array array['profiles','profissionais','servicos','profissionais_servicos','horarios_profissionais','bloqueios_agenda','clientes','agendamentos','booking_rate_limits','historico_agendamentos','atendimentos','configuracoes'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('create policy proprietaria on public.%I for all to authenticated using ((select dg.dona())) with check ((select dg.dona()))',t);
 if t<>'booking_rate_limits' then execute format('grant select on public.%I to authenticated',t); end if;
 if t not in ('booking_rate_limits','historico_agendamentos') then
 execute format('create trigger audit after insert or update or delete on public.%I for each row execute function dg.log()',t);
 end if;
 end loop;
end $$;
grant insert,update on profissionais,servicos,horarios_profissionais,bloqueios_agenda to authenticated;
grant delete on horarios_profissionais,bloqueios_agenda,atendimentos to authenticated;
grant insert on atendimentos to authenticated;
grant insert,delete on profissionais_servicos to authenticated;
grant update(notas) on clientes to authenticated;
grant update(passo,antecedencia,dias,limite) on configuracoes to authenticated;

create function public.catalogo() returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('servicos',coalesce((select jsonb_agg(to_jsonb(s)-'firebase_id' order by criado,nome) from servicos s where ativo),'[]'),
 'profissionais',coalesce((select jsonb_agg(to_jsonb(p)-'firebase_id' order by nome) from profissionais p where ativo),'[]'),
 'vinculos',coalesce((select jsonb_agg(v) from profissionais_servicos v join profissionais p on p.id=v.prof join servicos s on s.id=v.serv where p.ativo and s.ativo),'[]'),
 'hoje',(now() at time zone fuso)::date,'ate',(now() at time zone fuso)::date+dias) from configuracoes
$$;
create function dg.slots(p uuid,s uuid,d date,ignorar uuid default null,minutos int default null)
returns table(hora timestamp) language sql stable set search_path=pg_catalog,public,pg_temp as $$
 with regra as (
 select c.*,coalesce(minutos,b.duracao)*interval '1 min' dur,now() at time zone c.fuso localtime_now
 from configuracoes c, profissionais_servicos v join profissionais a on a.id=v.prof join servicos b on b.id=v.serv
 where a.ativo and b.ativo and v.prof=p and v.serv=s),
 ex as (select * from bloqueios_agenda where prof=p and data=d),
 turnos as (select inicio,fim from horarios_profissionais where prof=p and dia=extract(dow from d)
 and not exists(select from ex where tipo='substituir')
 union all select inicio,fim from ex where tipo in ('extra','substituir'))
 select distinct h from regra,turnos t, lateral generate_series(d+t.inicio,d+t.fim-dur,passo*interval '1 min') h
 where d between localtime_now::date and localtime_now::date+dias and h>=localtime_now+antecedencia*interval '1 hour'
 and not exists(select from ex where tipo='fechado' or (tipo='bloqueio' and d+inicio<h+dur and d+fim>h))
 and not exists(select from agendamentos a where a.prof=p and a.status<>'cancelado' and a.id is distinct from ignorar and tsrange(a.inicio,a.fim,'[)') && tsrange(h,h+dur,'[)'))
 order by 1
$$;
create function public.horarios(p uuid,s uuid,d date) returns setof text language sql stable security definer set search_path='' as $$
 select to_char(hora,'HH24:MI') from dg.slots(p,s,d)
$$;
create function public.reservar(p uuid,s uuid,h timestamp,n text,w text,manual boolean default false,editar uuid default null)
returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare b servicos; a agendamentos; cid uuid; tel text; adm boolean:=coalesce(manual,false);
begin
 if (adm or editar is not null) and not dg.dona() then raise exception 'Acesso restrito'; end if;
 tel:=regexp_replace(w,'[^0-9]','','g');
 if length(tel) in (12,13) and left(tel,2)='55' then tel:=substr(tel,3); end if;
 if tel is null or tel !~ '^[1-9][0-9][2-9][0-9]{7,8}$' or n is null or length(trim(n)) not between 2 and 100 then raise exception 'Confira nome e WhatsApp com DDD'; end if;
 if editar is not null then
 select * into strict a from agendamentos where id=editar and status in ('confirmado','aguardando') for update;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(tel,1));
 perform pg_advisory_xact_lock(hashtextextended(p::text,2));
 select * into strict b from servicos where id=s and ativo for share;
 if a.serv=s then b.duracao:=a.duracao; b.preco:=a.preco; b.nome:=a.servico; end if;
 if not exists(select from dg.slots(p,s,h::date,editar,b.duracao) where hora=h) then raise exception 'Horário indisponível'; end if;
 if not adm and editar is null then
 delete from booking_rate_limits where whatsapp=tel and instante<=now()-interval '1 hour';
 if (select count(*) from booking_rate_limits where whatsapp=tel)>=(select limite from configuracoes) then raise exception 'Limite de pedidos atingido. Tente mais tarde.'; end if;
 insert into booking_rate_limits(whatsapp) values(tel);
 end if;
 insert into clientes(nome,whatsapp) values(trim(n),tel) on conflict(whatsapp) do nothing returning id into cid;
 if cid is null then select id into cid from clientes where whatsapp=tel; end if;
 if editar is null then
 insert into agendamentos(prof,serv,cliente,nome,servico,inicio,fim,preco,duracao,status,origem)
 values(p,s,cid,trim(n),b.nome,h,h+b.duracao*interval '1 minute',b.preco,b.duracao,case when adm then 'confirmado' else 'aguardando' end,case when adm then 'painel' else 'site' end);
 else
 update agendamentos set prof=p,serv=s,cliente=cid,nome=trim(n),servico=b.nome,inicio=h,fim=h+b.duracao*interval '1 minute',preco=b.preco,duracao=b.duracao where id=editar;
 end if;
exception when exclusion_violation then raise exception 'Horário indisponível';
end $$;
create function public.situacao(reserva uuid, destino text, nota text default null) returns void language plpgsql security definer set search_path='' as $$
begin
 if not dg.dona() then raise exception 'Acesso restrito'; end if;
 update public.agendamentos set status=destino,observacao=nota where id=reserva and
 ((status='aguardando' and destino in ('confirmado','cancelado')) or (status='confirmado' and destino in ('concluido','cancelado')));
 if not found then raise exception 'Transição inválida. Atualize a agenda.'; end if;
end $$;
revoke all on all functions in schema dg from public,anon,authenticated;
grant execute on function dg.dona to authenticated;
revoke all on function public.catalogo, public.horarios, public.reservar, public.situacao from public,anon,authenticated;
grant execute on function public.catalogo, public.horarios, public.reservar to anon,authenticated;
grant execute on function public.situacao to authenticated;
insert into profissionais(id,nome,especialidade,foto) values('10000000-0000-4000-8000-000000000001','Dionésia','Nail designer e esteticista','dg1.jpeg');
insert into profissionais(id,nome,especialidade,foto) values('10000000-0000-4000-8000-000000000002','Márcia','Cabeleireira','marcia.png');
insert into profissionais(id,nome,especialidade,foto) values('10000000-0000-4000-8000-000000000003','Ingridy','Extensão de cílios','ingridy.png');
insert into servicos(id,nome,descricao,foto,preco) values('20000000-0000-4000-8000-000000000001','Alongamento em fibra de vidro','Alongamento natural, curvatura perfeita e durabilidade de até 30 dias com manutenção.','alongamento.png',150);
insert into profissionais_servicos values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
insert into servicos(id,nome,descricao,foto,preco) values('20000000-0000-4000-8000-000000000002','Banho de gel','Camada protetora que fortalece, evita quebras e mantém a esmaltação impecável por semanas.','banhodegel.png',90);
insert into profissionais_servicos values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002');
insert into servicos(id,nome,descricao,foto,preco) values('20000000-0000-4000-8000-000000000003','Esmaltação em gel e cutilagem','Cutilagem com acabamento limpo e gel que seca na hora e não descasca.','esmaltacaoemgel.png',70);
insert into profissionais_servicos values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003');
insert into servicos(id,nome,descricao,foto,preco) values('20000000-0000-4000-8000-000000000004','Manicure tradicional','Cutilagem delicada, formato perfeito e esmaltação tradicional.','manicure-tradicional.jpg',40);
insert into profissionais_servicos values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000004');
insert into servicos(id,nome,descricao,foto,preco) values('20000000-0000-4000-8000-000000000005','Esmaltação em gel nos pés','Cutilagem precisa e gel nos pés, com secagem imediata na cabine.','esmaltacaoemgelnope.png',60);
insert into profissionais_servicos values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000005');
insert into servicos(id,nome,descricao,foto,preco) values('20000000-0000-4000-8000-000000000006','Spa dos pés renovador','Higienização, esfoliação, hidratação intensa e massagem relaxante.','dg7.png',90);
insert into profissionais_servicos values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000006');
insert into servicos(id,nome,descricao,foto,preco) values('20000000-0000-4000-8000-000000000007','Spa labial','Hidratação profunda para lábios macios, uniformes e saudáveis.','dg2.png',40);
insert into profissionais_servicos values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000007');
insert into servicos(id,nome,descricao,foto,preco) values('20000000-0000-4000-8000-000000000008','Limpeza de pele profunda','Remoção de impurezas com extração delicada e hidratação para devolver a luminosidade.','dg8.png',120);
insert into profissionais_servicos values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000008');
insert into servicos(id,nome,descricao,foto,preco) values('20000000-0000-4000-8000-000000000009','Extensão de cílios','Fios leves e de alta qualidade, com mapeamento personalizado para o seu olho.','dg5.png',160);
insert into profissionais_servicos values('10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000009');
insert into servicos(id,nome,descricao,foto,preco) values('20000000-0000-4000-8000-000000000010','Tratamentos capilares e escova','Hidratação, nutrição e escova para devolver brilho e movimento aos fios.','dg6.png',80);
insert into profissionais_servicos values('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000010');
