# Skills do DG Nails

Abra uma nova tarefa do Codex na raiz de DG-df, na revisão que contém esta pasta. No seletor de skills, procure o nome ou peça, por exemplo, `$gsap-performance revise as animações da página inicial`, `$motion-art-direction proponha o movimento do frasco` ou `$impeccable avalie o agendamento no celular`. Uma conversa já aberta pode manter o catálogo anterior. A configuração é local ao repositório. O site e o ADM DG não recebem bibliotecas novas.

## Fontes fixadas

| Distribuição | Conteúdo copiado | Licença |
|---|---|---|
| [GSAP Skills](https://github.com/greensock/gsap-skills/tree/aed9cfd3277740755f6bfc1155c7aa645403b760) | 8 pastas de skills e exemplos em gsap-frameworks/examples | MIT |
| [Motion Skills](https://github.com/iart-ai/motion-skills/tree/eaa73411fc299ef205c89ada88f0d74f018378d1) | 10 skills principais, referências, modelos e utilitários | MIT |
| [Impeccable](https://github.com/pbakaus/impeccable/tree/ba1ff6f68a9f5ac8b0ef3275214765a0ec41a83f) | Distribuição Codex 4.13.16 de .agents/skills/impeccable | Apache-2.0 |

Originais preservados, com licenças e aviso em [licenses](licenses/). Para atualizar, compare a nova revisão com a fixada, revise scripts e permissões, mantenha os avisos e repita a validação. Nenhuma atualização automática foi configurada.

## Validação

Na raiz, execute `timeout 20 python3 .agents/check-skills.py` em Linux com Python 3.9+ e Codex CLI instalado. O teste usa um diretório temporário para a configuração do Codex. Um aviso sobre aliases temporários pode aparecer. O teste exige 19 arquivos SKILL.md, nomes e caminhos correspondentes, escopo repo, skills habilitadas e zero erros em skills/list. Ajuste a contagem se mudar o conjunto. Não envia prompts nem executa as skills.

Neste ambiente, o Codex CLI 0.172.0-alpha.2 encontrou zero antes da cópia e 19 depois. O teste mede descoberta local em um processo novo. O seletor hospedado de uma nova tarefa e a execução completa de cada fluxo ainda precisam de validação. A sintaxe de 39 arquivos de shell, JavaScript e Python passou na verificação. O probe-mp4.sh de animation-principles confirmou um vídeo H.264 sintético de 1 segundo, 128 × 96 e 24 fps, com ambiente reduzido.

## Limites operacionais

- **GSAP** fornece instruções. Uma aplicação que use a biblioteca precisa carregá-la separadamente. Os exemplos são referências e têm dependências próprias. O exemplo Nuxt contém um postinstall. Nenhum npm install foi executado.
- **Motion** pode exigir Node, FFmpeg, ffprobe, Python, ferramentas de navegador, Remotion ou modelos de transcrição. Pacotes opcionais externos como soundtrack ficam fora desta instalação. Revise caminhos de saída antes de executar, pois há utilitários que sobrescrevem arquivos. A opção ElevenLabs envia áudio a terceiros e exige chave e autorização. Use mídia sintética para testes.
- **Impeccable** inclui instruções e um lançador que pode baixar e executar o motor nativo 0.1.51. Antes de usar, revise a origem, a rede, os binários no PATH e o cache. Confira o SHA-256 do download em scripts/engine-checksums.txt. IMPECCABLE_BIN pode selecionar outro executável. Nenhum motor foi baixado ou testado, nem hooks ativados. Capturas e inspeção interativa também dependem de navegador compatível.
- Não envie mídia de clientes, históricos, credenciais ou dados de produção a serviços externos. Guarde segredos somente no ambiente seguro. A revisão de scripts foi estática, com execução limitada ao verificador de vídeo citado acima.

## Integrações avaliadas e mantidas desativadas

**[Claude Mem](https://github.com/thedotmack/claude-mem/tree/3c729ef0ede894f440e90cf84fb4c858b4f29272)** oferece plugin para Codex. A instalação documentada depende de Node 20.19+ na série 20 ou 22.12+, Bun, worker local, SQLite persistente, hooks autorizados, provedor de IA configurado e ferramentas MCP para consulta. Os hooks podem registrar conteúdo de ferramentas e sessões. Bun estava ausente. A continuidade do processo e do armazenamento entre tarefas Cloud não foi comprovada. Para avaliar, use um ambiente persistente isolado, defina retenção e exclusões de dados, valide o worker e teste a recuperação de uma sessão sintética em outra. Nenhuma captura foi habilitada.

**[Claude Video Vision](https://github.com/jordanrendric/claude-video-vision/tree/4a4f99016f249a24018cd19b66531ebbcd58024b)** depende de servidor MCP próprio com seis ferramentas de vídeo. A skill video-perception isolada não fornece essas ferramentas. Este ambiente tinha Node 24, FFmpeg e ffprobe. Faltavam o servidor conectado, yt-dlp para YouTube e Whisper local com modelos para transcrição. O servidor exige Node 24+ e acesso aos arquivos, disco e CPU. Para avaliar, fixe uma versão revisada do pacote em vez de executar npx com latest, configure um MCP permitido no ambiente e valide video_info e video_analyze com um clipe sintético. Gemini ou OpenAI podem exigir chaves, transferência de mídia e cobrança. Nenhum provedor foi acionado.
