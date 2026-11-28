# FB-INT-3.2 — Loading e notificação de sucesso do Feedback

28/11/2026, America/Sao_Paulo. Branch `development/backend`, HEAD `4db63c99e98e41ee21811eee90a0c42e36d5b616`. Checkout inicialmente limpo. Pedido anexado utilizado como escopo; código de `feedback_fb_int_3_2.zip` tratado como proposta sujeita à revisão. Sem commit, push, deploy ou ativação pública.

## Comparação e integração seletiva

O ZIP continha exclusivamente `frontend/src/pages/Feedback/Feedback.jsx` e `Feedback.module.css`. Foi extraído em `.cache/fb_int_3_2`; os dois diffs foram lidos antes de incorporar o código e aplicar as correções. Consultados também o formulário atual, Contato, posicionamento institucional, CSS, testes, perfil local e evidências FB-INT-3/3.1.

| Arquivo | Aproveitado | Adaptado |
| --- | --- | --- |
| `Feedback.jsx` | Notificação não modal, ícones, distinção de demonstração, fechamento manual/automático/Escape, pausas por hover/foco, botão visível durante envio e reenvio. | Timers seguros em StrictMode, medição real de espaço, foco decidido ao concluir a saída, limpeza da notificação antes de validar nova submissão, sequência própria para sucessos e reserva dimensional do rótulo. |
| `Feedback.module.css` | Spinner, entrada/saída suave, aparência da notificação, botão de fechar de 44 × 44 px, movimento reduzido e cores forçadas. | Spinner com dimensão externa de 18 px; rótulo reserva o tamanho do texto original sem duplicar nome acessível; largura inline limitada e espaçamento local para evitar superfícies institucionais. Posição lateral medida, limitada à altura do formulário. |

Os dois arquivos de produção são os únicos fontes alterados. Acrescentados `frontend/test/FeedbackNotificacao.test.jsx` e este relatório. A conferência SHA-256 de **980 arquivos rastreados preexistentes** confirma a preservação dos demais arquivos: backend, serviços HTTP, autenticação, permissões, flags, estilos globais, Dashboard, Feedback administrativo, Histórico, Home/+25, dependências, migrations e perfil `dev:feedback`. Nenhum teste anterior foi editado ou excluído. [Manifesto](../.cache/fb_int_3_2/antes.json), [integridade](../.cache/fb_int_3_2/integridade.json).

## Quatro pontos técnicos corrigidos

### A. Timers e StrictMode

O cleanup limpa **e redefine para `null`** as referências dos timers de permanência e saída. Assim, o segundo setup de efeitos em StrictMode consegue agendar novamente. O fechamento é protegido contra repetição; a pausa desconta o tempo decorrido com `performance.now()`, conservando o restante. Hover e foco são condições independentes: sair de uma não retoma enquanto a outra estiver ativa.

A permanência é de seis segundos de tempo não pausado, seguida de 220 ms de saída. Com movimento reduzido, a animação é removida e o fechamento manual não espera esses 220 ms. O cleanup também cancela frame, listeners e observadores. Testes verificam desmontagem durante permanência e saída, após drenar somente tarefas imediatas do ambiente React, sem deixar timers futuros.

### B. Espaço e sobreposição

Foi retirada a regra que deduzia espaço livre apenas de uma viewport de 1.400 px. A posição usa retângulos reais do formulário, toast, FAB, painel institucional, elemento focado e Navbar, além dos limites da viewport/visualViewport. A faixa lateral precisa ter largura e altura suficientes e não pode invadir o formulário. Seu limite inferior acompanha o formulário, evitando cobrir os canais institucionais abaixo.

Quando não há faixa suficiente, a notificação fica no fluxo. Se o FAB ou painel cobrir essa linha, o formulário reserva espaço local para colocá-la abaixo da superfície. A reserva anterior é descontada da medição para não se acumular. Com o painel aberto em telas estreitas, o toast pode ficar abaixo da área visível; a confirmação persistente continua no formulário. Fechar o painel remove a reserva quando desnecessária.

