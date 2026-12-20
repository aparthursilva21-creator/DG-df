# DG Nails e ADM DG

O painel independente fica em https://github.com/aparthursilva21-creator/admdg. Ativar Pages a partir de main, raiz. Incluir https://aparthursilva21-creator.github.io/admdg/ em Authentication → URL Configuration → Redirect URLs. Testar entrada Google, renovação e saída da proprietária antes de aposentar caixa.html. Em GitHub Pages, os dois caminhos compartilham a origem do navegador. Hospedar apenas conteúdo confiável nessa conta. RLS e autorização continuam obrigatórias.

O catálogo público omite preço e modalidade de cobrança. Os preços históricos ainda existem nas migrations versionadas e no histórico público do Git. Para sigilo comercial, revisar visibilidade e distribuição do repositório separadamente. A base existente tem 120 minutos de validade configurados. Após reinstalação ajustar o campo nas regras do painel. Conferir turnos, vínculos, feriados locais e agenda antiga antes de abrir reservas.

Para atualizar retratos, substituir em assets/equipe os arquivos dg1.jpeg, marcia.png ou ingridy.png mantendo os nomes, ou configurar URL HTTPS em Profissionais. Ícones de Instagram e WhatsApp provenientes de Simple Icons 13. Para serviços sem foto própria usa-se a renderização original do frasco. Validar depoimentos existentes, autorizações de uso de imagem, nome empresarial, identificação do controlador, retenção, base legal, fornecedores e transferências internacionais com a proprietária e assessoria jurídica. Os textos públicos não certificam conformidade.

## WhatsApp Cloud API

1. Configurar empresa, número remetente e faturamento no WhatsApp Manager. Confirmar titularidade e política de opt-in. Verificar tarifas por país, categoria, janela e eventuais custos de provedor em https://business.whatsapp.com/products/platform-pricing e as regras em https://business.whatsapp.com/policy antes de habilitar.
2. Submeter os três modelos em pt_BR para análise como utilidade, sem publicidade. Usar quatro variáveis posicionais na ordem nome, data, hora e serviço. Exemplo de corpo para dg_confirmacao

> Olá, {{1}}! A DG Nails confirmou seu atendimento em {{2}} às {{3}}. Serviço solicitado — {{4}}. Chegue pontualmente. Mensagem automática. Dúvidas, cancelamentos ou saída dos lembretes pelo WhatsApp (61) 99389-5357.

Para dg_amanha e dg_breve usar respectivamente “A DG Nails lembra que seu atendimento é amanhã, em {{2}} às {{3}}” e “A DG Nails lembra que seu atendimento está próximo, em {{2}} às {{3}}”, mantendo saudação e restante do corpo. Confirmar a classificação e a aprovação de todos os modelos pela Meta.

3. Configurar somente nos Secrets da função WA_PHONE_ID (ID do número), WA_VERSION (versão Graph suportada no formato vNN.N), WA_TOKEN (acesso para whatsapp_business_messaging), DG_CRON (segredo aleatório de alta entropia com pelo menos 32 caracteres). Guardar o mesmo valor de DG_CRON no Vault sob dg_cron. Nunca enviar por chat ou Git. A função usa autenticação própria x-dg-cron. Sem segredo a execução é recusada. A chave administrativa é fornecida pelo ambiente seguro da função.
4. Manter WA_ENABLED desativado até revisar a fila, confirmar destinatários e autorizações. Ativar com valor true para teste controlado com número autorizado. Conferir no aparelho a confirmação e lembretes de 24 h e 30 min. Só são programados horários futuros. Cancelar a reserva ou retirar consentimento invalida tarefas pendentes. Não é possível recolher mensagens já enviadas. O número informado no site não passa por verificação de posse. Revisar esse risco antes da ativação.
5. O Cron executa a cada minuto. A resposta aceita indica recebimento pela API, não entrega. Sem webhook, conferir a entrega na Meta. Erros e envios incertos exigem revisão manual para evitar duplicatas. Desligar WA_ENABLED para suspender. Reconciliar tarefas vencidas antes de reativar.

## Testes

Manter admdg e DG-df como pastas irmãs. Servir as raízes localmente em 8092 e 8091 respectivamente. Com PostgreSQL 17, Node, pg e playwright-core, rodar sh tests/local.sh no DG-df. O cluster temporário não expõe TCP. Para verificar a apresentação com dados públicos reais usar python tests/site.py com Playwright e Chromium. DG_URL e ADM_URL aceitam endereços publicados terminados em barra. Nunca executar os arquivos SQL de teste em produção.
