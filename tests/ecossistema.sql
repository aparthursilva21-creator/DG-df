begin;
do $$
declare
 p uuid:='10000000-0000-4000-8000-000000000001';
 s uuid:='20000000-0000-4000-8000-000000000001';
 d date:=date_trunc('week',now() at time zone 'America/Sao_Paulo')::date+13;
 a uuid; t timestamp:=d+time '10:00'; tarefa jsonb;
begin
 assert dg.especial(date '2027-03-26');assert dg.especial(date '2027-05-27');
 assert not exists(select from jsonb_array_elements(catalogo()->'servicos') x where x?'preco' or x?'a_partir');
 assert not has_function_privilege('anon','public.proxima_mensagem()','execute');
 assert not has_table_privilege('anon','public.mensagens','select');
 insert into horarios_profissionais(prof,dia,inicio,fim) values(p,0,'10:00','12:00');
 assert not exists(select from horarios(p,s,d));
 insert into bloqueios_agenda(prof,data,inicio,fim,tipo) values(p,d,'10:00','12:00','extra');
 assert (select count(*) from horarios(p,s,d))=1;
 update configuracoes set validade_min=15;
 assert solicitar(p,s,t,'Teste local','61955555555',false)=(now()+interval '15 minutes') at time zone 'America/Sao_Paulo';
 select id into strict a from agendamentos where inicio=t;
 update agendamentos set expira=now()-interval '1 minute' where id=a;
 assert exists(select from horarios(p,s,d));
 perform solicitar(p,s,t,'Nova cliente','61955555556',true);
 assert exists(select from agendamentos where id=a and status='cancelado');
 select id into strict a from agendamentos where inicio=t and status='aguardando';
 perform situacao(a,'confirmado');
 tarefa:=proxima_mensagem();
 assert tarefa->>'tipo'='confirmacao';
 assert proxima_mensagem() is null;
 perform retirar_avisos(a);
 assert not exists(select from mensagens where reserva=a and estado<>'cancelada');
 perform situacao(a,'cancelado');
 perform solicitar(p,s,t,'Sem avisos','61955555557',false);
 select id into strict a from agendamentos where inicio=t and status='aguardando';
 perform situacao(a,'cancelado');
 assert exists(select from horarios(p,s,d));
 assert not exists(select from mensagens where reserva=a);
end $$;
rollback;
