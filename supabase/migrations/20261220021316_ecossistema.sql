alter table public.configuracoes add column validade_min int not null default 0 check(validade_min between 0 and 525600);
grant update(validade_min) on public.configuracoes to authenticated;
grant insert(nome,whatsapp) on public.clientes to authenticated;
alter table public.agendamentos add column expira timestamptz, add column consentimento timestamptz;
create index pendencias_validade on public.agendamentos(expira) where status='aguardando';

-- Computus gregoriano para Sexta-Feira Santa e Corpus Christi.
create function dg.pascoa(y integer) returns date language plpgsql immutable set search_path='' as $$
declare a int:=y%19; b int:=y/100; c int:=y%100;
 h int:=(19*a+b-b/4-(b-(b+8)/25+1)/3+15)%30;
 l int:=(32+2*(b%4)+2*(c/4)-h-c%4)%7;
 n int:=h+l-7*((a+11*h+22*l)/451)+114;
begin return make_date(y,n/31,n%31+1); end $$;
revoke all on function dg.pascoa from public,anon,authenticated;
create function dg.especial(d date) returns boolean language sql stable set search_path='' as $$
 select extract(dow from d)=0 or d-dg.pascoa(extract(year from d)::int) in (-2,60) or to_char(d,'MM-DD') in
 ('01-01','04-21','05-01','09-07','10-12','11-02','11-15','11-20','11-30','12-25')
$$;
revoke all on function dg.especial from public,anon,authenticated;
create function public.dias_especiais() returns setof date language sql stable security definer set search_path='' as $$
 select d from (select (now() at time zone 'America/Sao_Paulo')::date+i d from generate_series(-366,366) i) x where dg.especial(d) and dg.dona()
$$;
revoke all on function public.dias_especiais from public,anon;
grant execute on function public.dias_especiais to authenticated;
create or replace function dg.janelas(p uuid,s uuid,d date,ignorar uuid,minutos int,aprovacao boolean)
returns table(hora timestamp) language sql stable set search_path=pg_catalog,public,pg_temp as $$
 with regra as (
 select c.*,coalesce(minutos,b.duracao)*interval '1 min' dur,now() at time zone c.fuso localtime_now
 from configuracoes c, profissionais_servicos v join profissionais a on a.id=v.prof join servicos b on b.id=v.serv
 where a.ativo and b.ativo and v.prof=p and v.serv=s),
 ex as (select * from bloqueios_agenda where prof=p and data=d),
 turnos as (select inicio,fim from horarios_profissionais where not dg.especial(d) and prof=p and dia=extract(dow from d)
 and not exists(select from ex where tipo='substituir')
 union all select inicio,fim from ex where tipo in ('extra','substituir'))
 select distinct h from regra,turnos t, lateral generate_series(d+t.inicio,d+t.fim-dur,passo*interval '1 min') h
 where d between localtime_now::date and localtime_now::date+dias and h>localtime_now and h>=localtime_now+(case when aprovacao then 0 else antecedencia end)*interval '1 hour'
 and not exists(select from ex where tipo='fechado' or (tipo='bloqueio' and d+inicio<h+dur and d+fim>h))
 and not exists(select from agendamentos a where a.prof=p and a.status<>'cancelado' and (a.status<>'aguardando' or a.expira is null or a.expira>now()) and a.id is distinct from ignorar and tsrange(a.inicio,a.fim,'[)') && tsrange(h,h+dur,'[)'))
 order by 1
$$;
create or replace function dg.catalogo() returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('servicos',coalesce((select jsonb_agg(to_jsonb(s)-'firebase_id'-'preco'-'a_partir' order by criado,nome) from servicos s where ativo),'[]'),
 'profissionais',coalesce((select jsonb_agg(to_jsonb(p)-'firebase_id' order by nome) from profissionais p where ativo),'[]'),
 'vinculos',coalesce((select jsonb_agg(v) from profissionais_servicos v join profissionais p on p.id=v.prof join servicos s on s.id=v.serv where p.ativo and s.ativo),'[]'),
 'expediente',array(select prof from horarios_profissionais union select prof from bloqueios_agenda where tipo in ('extra','substituir') and data>=(now() at time zone fuso)::date),'hoje',(now() at time zone fuso)::date,'ate',(now() at time zone fuso)::date+dias) from configuracoes
$$;
create function public.dias_livres(p uuid,s uuid,mes date) returns setof date
language sql stable set search_path='' as $$
 select mes+i from generate_series(0,30) i where date_trunc('month',(mes+i)::timestamp)=mes::timestamp
 and exists(select from public.horarios(p,s,mes+i)) order by 1
$$;
revoke all on function public.dias_livres from public;
grant execute on function public.dias_livres to anon,authenticated;

create function dg.expirar() returns void language sql security definer set search_path='' as $$
 update public.agendamentos set status='cancelado',observacao='Pedido expirado'
 where status='aguardando' and expira<=now()
$$;
revoke all on function dg.expirar from public,anon,authenticated;
create function dg.prazo() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
  perform dg.expirar();
  if new.status='aguardando' then
   select least(new.inicio at time zone fuso,now()+nullif(validade_min,0)*interval '1 minute')
   into new.expira from public.configuracoes;
   if current_setting('dg.avisos',true)='sim' then new.consentimento=now(); end if;
   perform set_config('dg.prazo',new.expira::text,true);
  end if;
 else
  if old.status='aguardando' and old.expira<=now() and new.status<>'cancelado' then
   raise exception 'Horário indisponível. Pedido expirado.';
  end if;
  if new.cliente<>old.cliente then new.consentimento=null; end if;
  if new.status<>'aguardando' then new.expira=null; end if;
 end if;
 return new;
