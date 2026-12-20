-- Somente no cluster descartável de tests/local.sh
begin;
insert into bloqueios_agenda(prof,data,inicio,fim,tipo)
values ('10000000-0000-4000-8000-000000000001',(now() at time zone 'America/Sao_Paulo')::date+10,'09:00','17:00','extra');
set local role anon;
do $$
declare p uuid:='10000000-0000-4000-8000-000000000001'; s uuid:='20000000-0000-4000-8000-000000000001';
d date:=(now() at time zone 'America/Sao_Paulo')::date+10; k text; other_key text; result jsonb;
begin
 assert not has_table_privilege('dg.links_agenda','select');
 assert not has_function_privilege('public.situacao(uuid,text,text)','execute');
 assert not has_function_privilege('public.renovar_link(uuid)','execute');
 k:=pedir_horario(p,s,d+time '09:00','Local A','61900000009',false)->>'chave';
 other_key:=pedir_horario(p,s,d+time '11:00','Local B','+55 (61) 90000-0009',false)->>'chave';
 assert length(k)=64 and k<>other_key;
 assert minha_agenda(array['61900000009',repeat('0',64)])='[]'::jsonb;
 result:=minha_agenda(array[k]);
 assert jsonb_array_length(result)=1 and result->0->>'nome'='Local A';
 assert not (result->0 ?| array['whatsapp','preco','notas_internas','cliente','observacao']);
 assert jsonb_array_length(minha_agenda(array[k,other_key]))=2;
 perform set_config('test.link',k,true);
end $$;
reset role;
do $$ begin
 assert (select count(*) from public.clientes where whatsapp='61900000009')=1;
end $$;
select set_config('test.uid',id::text,true) from auth.users where email='other@example.invalid';
set local role authenticated;
do $$ begin
 assert not acesso_painel();
 assert not exists(select from clientes);
 begin
  perform renovar_link(gen_random_uuid());
  raise exception 'Acesso indevido';
 exception when raise_exception then assert sqlerrm='Acesso restrito';end;
end $$;
reset role;
select set_config('test.uid',id::text,true) from profiles;
set local role authenticated;
do $$ declare k text:=current_setting('test.link'); r uuid; novo text; begin
 r:=(minha_agenda(array[k])->0->>'id')::uuid;
 novo:=renovar_link(r);
 assert minha_agenda(array[k])='[]'::jsonb;
 assert minha_agenda(array[novo])->0->>'status'='aguardando';
 assert retornos_devidos()='[]'::jsonb;
 perform situacao(r,'cancelado',null);
 assert minha_agenda(array[novo])->0->>'status'='recusado';
 assert exists(select from historico_agendamentos where registro=r and autor=current_setting('test.uid')::uuid);
end $$;
rollback;
