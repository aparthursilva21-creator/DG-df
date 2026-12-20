-- Atribuições confirmadas, mantendo serviços antigos inativos e IDs.
update public.profissionais set nome='Ingrid' where id='10000000-0000-4000-8000-000000000003' and nome='Ingridy';
insert into public.profissionais_servicos(prof,serv)
select '10000000-0000-4000-8000-000000000001',s.id from public.servicos s
where s.ativo and s.nome in ('Pé e mão simples','Pedicure simples','Manutenção de gel',
'Manutenção de gel com esmaltação em gel','Manutenção de fibra de vidro simples',
'Manutenção de fibra de vidro com esmaltação em gel','Sobrancelha') on conflict do nothing;

alter table public.clientes add column ativo boolean not null default true,
 add column retorno_autorizado timestamptz, add column ultimo_pedido timestamptz;
alter table public.servicos add column retorno_dias int not null default 0 check(retorno_dias between 0 and 3650);
alter table public.configuracoes add column retornos boolean not null default false,
 add column aviso1 int not null default 1440 check(aviso1 between 0 and 43200),
 add column aviso2 int not null default 30 check(aviso2 between 0 and 43200),
 add constraint ordem_avisos check(aviso1=0 or aviso1>aviso2);
grant update(retornos,aviso1,aviso2) on public.configuracoes to authenticated;
grant update(nome,whatsapp,ativo,retorno_autorizado) on public.clientes to authenticated;
alter table public.agendamentos add column importado boolean not null default false,
 add column notas_internas text,add column desfecho text check(desfecho in ('recusado','expirado','cancelado'));
create index agenda_cliente_inicio on public.agendamentos(cliente,inicio desc);
create table public.pedidos_privacidade(
 id uuid primary key default gen_random_uuid(),cliente uuid not null references public.clientes,
 tipo text not null check(tipo in ('consulta','correcao','exclusao')), criado timestamptz not null default now(),
 atendido boolean not null default false);
create index on public.pedidos_privacidade(cliente);
alter table public.pedidos_privacidade enable row level security;
revoke all on public.pedidos_privacidade from public,anon,authenticated;
grant select,insert(cliente,tipo),update(atendido) on public.pedidos_privacidade to authenticated;
create policy proprietaria on public.pedidos_privacidade for all to authenticated using ((select dg.dona())) with check ((select dg.dona()));
create trigger audit after insert or update on public.pedidos_privacidade for each row execute function dg.log();

-- Só a gestão pode corrigir a identidade e atestar a autorização de retorno.
create function dg.cadastro() returns trigger language plpgsql set search_path='' as $$
begin
 new.whatsapp:=regexp_replace(new.whatsapp,'[^0-9]','','g');
 if length(new.whatsapp) in (12,13) and left(new.whatsapp,2)='55' then new.whatsapp:=substr(new.whatsapp,3);end if;
 if new.whatsapp !~ '^[1-9][0-9][2-9][0-9]{7,8}$' or length(trim(new.nome)) not between 2 and 100 then
  raise exception 'Confira nome e WhatsApp com DDD';end if;
 if tg_op='UPDATE' and new.whatsapp<>old.whatsapp then new.retorno_autorizado=null;
 elsif new.retorno_autorizado is not null and new.retorno_autorizado is distinct from old.retorno_autorizado then
  new.retorno_autorizado=now();
 end if;
 return new;
end $$;
create trigger validar before insert or update of nome,whatsapp,retorno_autorizado on public.clientes for each row execute function dg.cadastro();

create function dg.contexto() returns trigger language plpgsql set search_path='' as $$
declare op jsonb:=nullif(current_setting('dg.manual',true),'')::jsonb;
begin
 if tg_op='INSERT' then
  update public.clientes set ultimo_pedido=now() where id=new.cliente;
 end if;
 if new.status='cancelado' then
  new.desfecho:=case when old.status='aguardando' and old.expira<=now() then 'expirado'
    when old.status='aguardando' then 'recusado' else coalesce(old.desfecho,'cancelado') end;
 elsif op is not null and dg.dona() then
  new.notas_internas:=nullif(trim(op->>'notas'),'');
  if tg_op='INSERT' then new.importado:=coalesce((op->>'importado')::boolean,false);end if;
  if (op->>'avisos')::boolean and not new.importado then new.consentimento=now();
  else new.consentimento=null;end if;
 end if;
 if new.status='aguardando' then new.expira=least(new.expira,new.inicio at time zone 'America/Sao_Paulo');end if;
 return new;
