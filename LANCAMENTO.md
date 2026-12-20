# DG Nails • Roteiro de lançamento

Site atual em https://aparthursilva21-creator.github.io/DG-df/ e painel em https://aparthursilva21-creator.github.io/admdg/. Os dois usam o projeto fcmjwzlbeqlsxvravwxu. O código do site público usa a chave publicável. Segredos ficam no backend.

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
- Em https://search.google.com/search-console/ adicionar uma propriedade de prefixo de URL com https://aparthursilva21-creator.github.io/DG-df/ e verificar por metatag HTML fornecida pelo Google ou arquivo oficial na raiz do projeto. Não criar uma propriedade de domínio para github.io.
- Enviar https://aparthursilva21-creator.github.io/DG-df/sitemap.xml e inspecionar a home e agendamento.html. Conferir a marcação em https://search.google.com/test/rich-results e acompanhar páginas indexadas, consultas e cliques. A posição não é garantida.
- O Google procura robots.txt na raiz do host. O arquivo em /DG-df/ é preparatório para o domínio próprio. A página de consulta usa noindex e está fora do sitemap. A proteção dos registros depende do banco, nunca de robots.txt.

## Domínio próprio sem interromper o Pages

Nenhum domínio foi adquirido. Priorizar dionesiaguarino.com.br e comparar dgnails.com.br e dionesianails.com.br. Consultar disponibilidade em https://registro.br/ no momento da compra. A proprietária deve registrar em conta própria, revisar titular, custo, renovação e ativar autenticação em dois fatores.

1. Antes de mudar DNS, registrar os endereços e valores atuais. Preservar registros de e-mail e demais serviços. Verificar o domínio na conta do GitHub em Settings → Pages usando exatamente o TXT fornecido. Não usar curingas.
2. Manter main e publicação da raiz do DG-df. Depois da compra e autorização, cadastrar o domínio personalizado em Settings → Pages do **repositório DG-df**, sem alterar o painel nem configurar um domínio global da conta. Conferir e preservar o arquivo CNAME criado pelo Pages nas próximas publicações.
3. No Registro.br, configurar o domínio raiz com os registros A do GitHub Pages conferidos na [documentação oficial](https://docs.github.com/pt/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site). Os quatro endereços usuais são 185.199.108.153, 185.199.109.153, 185.199.110.153 e 185.199.111.153. Conferir eventuais AAAA. Para www, usar CNAME para aparthursilva21-creator.github.io sem protocolo ou pasta.
4. Aguardar a propagação e a emissão do certificado no Pages. Ativar Enforce HTTPS assim que disponível. Testar raiz, www e caminhos antigos de agendamento e Minha Agenda, inclusive redirecionamento com fragmento usando chave inválida. Não divulgar o endereço até confirmar HTTPS e redirecionamentos. O Pages pode levar tempo para propagar. Manter o repositório e os caminhos antigos, sem apagar o site durante a mudança.
5. Atualizar URLs absolutas da home, Open Graph, JSON-LD, canonical, sitemap, robots, botão Site e geração de links no ADM, modelos aprovados de mensagem e perfil da empresa. Registrar o domínio no Search Console e enviar o novo sitemap. Não remover retornos OAuth anteriores. O preenchimento protegido do navegador pode exigir novo cadastro no domínio novo.
6. Se houver falha, retornar à configuração anterior de Pages e URLs absolutas. Remover ou corrigir os registros que apontariam para um destino sem proprietário. Não deixar registros DNS abandonados.
