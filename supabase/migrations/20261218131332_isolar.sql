-- API publica sem privilégios próprios. dg não deve ser exposto pelo PostgREST.
alter function public.catalogo() set schema dg;
alter function public.horarios(uuid,uuid,date) set schema dg;
alter function public.reservar(uuid,uuid,timestamp,text,text,boolean,uuid) set schema dg;
alter function public.situacao(uuid,text,text) set schema dg;
create function public.catalogo() returns jsonb language sql stable set search_path='' as $$ select dg.catalogo() $$;
create function public.horarios(p uuid,s uuid,d date) returns setof text language sql stable set search_path='' as $$ select * from dg.horarios(p,s,d) $$;
create function public.reservar(p uuid,s uuid,h timestamp,n text,w text,manual boolean default false,editar uuid default null)
returns void language sql set search_path='' as $$ select dg.reservar(p,s,h,n,w,manual,editar) $$;
create function public.situacao(reserva uuid,destino text,nota text default null)
returns void language sql set search_path='' as $$ select dg.situacao(reserva,destino,nota) $$;
revoke all on function public.catalogo,public.horarios,public.reservar,public.situacao from public,anon,authenticated;
grant execute on function public.catalogo,public.horarios,public.reservar to anon,authenticated;
grant execute on function public.situacao to authenticated;
create index on atendimentos(prof);
create index on atendimentos(serv);
create index on agendamentos(prof);
-- Serializa mudanças da agenda com as reservas da mesma profissional.
create function dg.travar() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op <> 'INSERT' then perform pg_advisory_xact_lock(hashtextextended(old.prof::text,2)); end if;
 if tg_op <> 'DELETE' then perform pg_advisory_xact_lock(hashtextextended(new.prof::text,2)); return new; end if;
 return old;
end $$;
revoke all on function dg.travar from public,anon,authenticated;
create trigger travar before insert or update or delete on horarios_profissionais for each row execute function dg.travar();
create trigger travar before insert or update or delete on bloqueios_agenda for each row execute function dg.travar();
create trigger travar before insert or update or delete on profissionais_servicos for each row execute function dg.travar();