end $$;
revoke all on function dg.prazo from public,anon,authenticated;
create trigger prazo before insert or update on public.agendamentos for each row execute function dg.prazo();

create function public.solicitar(p uuid,s uuid,h timestamp,n text,w text,avisos boolean)
returns timestamp language plpgsql set search_path='' as $$
begin
 perform set_config('dg.avisos',case when avisos then 'sim' else 'nao' end,true);
 perform public.reservar(p,s,h,n,w);
 perform set_config('dg.avisos','nao',true);
 return current_setting('dg.prazo')::timestamptz at time zone 'America/Sao_Paulo';
end $$;
revoke all on function public.solicitar from public;
grant execute on function public.solicitar to anon,authenticated;

create table public.mensagens(
 id uuid primary key default gen_random_uuid(), reserva uuid not null references public.agendamentos,
 tipo text not null check(tipo in ('confirmacao','amanha','breve')), enviar_em timestamptz not null,
 estado text not null default 'pendente' check(estado in ('pendente','processando','aceita','erro','cancelada','vencida')),
 atualizado timestamptz not null default now(), referencia text);
create index mensagens_reserva on public.mensagens(reserva);
create index mensagens_prontas on public.mensagens(enviar_em) where estado='pendente';
alter table public.mensagens enable row level security;
revoke all on public.mensagens from public,anon,authenticated;
grant select on public.mensagens to authenticated;
create policy proprietaria on public.mensagens for select to authenticated using ((select dg.dona()));

create function dg.programar() returns trigger language plpgsql set search_path='' as $$
declare hora timestamptz:=new.inicio at time zone 'America/Sao_Paulo';
begin
 if tg_op='UPDATE' and (new.status,new.inicio,new.serv,new.cliente,new.consentimento) is not distinct from
 (old.status,old.inicio,old.serv,old.cliente,old.consentimento) then return null;end if;
 update public.mensagens set estado='cancelada',atualizado=now()
 where reserva=new.id and estado in ('pendente','processando');
 if new.status='confirmado' and new.consentimento is not null and hora>now() then
  insert into public.mensagens(reserva,tipo,enviar_em)
  select new.id,t,d from (values ('confirmacao',now()),('amanha',hora-interval '24 hours'),('breve',hora-interval '30 minutes')) v(t,d)
  where d>=now();
 end if;
 return null;
end $$;
revoke all on function dg.programar from public,anon,authenticated;
create trigger avisos after insert or update on public.agendamentos for each row execute function dg.programar();

create function dg.retirar(reserva_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not dg.dona() then raise exception 'Acesso restrito';end if;
 update public.agendamentos set consentimento=null where id=reserva_id;
end $$;
create function public.retirar_avisos(reserva_id uuid) returns void language sql set search_path='' as $$ select dg.retirar(reserva_id) $$;
revoke all on function dg.retirar,public.retirar_avisos from public,anon,authenticated;
grant execute on function dg.retirar,public.retirar_avisos to authenticated;

-- Somente o worker. Não repetir automaticamente um envio de resultado incerto.
create function public.proxima_mensagem() returns jsonb language plpgsql security definer set search_path='' as $$
declare tarefa public.mensagens;
begin
 update public.mensagens set estado='erro',atualizado=now() where estado='processando' and atualizado<now()-interval '10 minutes';
 update public.mensagens m set estado='vencida',atualizado=now() from public.agendamentos a
 where m.reserva=a.id and m.estado='pendente' and (a.inicio<=now() at time zone 'America/Sao_Paulo' or
 (m.tipo<>'confirmacao' and m.enviar_em<now()-interval '10 minutes') or
 (m.tipo='confirmacao' and m.enviar_em<now()-interval '30 minutes'));
 select m.* into tarefa from public.mensagens m join public.agendamentos a on a.id=m.reserva
 where m.estado='pendente' and m.enviar_em<=now() and a.status='confirmado' and a.consentimento is not null
 order by m.enviar_em limit 1 for update of m skip locked;
 if not found then return null;end if;
 update public.mensagens set estado='processando',atualizado=now() where id=tarefa.id;
 return (select jsonb_build_object('id',tarefa.id,'tipo',tarefa.tipo,'nome',a.nome,'servico',a.servico,
 'dia',to_char(a.inicio,'DD/MM/YYYY'),'hora',to_char(a.inicio,'HH24:MI'),'tel','55'||c.whatsapp)
 from public.agendamentos a join public.clientes c on c.id=a.cliente where a.id=tarefa.reserva);
end $$;
revoke all on function public.proxima_mensagem from public,anon,authenticated;
grant execute on function public.proxima_mensagem to service_role;
grant select,update on public.mensagens to service_role;
do $$begin
 if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables) then
  if not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='agendamentos') then
   alter publication supabase_realtime add table public.agendamentos;
  end if;
 end if;
end $$;

-- Em Supabase, expiração independente do navegador e disparo somente após ativação no Vault.
do $setup$
begin
 if exists(select from pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron;
  create extension if not exists pg_net with schema extensions;
  perform cron.schedule('dg-expirar','* * * * *','select dg.expirar()');
  perform cron.schedule('dg-avisos','* * * * *',$job$
   select net.http_post(
    url:='https://fcmjwzlbeqlsxvravwxu.supabase.co/functions/v1/dg-avisos',
    headers:=jsonb_build_object('Content-Type','application/json','x-dg-cron',decrypted_secret),
    body:='{}'::jsonb,timeout_milliseconds:=90000)
   from vault.decrypted_secrets where name='dg_cron' and length(decrypted_secret)>=32
   and exists(select from public.mensagens where (estado='pendente' and enviar_em<=now()) or estado='processando')
  $job$);
 end if;
end $setup$;
