# DG Nails • Roteiro de lançamento

Site atual em https://dionesiaguarino.com.br/ e painel em https://aparthursilva21-creator.github.io/admdg/. Os dois usam o projeto fcmjwzlbeqlsxvravwxu. O código do site público usa a chave publicável. Segredos ficam no backend.

## Antes de divulgar a agenda

1. Dionésia deve entrar e sair pelo Google no próprio aparelho e testar o retorno após fechar o navegador. Preservar o endereço de retorno do ADM em Supabase Auth → URL Configuration. Nunca compartilhar senha ou código. Verificar que a conta errada recebe recusa.
2. Conferir as exceções da agenda e configurar os turnos que faltarem por profissional em Disponibilidade. O catálogo tem 12 serviços públicos. Cílios e cabelo só devem ser ativados com confirmação de preço, duração, vínculo e expediente. Não cadastrar horários de exemplo.
3. Revisar a agenda antiga com o [guia do ADM](https://github.com/aparthursilva21-creator/admdg/blob/main/GUIA.md). Guardar a fonte original. Conferir os dias e as duplicatas antes de confirmar. Nunca versionar a lista de clientes no Git.
4. Com uma cliente autorizada, conferir o lembrete do pedido, a aprovação, a importação do arquivo no calendário do aparelho e o contato de cancelamento. O teste de envio real da Meta é uma etapa separada que exige autorização.
5. Validar com a proprietária a política de retenção, a autorização das fotos, as avaliações e os dados de contato. Submeter os termos e a privacidade à revisão jurídica. O prazo de acesso ao link não determina o prazo de retenção do histórico.

## Minha Agenda

O comprovante é uma credencial de posse. Cada solicitação cria um link independente. A posse de um link não comprova a titularidade de um número de telefone. Não há busca pública pelo telefone. O fragmento fica fora da requisição HTTP da página e é retirado da barra pelo script. A consulta envia a chave no corpo da RPC via HTTPS. Não copiar para ferramentas de análise, tickets ou logs. O banco armazena apenas o resumo SHA-256 da chave. O acesso expira 90 dias depois do fim agendado. Uma alteração da cliente ou do nome da reserva invalida o link.

Guarde o link antes de sair. A tela aceita até 20 links na mesma consulta e limpa os dados em memória ao sair. Se o link for perdido, a proprietária deve verificar a identidade por um canal já conhecido, abrir o atendimento e gerar um substituto. Nunca entregar um link só porque alguém informou nome ou telefone. A nova emissão invalida a anterior. No calendário, confira a data, aceite a inclusão e atualize manualmente após remarcação. Em caso de cancelamento, remova o evento. O estúdio é a fonte do status.

## Comunicação

Seguir [Operação e ativação](OPERACAO.md) para nomes de modelos, parâmetros e configuração. Há fila e agendadores. Uma execução do cron sem segredo configurado não significa que a Meta recebeu mensagens. Conferir as tarefas pendentes, permissões e opt-ins, cobrança, modelos aprovados e webhooks antes de ativar. Configurar DG_CRON na Edge Function e o mesmo valor em dg_cron no Vault. Manter WA_ENABLED desligado até obter autorização expressa para o teste. Conferir WA_TOKEN, WA_PHONE_ID, WA_VERSION, WA_APP_SECRET e WA_VERIFY somente no ambiente seguro. Não reenviar mensagens em estado incerto antes de reconciliar o ID na Meta.

## Perfil da empresa e Busca do Google

- Em https://business.google.com/ procurar o estabelecimento existente antes de criar um perfil. Solicitar acesso ou reivindicar, concluir a verificação proposta pelo Google e manter o nome usado no local. Conferir QN 412 Conjunto C, Lote 1/2, Loja 6, Samambaia Norte, Brasília, DF, CEP 72320-540 e (61) 99389-5357.
- Usar categorias que descrevam a atividade real. Incluir fotos autorizadas da fachada e do trabalho, serviços ativos e a página de agendamento. Informar atendimento com hora marcada e somente horários reais. Conferir os links do Maps e de avaliação no celular.
- Conferir o nome de fachada com a proprietária antes de usar “DG Nails · Dionésia Guarino”. Site https://dionesiaguarino.com.br/ e solicitações https://dionesiaguarino.com.br/agendamento.html. Não publicar horários fixos sem confirmação. Revisar os procedimentos no catálogo, inclusive manicure, pedicure, fibra de vidro e gel. Uma especialidade da equipe por si só não indica que há horários abertos.

### Search Console

1. Entre em [Search Console](https://search.google.com/search-console/) com a conta que administrará a propriedade. Escolha “Domínio” e digite `dionesiaguarino.com.br` sem protocolo ou caminho. A propriedade cobre os subdomínios e protocolos.
2. Copie o valor TXT completo fornecido pelo Google para a raiz da zona DNS no Registro.br ou no provedor autoritativo atual. Adicione um novo registro sem substituir outros TXT. Mantenha o registro após verificar. Esse método não exige arquivo HTML. Volte à ferramenta e clique em “Verificar” após a propagação.
3. Envie https://dionesiaguarino.com.br/sitemap.xml em Sitemaps. Inspecione a raiz, /agendamento.html, /privacidade.html e /cookies.html no domínio oficial. Teste a URL publicada, confira a canônica e o conteúdo renderizado e solicite indexação da home e do agendamento. Serviços e equipe são seções da home. Não envie links privados.
4. Confira [resultados avançados](https://search.google.com/test/rich-results), HTTPS, páginas indexadas, acessibilidade mobile e métricas reais quando houver tráfego. Dados estruturados não garantem exibição. O cadastro e a verificação dependem da conta do titular.

## Domínio e publicação

A raiz da main continua sendo publicada no Pages. O domínio principal responde por Vercel e não há CNAME versionado no DG-df. Não aponte o domínio simultaneamente para os dois serviços. Antes de alterar a hospedagem, confirme na Vercel a integração com o repositório e a branch de produção. Compare a versão servida pelo domínio com a main após publicar. Preserve URLs antigas de Minha Agenda e os retornos OAuth do ADM. Dados locais do navegador são separados por origem.

Na auditoria, a raiz redirecionou HTTP para HTTPS. A consulta DNS de www retornou NXDOMAIN. No projeto responsável pela raiz na Vercel, adicionar www.dionesiaguarino.com.br como domínio de redirecionamento permanente para dionesiaguarino.com.br. Copiar o destino CNAME indicado pelo painel para o host www no DNS autoritativo. Não alterar os registros da raiz ou de e-mail. Aguardar a emissão do certificado e verificar a preservação do caminho, da consulta e do fragmento com uma chave inválida. [Orientação da Vercel](https://vercel.com/docs/domains/working-with-domains/add-a-domain).

## Privacidade e operação

Confirmar com o negócio a identificação do controlador, eventual canal do encarregado, bases legais, prazos por categoria (inclusive backups), regras de exclusão e transferências internacionais. Rever contratos com GitHub, Vercel, Supabase, Meta e Google, permissões de imagem e avisos de comunicação. O prazo do link privado não define a guarda dos registros. A configuração da agenda e os envios da Meta são atos independentes desta entrega.

Para testar sem tocar em clientes, execute o servidor HTTP local na porta 8091 e use `DG_PUBLIC_ONLY=1 python tests/site.py`, `python tests/responsivo.py` e `DG_PUBLIC_ONLY=1 DG_PASSKEY=1 sh tests/local.sh`. O último usa PostgreSQL descartável, extensões, Node com pg e playwright-core e Chromium. Os testes Python requerem Playwright e Chromium. A opção pública dispensa o repositório administrativo.
