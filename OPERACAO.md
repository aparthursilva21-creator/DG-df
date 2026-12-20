# DG Nails e ADM DG

O painel independente fica em https://github.com/aparthursilva21-creator/admdg. Pages usa main na raiz. Incluir https://aparthursilva21-creator.github.io/admdg/ em Authentication → URL Configuration → Redirect URLs. Testar entrada Google, renovação e saída da proprietária antes de aposentar caixa.html. Em GitHub Pages, os dois caminhos compartilham a origem do navegador. Hospedar apenas conteúdo confiável nessa conta. RLS e autorização continuam obrigatórias.

O catálogo público omite preço e modalidade de cobrança. O sinal de Realtime revisao_agenda só publica um contador. Os preços históricos ainda existem nas migrations versionadas e no histórico público do Git. Para sigilo comercial, revisar visibilidade e distribuição do repositório separadamente. A base existente tem 120 minutos de validade configurados. Após reinstalação ajustar o campo nas regras do painel. Conferir turnos, vínculos, feriados locais e agenda antiga antes de abrir reservas.

Para atualizar retratos, substituir em assets/equipe os arquivos dg1.jpeg, marcia.png ou ingridy.png mantendo os nomes, ou configurar URL HTTPS em Profissionais. Ícones de Instagram e WhatsApp provenientes de Simple Icons 13. Para serviços sem foto própria usa-se a renderização original do frasco. Validar depoimentos existentes, autorizações de uso de imagem, nome empresarial, identificação do controlador, retenção, base legal, fornecedores e transferências internacionais com a proprietária e assessoria jurídica. Os textos públicos não certificam conformidade.

## WhatsApp Cloud API

1. Configurar empresa, número remetente e faturamento no WhatsApp Manager. Confirmar titularidade e política de opt-in. Verificar tarifas por país, categoria, janela e eventuais custos de provedor em https://business.whatsapp.com/products/platform-pricing e as regras em https://business.whatsapp.com/policy antes de habilitar.
2. Solicitar aprovação dos modelos pt_BR. Para dg_pedido, dg_confirmacao, dg_recusa, dg_cancelamento, dg_amanha e dg_breve usar cinco variáveis posicionais em ordem de nome da cliente, data, hora, serviço e profissional. Solicitar classificação de utilidade quando aplicável. Cabe à Meta decidir a categoria. Exemplo de conteúdo para cada modelo, com o mesmo rodapé transacional abaixo.

- dg_pedido — Olá, {{1}}! A DG Nails recebeu seu pedido para {{2}} às {{3}}, {{4}} com {{5}}. Aguarde a confirmação do estúdio.
- dg_confirmacao — Olá, {{1}}! A DG Nails confirmou seu atendimento em {{2}} às {{3}}, {{4}} com {{5}}. Chegue pontualmente.
- dg_recusa — Olá, {{1}}. A DG Nails não pôde aceitar o pedido para {{2}} às {{3}}, {{4}} com {{5}}. Solicite outra data no site.
- dg_cancelamento — Olá, {{1}}. A DG Nails cancelou seu atendimento de {{2}} às {{3}}, {{4}} com {{5}}. Para remarcar, acesse https://aparthursilva21-creator.github.io/DG-df/agendamento.html
- dg_amanha e dg_breve — Olá, {{1}}! A DG Nails lembra do seu atendimento em {{2}} às {{3}}, {{4}} com {{5}}. Chegue pontualmente. Não indicar limite fixo de minutos porque os intervalos são configuráveis.
- Rodapé transacional — Mensagem automática. Dúvidas, cancelamento ou saída dos avisos pelo WhatsApp (61) 99389-5357.
- dg_retorno — Olá, {{1}}! Que tal voltar à DG Nails? Agende em https://aparthursilva21-creator.github.io/DG-df/agendamento.html. Convite automático. Para sair, fale com o estúdio pelo WhatsApp (61) 99389-5357. Este modelo usa apenas o nome, exige consentimento separado e deve ser submetido como marketing. Revisar a lista de clientes elegíveis antes de ativar. Não há leitura automática de mensagens de saída. A equipe deve registrar revogações.

3. Configurar somente nos Secrets da função WA_PHONE_ID (ID do número), WA_VERSION (versão Graph suportada no formato vNN.N), WA_TOKEN (acesso para whatsapp_business_messaging), DG_CRON (segredo aleatório de alta entropia com pelo menos 32 caracteres). Guardar o mesmo valor de DG_CRON no Vault sob dg_cron. Nunca enviar por chat ou Git. A função usa autenticação própria x-dg-cron. Sem segredo a execução é recusada. A chave administrativa é fornecida pelo ambiente seguro da função.
4. Manter WA_ENABLED desativado até revisar a fila, confirmar destinatários e autorizações. Ativar com valor true para teste controlado com número autorizado. Conferir no aparelho a confirmação e lembretes de 24 h e 30 min. Só são programados horários futuros. Cancelar a reserva ou retirar consentimento invalida tarefas pendentes. Não é possível recolher mensagens já enviadas. O número informado no site não passa por verificação de posse. Revisar esse risco antes da ativação.
5. O Cron executa a cada minuto. A resposta aceita indica recebimento pela API, não entrega. Configurar WA_APP_SECRET e WA_VERIFY nos Secrets. Cadastrar https://fcmjwzlbeqlsxvravwxu.supabase.co/functions/v1/dg-avisos como callback da conta WhatsApp Business, usar o token de verificação correspondente e assinar messages. O endpoint valida a assinatura da Meta e atualiza estados pelo ID da mensagem. Até testar os callbacks, conferir a entrega na Meta. Erros e envios incertos exigem revisão manual para evitar duplicatas. Desligar WA_ENABLED para suspender. Reconciliar tarefas vencidas antes de reativar.

## Testes

Manter admdg e DG-df como pastas irmãs. Servir as raízes localmente em 8092 e 8091 respectivamente. Com PostgreSQL 17, Node, pg e playwright-core, rodar sh tests/local.sh no DG-df. O cluster temporário não expõe TCP. Para verificar a apresentação com dados públicos reais usar python tests/site.py com Playwright e Chromium. DG_URL e ADM_URL aceitam endereços publicados terminados em barra. Nunca executar os arquivos SQL de teste em produção.


## Alterações de gestão

As migrations 20261220023304 e 20261220023405 preservam as migrations anteriores. O campo desfecho distingue recusa, cancelamento e expiração sem trocar o status usado pela restrição de conflitos. A origem painel com importado verdadeiro registra lotes. RLS protege pedidos de privacidade. Não conceder acesso público a perfis, reservas, histórico, clientes ou mensagens. A opção de retorno é confirmada pela administradora, separada do consentimento do agendamento. Revisar retenção e exclusão, inclusive registros de auditoria. As páginas legais não substituem revisão jurídica.

Para testar a chave de acesso com autenticador virtual, usar DG_PASSKEY=1. Para capturas, definir DG_SHOTS com uma pasta local privada existente apenas nos testes descartáveis. Nunca publicar dados de clientes. No Chromium com proxy de testes, DG_TEST_PROXY=1 desativa a verificação de certificado apenas no teste. A integração local usa sessão e transporte simulados contra PostgreSQL real.