São observados somente filhos diretos da página de Contato e atributos de posição do FAB/painel. ResizeObserver fica limitado ao formulário e à notificação; scroll, resize, visualViewport e foco agendam uma medição por frame. Não há observação de toda a árvore do `document.body`.

O navegador reproduziu uma sobreposição real em 390 px na primeira integração, corrigida com a reserva local. A inspeção das capturas também motivou limitar verticalmente a faixa lateral. Na matriz final: inline em 320/390/768 e lateral em 1440 quando havia espaço; painel aberto/fechado, scroll, resize, altura de 400 px e zoom foram conferidos sem interseção com FAB/painel ou overflow horizontal.

### C. Retorno de foco

A decisão de retornar ao status acontece **ao terminar a animação**, consultando o elemento focado naquele momento. Se o usuário saiu da notificação durante os 220 ms, seu foco é preservado. Se ainda está nela, o status recebe foco com `preventScroll`.

A notificação não recebe foco automaticamente, não cria armadilha e trata Escape somente quando o evento vem de dentro dela. Permanece o comportamento anterior de foco no status após o resultado do envio. Tab até Fechar mostrou contorno de **3 px** no navegador; Escape fechou e devolveu foco. A mudança para o textarea durante a saída também foi comprovada.

### D. Confirmação anterior

A submissão elegível limpa a notificação anterior **antes da validação**, inclusive quando a nova tentativa é inválida ou não pode ser preparada. Iniciar a requisição também limpa o toast. Uma sequência crescente identifica sucessos consecutivos, sem depender de colisões de `Date.now()`.

Fechar o toast não apaga a confirmação persistente correspondente ao resultado atual. Uma nova validação ou falha substitui esse resultado normalmente. Sucesso só cria toast após o cliente existente aceitar uma confirmação válida da API; resposta inválida, erro e incerteza não criam notificação de sucesso.

## Preservação funcional e acessibilidade

O spinner acompanha exclusivamente a promessa real do cliente, sem atraso mínimo artificial. O botão permanece visível e desabilitado; no reenvio, conserva o mesmo elemento DOM. Uma reserva de texto invisível e `aria-hidden` mantém largura/altura, inclusive quando “Reenviar o mesmo feedback” ocupa mais de uma linha. O rótulo acessível passa a “Enviando...”. `aria-busy`, trava por ref e requisição com AbortController permanecem.

Não houve alteração de payload, normalização, limite de 2.000 caracteres, idempotência, chave do reenvio, resultado incerto, expiração, 429/Retry-After, abandono explícito, bloqueio por mudança de aviso ou preservação do comentário. A função de apresentação de falhas e o texto do aviso foram comparados com HEAD e estão iguais. Os serviços HTTP não foram editados.

Há uma única região `role=status` com anúncio do resultado. O toast usa `role=group`, sem live region própria; ícones e spinner são decorativos. Demonstração continua identificada como memória sem gravação persistente tanto no status quanto na notificação. O botão Fechar foi medido em **44 × 44 px** nas quatro larguras.

## Testes e resultados

Acrescentados **23 testes** em `FeedbackNotificacao.test.jsx`, preservando os **924 anteriores**. Cobrem envio/reenvio com spinner e botão estável, duplicidade, chave/corpo, confirmação válida, demonstração, quatro cenários sem toast (rede, 400, 503 e confirmação inválida), temporização normal/StrictMode, pausas independentes, clique/Escape, foco durante saída, desmontagem, movimento reduzido e nova submissão após sucesso.

| Verificação | Resultado final |
| --- | --- |
| Direcionados Feedback/Contato/cliente público | **110/110**, cinco arquivos, exit 0; **53,65 s**. |
| Suíte completa frontend após os ajustes finais | **947/947**, **54/54 arquivos**, exit 0; **236,15 s**. Os 924 anteriores e os 23 novos passaram. |
| Backend pertinente | **16 aprovados**, zero falhas, **um skip explícito**; 7,80 s. |
| Lint frontend e backend | Ambos exit 0, sem mensagens. |
| Build frontend | Exit 0, **1.480 módulos**, **10,17 s**; principal **768,78 kB**, gzip **218,21 kB**. |
| `git diff --check` | Exit 0; apenas avisos de normalização futura LF/CRLF. |

