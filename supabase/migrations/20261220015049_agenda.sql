-- Somente um operador pode vincular o perfil. Login nunca grava.
create or replace function dg.acesso_painel() returns boolean
language sql stable security definer set search_path='' as $$ select dg.dona() $$;

alter table public.servicos add column a_partir boolean not null default false;
alter table public.agendamentos add column a_partir boolean not null default false;

-- Guarda a modalidade de preço junto com o valor histórico.
create function dg.preco_reserva() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' or new.serv is distinct from old.serv then
  select a_partir into strict new.a_partir from public.servicos where id=new.serv;
 end if;
 return new;
end $$;
revoke all on function dg.preco_reserva() from public,anon,authenticated;
create trigger preco_reserva before insert or update of serv on public.agendamentos
for each row execute function dg.preco_reserva();

-- A antecedência é exigida no pedido, sem impedir aprovação perto do início.
create function dg.janelas(p uuid,s uuid,d date,ignorar uuid,minutos int,aprovacao boolean)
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
 where d between localtime_now::date and localtime_now::date+dias and h>localtime_now and h>=localtime_now+(case when aprovacao then 0 else antecedencia end)*interval '1 hour'
 and not exists(select from ex where tipo='fechado' or (tipo='bloqueio' and d+inicio<h+dur and d+fim>h))
 and not exists(select from agendamentos a where a.prof=p and a.status<>'cancelado' and a.id is distinct from ignorar and tsrange(a.inicio,a.fim,'[)') && tsrange(h,h+dur,'[)'))
 order by 1
$$;
revoke all on function dg.janelas from public,anon,authenticated;
create or replace function dg.slots(p uuid,s uuid,d date,ignorar uuid default null,minutos int default null)
returns table(hora timestamp) language sql stable set search_path='' as $$
 select * from dg.janelas(p,s,d,ignorar,minutos,false)
$$;

create or replace function dg.situacao(reserva uuid, destino text, nota text default null)
returns void language plpgsql security definer set search_path='' as $$
declare a public.agendamentos;
begin
 if not dg.dona() then raise exception 'Acesso restrito'; end if;
 if destino='confirmado' then
  select * into a from public.agendamentos where id=reserva and status='aguardando' for update;
  if not found then raise exception 'Transição inválida. Atualize a agenda.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(a.prof::text,2));
  if not exists(select from dg.janelas(a.prof,a.serv,a.inicio::date,a.id,a.duracao,true) where hora=a.inicio) then
   raise exception 'Horário indisponível. Confira bloqueios, expediente e serviço antes de aprovar.';
  end if;
 end if;
 update public.agendamentos set status=destino,observacao=nota where id=reserva and
 ((status='aguardando' and destino in ('confirmado','cancelado')) or (status='confirmado' and destino in ('concluido','cancelado')));
 if not found then raise exception 'Transição inválida. Atualize a agenda.'; end if;
end $$;

-- Preservar os vínculos e o histórico dos registros anteriores.
update public.servicos set ativo=false where id::text in (
 '20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000006',
 '20000000-0000-4000-8000-000000000007','20000000-0000-4000-8000-000000000009',
 '20000000-0000-4000-8000-000000000010');
update public.servicos s set nome=v.nome,preco=v.preco,duracao=v.minutos,a_partir=v.num=1
from (values (1,'Aplicação de fibra de vidro',180,120),
 (3,'Manicure com esmaltação em gel',60,40),(4,'Manicure simples',35,30),
 (5,'Pedicure com esmaltação em gel',45,30),(8,'Limpeza de pele',150,90)) v(num,nome,preco,minutos)
where s.id=('20000000-0000-4000-8000-00000000000'||v.num)::uuid;

insert into public.servicos(nome,preco,duracao)
select * from (values ('Pé e mão simples',55,60),('Pedicure simples',35,30),
 ('Manutenção de gel',110,60),('Manutenção de gel com esmaltação em gel',135,60),
 ('Manutenção de fibra de vidro simples',125,80),
 ('Manutenção de fibra de vidro com esmaltação em gel',160,80),('Sobrancelha',45,30)) v(n,p,m)
where not exists(select from public.servicos where lower(trim(nome))=lower(v.n));
create or replace function dg.catalogo() returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('servicos',coalesce((select jsonb_agg(to_jsonb(s)-'firebase_id' order by criado,nome) from servicos s where ativo),'[]'),
 'profissionais',coalesce((select jsonb_agg(to_jsonb(p)-'firebase_id' order by nome) from profissionais p where ativo),'[]'),
 'vinculos',coalesce((select jsonb_agg(v) from profissionais_servicos v join profissionais p on p.id=v.prof join servicos s on s.id=v.serv where p.ativo and s.ativo),'[]'),
 'expediente',array(select prof from horarios_profissionais union select prof from bloqueios_agenda where tipo in ('extra','substituir') and data>=(now() at time zone fuso)::date),'hoje',(now() at time zone fuso)::date,'ate',(now() at time zone fuso)::date+dias) from configuracoes
$$;
