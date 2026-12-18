-- A autorização é provisionada pelo operador no banco, fora do Git.
create table dg.autorizacao (
 unica boolean primary key default true check(unica),
 email text not null check(email=lower(trim(email)) and email<>'')
);
revoke all on dg.autorizacao from public,anon,authenticated;
alter table dg.autorizacao enable row level security;

create function dg.google_autorizado() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(auth.jwt()->'app_metadata'->>'provider'='google',false)
 and exists (
  select from auth.users u
  join auth.identities i on i.user_id=u.id and i.provider='google'
  join dg.autorizacao a on a.email=lower(u.email)
  where u.id=auth.uid() and u.email_confirmed_at is not null
    and lower(i.identity_data->>'email')=a.email
    and i.identity_data->>'email_verified'='true'
    and u.deleted_at is null
 )
$$;
create or replace function dg.dona() returns boolean
language sql stable security definer set search_path='' as $$
 select dg.google_autorizado() and exists(select from public.profiles where id=auth.uid())
$$;

-- Vincula somente o UUID já autenticado por Google, sem criar usuário Auth.
create function dg.acesso_painel() returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not dg.google_autorizado() then return false; end if;
 insert into public.profiles(id) values(auth.uid()) on conflict do nothing;
 return dg.dona();
end $$;
create function public.acesso_painel() returns boolean
language sql set search_path='' as $$ select dg.acesso_painel() $$;
revoke all on function dg.google_autorizado(),dg.acesso_painel(),public.acesso_painel() from public,anon,authenticated;
grant execute on function dg.acesso_painel(),public.acesso_painel() to authenticated;