Logs: [direcionados](../.cache/fb_int_3_2/direcionados_encerramento.log), [suíte final](../.cache/fb_int_3_2/suite_encerramento.log), [backend](../.cache/fb_int_3_2/backend_final.log), [lint frontend](../.cache/fb_int_3_2/lint_frontend_encerramento.log), [lint backend](../.cache/fb_int_3_2/lint_backend_encerramento.log), [build](../.cache/fb_int_3_2/build_encerramento.log), [diff](../.cache/fb_int_3_2/diff.log).

Node **24.22.1**, cmd.exe, a partir de `frontend`:

```bat
..\.cache\d4_final\node24\node.exe node_modules\vitest\vitest.mjs run test/FeedbackNotificacao.test.jsx test/Feedback.test.jsx test/ContatoFoco.test.jsx test/ContatoGeometria.test.js test/feedbackPublicoApi.test.js --maxWorkers=2
..\.cache\d4_final\node24\node.exe node_modules\vitest\vitest.mjs run --maxWorkers=2
..\.cache\d4_final\node24\node.exe node_modules\eslint\bin\eslint.js .
..\.cache\d4_final\node24\node.exe node_modules\vite\bin\vite.js build
```

Backend: ESLint completo e `node --test --test-concurrency=1 test/feedback.test.js test/feedbackSeguranca.test.js test/feedback.integration.test.js`, com ambiente isolado, URL sentinela inacessível e flags falsas, sem carregar o `.env` habitual. A suíte histórica PostgreSQL 17 ficou em skip. Testes HTTP de memória/fixtures não gravam no cluster real. Avisos de build de chunk >500 kB, importação estática/dinâmica de `PatrimonioEditor` e tempo de plugins foram mantidos.

As primeiras duas asserções de desmontagem contavam uma tarefa imediata do ambiente React; foram corrigidas para drená-la antes de exigir zero timers, mantendo a verificação dos timers de seis segundos/220 ms. A primeira suíte completa passou 947/947; foi repetida após concluir os ajustes de geometria para validar o código final.

## Navegador e capturas

Edge/Chromium headless no **portal completo**, Navbar e Contato reais, iniciado pelos comandos do perfil `dev:feedback`. `main.jsx` continua usando StrictMode. Responses do POST foram interceptadas antes da API para reproduzir espera, confirmação, erro de rede e demonstração. **Todos os sucessos abaixo são simulados; não comprovam nova persistência.**

| Largura | Normal | Carregando | Sucesso simulado | Erro simulado |
| --- | --- | --- | --- | --- |
| 320 | [captura](../.cache/fb_int_3_2/visual/normal_320.png) | [captura](../.cache/fb_int_3_2/visual/carregando_320.png) | [captura](../.cache/fb_int_3_2/visual/sucesso_320.png) | [captura](../.cache/fb_int_3_2/visual/erro_320.png) |
| 390 | [captura](../.cache/fb_int_3_2/visual/normal_390.png) | [captura](../.cache/fb_int_3_2/visual/carregando_390.png) | [captura](../.cache/fb_int_3_2/visual/sucesso_390.png) | [captura](../.cache/fb_int_3_2/visual/erro_390.png) |
| 768 | [captura](../.cache/fb_int_3_2/visual/normal_768.png) | [captura](../.cache/fb_int_3_2/visual/carregando_768.png) | [captura](../.cache/fb_int_3_2/visual/sucesso_768.png) | [captura](../.cache/fb_int_3_2/visual/erro_768.png) |
| 1440 | [captura](../.cache/fb_int_3_2/visual/normal_1440.png) | [captura](../.cache/fb_int_3_2/visual/carregando_1440.png) | [captura](../.cache/fb_int_3_2/visual/sucesso_1440.png) | [captura](../.cache/fb_int_3_2/visual/erro_1440.png) |

