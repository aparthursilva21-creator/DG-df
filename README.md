[Guia de lançamento, Minha Agenda, Google e domínio](LANCAMENTO.md)

> **Versão atual** — Consulte [Operação e ativação](OPERACAO.md) para o ADM DG separado, agenda, catálogo sem preços e mensagens. As notas abaixo documentam a versão anterior.

# DG Nails · relatório de implementação

Projeto exclusivo [DG-df](https://supabase.com/dashboard/project/fcmjwzlbeqlsxvravwxu), PostgreSQL 17, us-east-2. Quatro migrações aplicadas, com versões iguais às do histórico remoto. Não reaplicar. Publicação pela raiz da main no GitHub Pages. Backup em backup/pre-supabase. Conferir preços e reservas anteriores antes de abrir horários.

## Auditoria e origem

Antes das alterações, a página inicial do GitHub Pages coincidia com a main em 467c105. As três páginas abriram localmente. index.html tinha listas locais, fotos, avaliações, cores, mapa e contatos. agendamento.html usava Firebase Functions. caixa.html usava Auth Google, Firestore e Functions, com referências de preços de lançamentos e grafia divergente de Ingridy. A cópia agendamento (1).html tinha outro catálogo e um fluxo Apps Script. Agora redireciona ao agendamento único. Code.gs, .firebaserc, firebase.json, firestore.rules, functions/ e imagens foram preservados. Não há chamadas Firebase nas páginas novas. A branch backup/pre-supabase preserva os arquivos anteriores. O código antigo contém dados de configuração e identificação da gestora. Revise o legado antes de distribuí-lo fora do repositório.

Não foi possível verificar a produção Firebase, incluindo Auth, Functions, Firestore, Storage ou planilhas. Nenhum dado histórico foi importado ou apagado. Antes da troca, exportar em ambiente privado, validar origem, contagens, fuso, valores e reservas em aberto. Conciliar IDs de profissionais e serviços com a proprietária, normalizar telefones e validar duplicatas. Ensaiar em homologação com firebase_id, comparar totais, bloquear períodos já comprometidos e interromper novas entradas no fluxo antigo na virada. Não manter duas agendas aceitando pedidos em paralelo.

A página inicial preserva identidade, fotos, avaliações e contatos. Catálogo, equipe, valores e links com pré-seleção vêm da API ao abrir ou retornar à página. As imagens continuam no repositório. A equipe pode informar arquivo ou URL HTTPS. Não há upload. Das duas listas, usei as descrições da home e os dez preços e vínculos da cópia de agendamento. Considerei Spa dos pés e Spa dos pés renovador o mesmo serviço. Os valores observados no caixa antigo, inclusive combos, não são tabela comercial confirmada. Permanecem na cópia de segurança. Categorias sem fonte ficam em branco. Esses dados iniciais foram substituídos pela migration agenda. São 12 serviços oficiais ativos, cinco registros antigos inativados e sete novos sem atribuição inicial. Vincular no painel apenas às profissionais confirmadas. A modalidade de preço é preservada na reserva. Não há expediente inicial.

## Banco e autorização

- profiles admite uma única proprietária, vinculada ao UUID de Auth. dg.dona verifica o UUID e o provedor Google em app_metadata. A interface não cria nem promove contas.
- profissionais, servicos e profissionais_servicos guardam o catálogo e vínculos por UUID. horarios_profissionais e bloqueios_agenda guardam turnos, substituições, extras, fechamentos e intervalos.
- clientes identifica pelo WhatsApp brasileiro normalizado. agendamentos mantém preço, nome do serviço, duração, origem e intervalo. historico_agendamentos recebe versões anterior e nova, autor e instante via dg.log, inclusive para alterações administrativas. dg.stamp atualiza a edição do serviço.
- atendimentos registra caixa independente. configuracoes centraliza São Paulo, intervalo 30 min, antecedência 2 h, horizonte 60 dias e limite de três pedidos por número/hora. booking_rate_limits controla a janela. Entradas vencidas são limpas no próximo pedido do número. Definir retenção periódica antes de escalar.
- As 12 tabelas têm RLS com política proprietaria para authenticated e privilégios específicos. Visitantes não têm acesso direto. Não há escrita do navegador em profiles, histórico, limites ou reservas. Só a proprietária altera cadastros, vínculos, turnos, exceções, regras, notas e caixa. Não expor o schema dg na Data API.
- catalogo retorna somente registros ativos e vínculos ativos. horarios usa dg.slots para calcular janelas sem expor ocupantes. reservar revalida cadastro e janela, normaliza telefone e serializa por número e profissional. dg.travar coordena alterações de agenda. A exclusão GiST evita interseções inclusive sob concorrência. Pendências ocupam horário. A reserva pública inicia aguardando. Manual e edição exigem autorização. situacao restringe transições. As RPCs públicas usam privilégios do chamador e delegam a rotinas privadas com permissões explícitas.
- Os avisos do Security Advisor referiam-se à função preexistente public.rls_auto_enable para anon e authenticated. O gatilho automático foi preservado. Avaliar com o administrador do banco a revogação de EXECUTE direto dessa função. A consulta de logs PostgreSQL e PostgREST não encontrou mensagens com ERROR na janela consultada.

## Ativação pela proprietária

1. O provedor Google está ativo e o acesso foi autorizado no banco para a proprietária. Abrir [o painel](https://aparthursilva21-creator.github.io/DG-df/caixa.html) e tocar em Entrar com Google. Selecionar a conta autorizada e concluir no mesmo navegador.
2. O primeiro login identifica a conta e recusa a entrada até o vínculo manual. No Dashboard privado, conferir o UUID em Authentication, o e-mail autorizado e a identidade Google. Somente após essa conferência, um operador executa no SQL Editor o comando abaixo com o UUID conferido. Exigir exatamente uma linha retornada. Se já houver perfil, interromper e revisar. Não alterar a lista privada para contornar uma recusa.

```sql
insert into public.profiles(id)
select u.id from auth.users u
join auth.identities i on i.user_id=u.id and i.provider='google'
join dg.autorizacao a on a.email=lower(u.email)
where u.id='<UUID CONFERIDO>'::uuid and u.deleted_at is null
and u.email_confirmed_at is not null
and lower(i.identity_data->>'email')=a.email
and i.identity_data->>'email_verified'='true'
and not exists(select from public.profiles)
returning id;
```

3. Reabrir o painel com Google. A autorização exige UUID, provedor e identidade verificada em cada acesso protegido. A função acesso_painel é somente leitura.
4. Para testar a interface estática, executar `python -m http.server 8091 --bind 127.0.0.1`. O retorno OAuth está configurado para o domínio publicado.
5. Em api.js há somente URL e chave publicável. .env.example documenta os nomes, sem injeção automática no HTML. Nunca incluir segredo ou service_role. auth.js é o pacote local de @supabase/supabase-js 2.120.1, gerado com esbuild 0.28.2 usando entrada `export {createClient} from '@supabase/supabase-js'` e opções `--bundle --format=esm --minify`.

## Operação

- Em Profissionais e Serviços abrir o cadastro, editar ou criar, salvar e reabrir para associar ou desvincular. Revisar grafia, valores, categorias e duração. Inativos saem das escolhas públicas. Alterar preço não altera reservas existentes.
- Em Disponibilidade adicionar turnos por profissional e dia semanal. Usar dois turnos para almoço. Para uma data, substituir expediente, abrir extra, bloquear intervalo ou fechar o dia. Editar ou remover no próprio item. Bloqueios vencem extras. Conferir previamente reservas existentes, pois fechar o dia não cancela compromissos. Ajustar parâmetros em Regras de reserva.
- A cliente escolhe serviço, profissional, data, hora e contato, revisa e envia. O pedido aguarda aprovação. Em Pendentes, usar o telefone para abrir WhatsApp, aprovar ou recusar (registrado como cancelado). Não há disparos automáticos. Atualizar o painel para buscar novos pedidos.
- Agenda mostra um dia ou sete dias a partir da data escolhida. Criar manualmente informando um horário aberto, editar, concluir ou cancelar. Reagendamentos respeitam as regras de antecedência. Histórico mostra mudanças. Clientes reúne reservas, notas e primeiro e último atendimento concluído.
- Caixa → Registrar atendimento exige cliente, profissional, serviço, valor, pagamento e data/hora. Concluir na agenda não lança receita. Filtrar por datas inclusivas, consultar total, ticket médio e grupos por profissional, serviço ou pagamento. Exportar CSV com separador ponto e vírgula. Excluir exige confirmação e deixa auditoria.
- O painel carrega páginas de 500 registros até completar cada coleção. Para grande histórico, implementar filtros no servidor e paginação visual antes da importação. O WhatsApp é informado pela cliente sem prova de posse. O limite por número não impede abuso com números distintos.

## Verificações e publicação

Passaram em PostgreSQL 17.12 local as quatro migrações, inclusão e edição de catálogo, autorização simulada, RLS, dia vazio, turnos, bloqueio parcial, fechamento, substituição, conflito, aprovação, cancelamento e liberação, criação manual, edição, preço e duração históricos, conclusão, limite por número, cliente único, histórico e caixa. Duas conexões concorreram e só uma reservou. Chromium com adaptador local para PostgreSQL e sessão simulada passou em solicitação, aprovação, cancelamento, abas móveis, registro financeiro, filtro e CSV. O driver pg 8 avisou sobre consultas simultâneas na conexão do adaptador de teste.

No projeto real, catálogo e consulta de horários foram testados via navegador. Uma transação SQL com papel anon criou uma janela e um pedido, verificou a ocupação e foi revertida. Confirmados zero clientes, reservas, lançamentos e exceções depois. Grants e RLS foram consultados com anon e authenticated sem perfil. Site, pré-seleção, horários e tela de entrada passaram a 375 e 1366 px. O proxy de teste exigiu ignorar o certificado apenas no Chromium de teste. Login OAuth, sessão real da gestora, ações administrativas via PostgREST autenticado, e importação permanecem sem validação real.

Para repetir, iniciar o servidor local acima. Usar Chromium em /usr/bin/chromium e Playwright Python com `python tests/site.py`. Para testes isolados usar Linux, PostgreSQL 17 com btree_gist, initdb e pg_ctl no PATH, Node 24, pg 8.23.1 e playwright-core 1.66.1 disponíveis ao Node. Rodar `sh tests/local.sh` sem root. O script inicia um cluster temporário em socket privado e o encerra. Nunca executar fluxos.sql em produção.

Para publicar após homologação, confirmar em Settings → Pages a origem. A página pública respondeu HTTP 200 e coincidia com main, sem workflow versionado. API do GitHub confirmou legacy, main, raiz. Se for Deploy from a branch com main e /(root), revisar e mesclar feature/dg-supabase em main. Se for Actions, seguir o processo configurado. Conferir o job Pages, links relativos, login Google, agenda e caixa no domínio definitivo. Não reaplicar migrações nem publicar o Firebase. Para voltar, reverter o merge ou restaurar a versão backup/pre-supabase na origem de publicação, conciliando primeiro as reservas novas. Preservar ambos os bancos.
