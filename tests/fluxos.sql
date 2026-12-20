-- Transação de teste em banco descartável com perfil proprietário já provisionado.
begin;
select set_config('test.uid',(select id::text from profiles),true);
set local role authenticated;
do $$
declare
 p uuid; s uuid; d date:=(now() at time zone 'America/Sao_Paulo')::date+3;
 m int; a uuid; h timestamp:=d+time '09:00'; t text:='61900000000'; b uuid;
begin
 while dg.especial(d) loop d=d+1;end loop; h=d+time '09:00';
 insert into profissionais(nome,especialidade) values('Teste local','Teste') returning id into p;
 insert into servicos(nome,preco) values('Teste local',12) returning id into s;
 update profissionais set nome='Teste local 2' where id=p;
 insert into profissionais_servicos values(p,s);
 assert not exists(select from horarios(p,s,d));
 insert into horarios_profissionais(prof,dia,inicio,fim) values(p,extract(dow from d),'09:00','17:00');
 foreach m in array array[30,40,60,80,90,120] loop
  update servicos set duracao=m where id=s;
  assert (select count(*) from horarios(p,s,d))=(480-m)/30+1;
  assert not exists(select from horarios(p,s,d) slot where slot::time + m*interval '1 minute'>time '17:00');
 end loop;
 update servicos set duracao=60 where id=s;
 assert (select count(*) from horarios(p,s,d))=15;
 insert into bloqueios_agenda(prof,data,tipo,inicio,fim) values(p,d,'bloqueio','10:00','11:00') returning id into b;
 assert (select count(*) from horarios(p,s,d))=12;
 update bloqueios_agenda set tipo='fechado' where id=b;
 assert not exists(select from horarios(p,s,d));
 update bloqueios_agenda set tipo='substituir' where id=b;
 assert (select count(*) from horarios(p,s,d))=1;
 delete from bloqueios_agenda where id=b;
 perform reservar(p,s,h,'Teste',t);
 select id into strict a from agendamentos where prof=p and status='aguardando' and duracao=60;
 assert (select count(*) from horarios(p,s,d))=13;
 begin
 perform reservar(p,s,h+interval '30 minutes','Teste',t);
 raise exception 'Conflito aceito';
 exception when raise_exception then if sqlerrm<>'Horário indisponível' then raise; end if;end;
 insert into bloqueios_agenda(prof,data,tipo,inicio,fim) values(p,d,'bloqueio','09:50','10:10') returning id into b;
 begin
  perform situacao(a,'confirmado');
  raise exception 'Aprovado com bloqueio';
 exception when raise_exception then if sqlerrm not like 'Horário indisponível%' then raise; end if;end;
 delete from bloqueios_agenda where id=b;
 perform situacao(a,'confirmado');
 perform situacao(a,'cancelado');
 assert (select count(*) from horarios(p,s,d))=15;
 perform reservar(p,s,h,'Teste','+55 '||t,true);
 select id into strict a from agendamentos where prof=p and origem='painel' and status='confirmado';
 update servicos set preco=33,duracao=30 where id=s;
 perform reservar(p,s,h+interval '1 hour','Teste',t,true,a);
 assert exists(select from agendamentos where id=a and preco=12 and duracao=60);
 perform situacao(a,'concluido');
 assert (select count(*) from historico_agendamentos where registro=a)=3;
 assert (select count(*) from clientes where whatsapp=t)=1;
 assert not exists(select from atendimentos where prof=p);
 insert into atendimentos(cliente,prof,serv,valor,pagamento,instante) values('Teste',p,s,12,'Pix',h);
 assert (select sum(valor) from atendimentos where prof=p and instante::date=d)=12;
 delete from atendimentos where prof=p;
 perform reservar(p,s,h,'Teste',t);
 perform reservar(p,s,h+interval '30 min','Teste',t);
 begin
 perform reservar(p,s,h+interval '3 hour','Teste','55'||t);
 raise exception 'Limite falhou';
 exception when raise_exception then if sqlerrm not like 'Limite de pedidos%' then raise; end if;end;
end $$;
select set_config('test.uid','',true);
do $$ begin
 assert not exists(select from clientes);
 assert not exists(select from profiles);
 begin
 insert into servicos(nome,preco) values('Negado',1);
 raise exception 'RLS falhou';
 exception when insufficient_privilege then null;end;
end $$;
set local role anon;
do $$ begin
 assert jsonb_array_length(catalogo()->'profissionais')>=3;
 begin perform 1 from clientes;raise exception 'Acesso indevido';exception when insufficient_privilege then null;end;
 begin perform reservar(null,null,null,null,null,true);raise exception 'Manual aceito';
 exception when raise_exception then if sqlerrm<>'Acesso restrito' then raise;end if;end;
end $$;
rollback;