Transformações do spinner foram comparadas em instantes distintos para comprovar animação. Dimensões dos botões antes/durante envio e reenvio foram iguais. O ensaio esperou 6,5 segundos para confirmar fechamento automático real, e mais de seis segundos durante cada pausa por hover e foco para confirmar permanência. Entrada/saída foram capturadas; foco movido ao textarea durante a saída permaneceu nele.

Evidências adicionais: [reenvio em 320](../.cache/fb_int_3_2/visual/reenvio_320.png), [painel aberto em 390](../.cache/fb_int_3_2/visual/painel_390.png), [painel em 1440](../.cache/fb_int_3_2/visual/painel_1440.png), [foco por Tab](../.cache/fb_int_3_2/visual/foco_teclado.png), [saída](../.cache/fb_int_3_2/visual/saida.png), [altura de 400 px](../.cache/fb_int_3_2/visual/altura_400.png).

Zoom **nativo de 200%** configurado no perfil temporário do Edge, sem emulação de tamanho de dispositivo, confirmado por fator 2 e DPR 2; notificação inline, sem overflow. [Captura](../.cache/fb_int_3_2/visual/zoom_nativo_200.png). O zoom foi restaurado ao final.

Movimento normal foi explicitado no navegador para verificar a animação; movimento reduzido foi exercitado separadamente, com `animation-name:none`. Forced-colors foi emulado por mídia, preservando textos, bordas e botão de fechar; não equivale a uma auditoria nativa do Windows. [Movimento reduzido](../.cache/fb_int_3_2/visual/prefers-reduced-motion.png), [cores forçadas/demonstração](../.cache/fb_int_3_2/visual/forced-colors.png).

Matriz final: **19 POSTs interceptados, zero repassados à API, zero exceções JavaScript e zero avisos React**. [Medições e resultados](../.cache/fb_int_3_2/visual/resultado.json), [roteiro](../.cache/fb_int_3_2/visual.mjs), [log final](../.cache/fb_int_3_2/visual_final.log). Uma tentativa inicial falhou por aspas de seletor no roteiro; corrigida somente a automação. Capturas representativas foram inspecionadas visualmente.

## Banco, limitações e encerramento

Na primeira conferência desta execução, o cluster exclusivo já tinha **sete feedbacks e sete recibos**, e não cinco. Nenhum registro foi removido para coincidir com a contagem histórica. Foi criado backup custom pelo comando existente antes do navegador, e todos os sete foram preservados.

PostgreSQL **18.6**, `127.0.0.1:5558/portal_test`, cluster **7712578530882550764**, dados em `.cache/fb_int_1/pgdata`. Somente consultas READ ONLY para snapshots; nenhum reset, seed, migration, restauração ou envio real. Hashes antes/depois idênticos:

- Feedback: `660a19056379372bfe0e44836d8ba1ebd8f5c78005bd8d84a89530a95c6df718`.
- Recibos: `2f31773efb214cfb6d5108a3853f49648a4f4087adcc147bc4be2f45aff1ed21`.

API, Vite, navegador e cluster foram encerrados; portas 3358/5238/5558 conferidas fechadas. Arquivos privados e segredos permanecem ignorados, sem valores secretos na entrega. As evidências em `.cache` são locais e não acompanham um clone.

Navegador e controle do PostgreSQL exigiram execução fora do sandbox Windows, aprovada para os destinos locais. Não houve ensaio novo de persistência, aparelho físico, leitor de tela, carga ou homologação PostgreSQL 17/HTTPS. A FB-INT-4 permanece responsável pela homologação funcional/operacional autorizada e, se necessário, por novos envios em outro banco exclusivo descartável. Aviso, retenção e responsabilidades institucionais continuam pendentes; flags versionadas permanecem falsas.