end $$;
create trigger z_contexto before insert or update on public.agendamentos for each row execute function dg.contexto();
-- Mesma reserva transacional para criação, edição e lote. A importação nunca envia avisos.
create function public.salvar_agenda(itens jsonb, importar boolean default false) returns int
language plpgsql set search_path='' as $$
declare item jsonb; total int:=jsonb_array_length(itens);
begin
 if not dg.dona() then raise exception 'Acesso restrito';end if;
 if importar is null or total is null or total not between 1 and 100 or (not importar and total<>1) then raise exception 'Confira a quantidade de registros';end if;
 for item in select value from jsonb_array_elements(itens) loop
  if importar and item->>'editar' is not null then raise exception 'Confira o lote';end if;
  perform set_config('dg.manual',jsonb_build_object('importado',importar,'notas',item->>'notas','avisos',coalesce((item->>'avisos')::boolean,false))::text,true);
  perform public.reservar((item->>'p')::uuid,(item->>'s')::uuid,(item->>'h')::timestamp,item->>'n',item->>'w',true,(item->>'editar')::uuid);
  perform set_config('dg.manual','',true);
 end loop;
 return total;
end $$;
revoke all on function public.salvar_agenda from public,anon;
grant execute on function public.salvar_agenda to authenticated;

-- Sinal sem identificadores de clientes ou da reserva para recarregar vagas.
create table public.revisao_agenda(id boolean primary key check(id),versao bigint not null);
insert into public.revisao_agenda values(true,1);
alter table public.revisao_agenda enable row level security;
revoke all on public.revisao_agenda from public,anon,authenticated;
grant select on public.revisao_agenda to anon,authenticated;
create policy leitura on public.revisao_agenda for select to anon,authenticated using(true);
create function dg.sinal() returns trigger language plpgsql security definer set search_path='' as $$
begin update public.revisao_agenda set versao=versao+1 where id;return null;end $$;
do $$ declare t text;
begin
 foreach t in array array['agendamentos','horarios_profissionais','bloqueios_agenda','profissionais_servicos','servicos','profissionais','configuracoes'] loop
 execute format('create trigger sinal after insert or update or delete on public.%I for each row execute function dg.sinal()',t);
 end loop;
 if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables) then
  alter publication supabase_realtime add table public.revisao_agenda;
 end if;
end $$;
revoke all on function dg.sinal,dg.cadastro,dg.contexto from public,anon,authenticated;

-- Estende os tipos da fila existente, sem remover registros.
alter table public.mensagens drop constraint mensagens_tipo_check,
 add constraint mensagens_tipo_check check(tipo in ('confirmacao','amanha','breve','pedido','cancelamento','retorno','recusa')),
 add column entrega text;
create unique index retorno_unico on public.mensagens(reserva) where tipo='retorno';
create index mensagens_referencia on public.mensagens(referencia) where referencia is not null;
create or replace function dg.programar() returns trigger language plpgsql set search_path='' as $$
declare hora timestamptz:=new.inicio at time zone 'America/Sao_Paulo';cfg public.configuracoes;
begin
 if tg_op='UPDATE' and (new.status,new.inicio,new.serv,new.prof,new.cliente,new.consentimento) is not distinct from
 (old.status,old.inicio,old.serv,old.prof,old.cliente,old.consentimento) then return null;end if;
 update public.mensagens set estado='cancelada',atualizado=now()
 where reserva=new.id and estado in ('pendente','processando') and tipo<>'retorno';
 if new.consentimento is null then return null;end if;
 if new.status='confirmado' and hora>now() then
  select * into strict cfg from public.configuracoes;
  insert into public.mensagens(reserva,tipo,enviar_em)
  select new.id,t,d from (values ('confirmacao',now()),('amanha',hora-cfg.aviso1*interval '1 min'),('breve',hora-cfg.aviso2*interval '1 min')) v(t,d)
  where d>=now() and d<hora;
 elsif new.status='aguardando' and tg_op='INSERT' then
  insert into public.mensagens(reserva,tipo,enviar_em) values(new.id,'pedido',now());
 elsif new.status='cancelado' and new.desfecho in ('cancelado','recusado') and old.status<>'cancelado' then
  insert into public.mensagens(reserva,tipo,enviar_em) values(new.id,case when new.desfecho='recusado' then 'recusa' else 'cancelamento' end,now());
 end if;
 return null;
