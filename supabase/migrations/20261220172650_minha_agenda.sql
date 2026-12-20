-- Um comprovante por reserva. Nenhuma busca pública por nome, telefone ou UUID.
create table dg.links_agenda(
 reserva uuid primary key references public.agendamentos(id) on delete cascade,
 chave bytea not null unique,
 versao integer not null default 0
);
alter table dg.links_agenda enable row level security;
revoke all on dg.links_agenda from public,anon,authenticated;

create function dg.vincular_link() returns trigger language plpgsql security definer set search_path='' as $$
declare chave_hex text;
begin
 if tg_op='INSERT' then
  chave_hex:=current_setting('dg.chave_agenda',true);
  if new.origem='site' and chave_hex ~ '^[0-9a-f]{64}$' then
   insert into dg.links_agenda(reserva,chave) values(new.id,decode(chave_hex,'hex'));
   perform set_config('dg.chave_agenda','',true);
  end if;
 elsif new.cliente is distinct from old.cliente or new.nome is distinct from old.nome then
  delete from dg.links_agenda where reserva=new.id;
 else
  update dg.links_agenda set versao=versao+1 where reserva=new.id;
 end if;
 return new;
end $$;
revoke all on function dg.vincular_link from public,anon,authenticated;
create trigger comprovante after insert or update on public.agendamentos
 for each row execute function dg.vincular_link();

create function public.pedir_horario(p uuid,s uuid,h timestamp,n text,w text,avisos boolean)
returns jsonb language plpgsql set search_path='' as $$
declare token text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''); prazo timestamp;
begin
 perform set_config('dg.chave_agenda',encode(sha256(convert_to(token,'UTF8')),'hex'),true);
 prazo:=public.solicitar(p,s,h,n,w,avisos);
 if current_setting('dg.chave_agenda')<>'' then raise exception 'Falha ao emitir comprovante'; end if;
 return jsonb_build_object('chave',token,'prazo',prazo);
end $$;

create function dg.minha_agenda(chaves text[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(cardinality(chaves),0) not between 1 and 20 then return '[]';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object(
 'id',a.id,'nome',a.nome,'servico',a.servico,'profissional',p.nome,
 'inicio',a.inicio,'fim',a.fim,'versao',l.versao,
 'utc_inicio',a.inicio at time zone 'America/Sao_Paulo','utc_fim',a.fim at time zone 'America/Sao_Paulo',
 'status',case when a.status='aguardando' and a.expira<=now() then 'expirado' else coalesce(a.desfecho,a.status) end
 ) order by a.inicio),'[]'::jsonb)
 from dg.links_agenda l join public.agendamentos a on a.id=l.reserva join public.profissionais p on p.id=a.prof
 where l.chave in (select sha256(convert_to(k,'UTF8')) from unnest(chaves) k where k ~ '^[0-9a-f]{64}$')
 and a.fim>(now() at time zone 'America/Sao_Paulo')-interval '90 days');
end $$;
create function public.minha_agenda(chaves text[]) returns jsonb language sql stable set search_path='' as $$ select dg.minha_agenda(chaves) $$;

create function dg.renovar_link(reserva uuid) returns text language plpgsql security definer set search_path='' as $$
declare token text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
begin
 if dg.dona() is not true then raise exception 'Acesso restrito';end if;
 perform 1 from public.agendamentos a where a.id=$1 and a.fim>(now() at time zone 'America/Sao_Paulo')-interval '90 days' for update;
 if not found then raise exception 'Confira o prazo de consulta de 90 dias';end if;
 insert into dg.links_agenda(reserva,chave) values($1,sha256(convert_to(token,'UTF8')))
 on conflict on constraint links_agenda_pkey do update set chave=excluded.chave,versao=dg.links_agenda.versao+1;
 return token;
end $$;
create function public.renovar_link(reserva uuid) returns text language sql set search_path='' as $$ select dg.renovar_link(reserva) $$;

create function dg.retornos_devidos() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if dg.dona() is not true then raise exception 'Acesso restrito';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('cliente',a.cliente,'servico',a.servico,'estado',coalesce(m.entrega,m.estado)) order by a.fim),'[]'::jsonb)
 from public.agendamentos a left join public.mensagens m on m.reserva=a.id and m.tipo='retorno'
 where a.status='concluido' and dg.pode_retornar(a));
end $$;
create function public.retornos_devidos() returns jsonb language sql stable set search_path='' as $$select dg.retornos_devidos()$$;
revoke all on function public.pedir_horario,public.minha_agenda,dg.minha_agenda,public.renovar_link,dg.renovar_link,public.retornos_devidos,dg.retornos_devidos from public,anon,authenticated;
grant execute on function public.pedir_horario,public.minha_agenda,dg.minha_agenda to anon,authenticated;
grant execute on function public.renovar_link,dg.renovar_link,public.retornos_devidos,dg.retornos_devidos to authenticated;
