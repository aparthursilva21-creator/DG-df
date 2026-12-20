create or replace function dg.catalogo() returns jsonb language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select jsonb_build_object('servicos',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'nome',s.nome,'descricao',s.descricao,'foto',s.foto,'duracao',s.duracao,'categoria',s.categoria) order by criado,nome) from servicos s where ativo),'[]'),
 'profissionais',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome,'especialidade',p.especialidade,'descricao',p.descricao,'foto',p.foto) order by nome) from profissionais p where ativo),'[]'),
 'vinculos',coalesce((select jsonb_agg(v) from profissionais_servicos v join profissionais p on p.id=v.prof join servicos s on s.id=v.serv where p.ativo and s.ativo),'[]'),
 'expediente',array(select prof from horarios_profissionais union select prof from bloqueios_agenda where tipo in ('extra','substituir') and data>=(now() at time zone fuso)::date),'hoje',(now() at time zone fuso)::date,'ate',(now() at time zone fuso)::date+dias) from configuracoes
$$;