end $$;

create function dg.pode_retornar(a public.agendamentos) returns boolean language sql stable set search_path='' as $$
 select a.status='concluido' and exists(
  select from public.clientes c,public.servicos s,public.configuracoes cfg
  where c.id=a.cliente and c.ativo and c.retorno_autorizado is not null and cfg.retornos
   and s.id=a.serv and s.ativo and s.retorno_dias>0 and c.whatsapp ~ '^[1-9][0-9][2-9][0-9]{7,8}$'
   and a.fim+s.retorno_dias*interval '1 day'<=now() at time zone cfg.fuso
   and not exists(select from public.agendamentos b where b.cliente=a.cliente and
    ((b.status='concluido' and (b.inicio,b.id)>(a.inicio,a.id)) or
     (b.status in ('aguardando','confirmado') and b.fim>now() at time zone cfg.fuso))))
$$;
create function dg.retornos() returns void language sql security definer set search_path='' as $$
 insert into public.mensagens(reserva,tipo,enviar_em)
 select a.id,'retorno',now() from public.agendamentos a where a.status='concluido' and dg.pode_retornar(a)
 on conflict do nothing
$$;
create function dg.troca_contato() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.whatsapp<>new.whatsapp or not new.ativo then
  update public.agendamentos set consentimento=null where cliente=new.id and consentimento is not null;
 end if;
 update public.mensagens m set estado='cancelada',atualizado=now() from public.agendamentos a
 where a.id=m.reserva and a.cliente=new.id and m.estado in ('pendente','processando')
 and (not new.ativo or old.whatsapp<>new.whatsapp or (m.tipo='retorno' and new.retorno_autorizado is null));
 return null;
end $$;
create trigger contato after update of whatsapp,ativo,retorno_autorizado on public.clientes for each row execute function dg.troca_contato();
revoke all on function dg.troca_contato,dg.pode_retornar,dg.retornos from public,anon,authenticated;

create or replace function public.proxima_mensagem() returns jsonb language plpgsql security definer set search_path='' as $$
declare tarefa public.mensagens; dados jsonb;
begin
 update public.mensagens set estado='erro',atualizado=now() where estado='processando' and atualizado<now()-interval '10 minutes';
 loop
  select * into tarefa from public.mensagens where estado='pendente' and enviar_em<=now()
   order by enviar_em limit 1 for update skip locked;
  if not found then return null;end if;
  select jsonb_build_object('id',tarefa.id,'tipo',tarefa.tipo,'nome',c.nome,'servico',a.servico,'profissional',p.nome,
   'dia',to_char(a.inicio,'DD/MM/YYYY'),'hora',to_char(a.inicio,'HH24:MI'),'tel','55'||c.whatsapp) into dados
  from public.agendamentos a join public.clientes c on c.id=a.cliente join public.profissionais p on p.id=a.prof
  where a.id=tarefa.reserva and c.ativo and c.whatsapp ~ '^[1-9][0-9][2-9][0-9]{7,8}$' and
  case when tarefa.tipo='retorno' then dg.pode_retornar(a)
   when a.consentimento is null then false
   when tarefa.tipo in ('cancelamento','recusa') then a.status='cancelado' and tarefa.enviar_em>now()-interval '30 min'
   when tarefa.tipo='pedido' then a.status='aguardando' and a.expira>now() and tarefa.enviar_em>now()-interval '10 min'
   else a.status='confirmado' and a.inicio>now() at time zone 'America/Sao_Paulo' and tarefa.enviar_em>
     now()-case when tarefa.tipo='confirmacao' then interval '30 min' else interval '10 min' end end;
  if dados is not null then
   update public.mensagens set estado='processando',atualizado=now() where id=tarefa.id;
   return dados;
  end if;
  update public.mensagens set estado='vencida',atualizado=now() where id=tarefa.id;
 end loop;
end $$;
do $$begin
 if exists(select from pg_extension where extname='pg_cron') then
  perform cron.schedule('dg-retornos','*/15 * * * *','select dg.retornos()');
 end if;
end $$;
