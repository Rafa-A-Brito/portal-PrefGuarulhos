# VIS-5C — Homologação complementar de acessibilidade

29/11/2026, America/Sao_Paulo. Branch `development/backend`, HEAD inicial `8771241b3069735eefca45020300cd69e5e10764`; checkout inicialmente limpo. Sem commit, push ou deploy.

## Escopo e evidências aproveitadas

Consultados [VIS-5A](auditoria_acessibilidade_vis_5a.md), VIS-5B [1](correcoes_vis_5b_1.md), [2A](correcoes_vis_5b_2a.md), [2B](correcoes_vis_5b_2b.md), [2C](correcoes_vis_5b_2c.md), [3](correcoes_vis_5b_3.md), [4](correcoes_vis_5b_4.md), [5](correcoes_vis_5b_5.md), além de FB-INT [1](feedback_integracao_fb_int_1.md), [2](feedback_integracao_fb_int_2.md), [3](feedback_integracao_fb_int_3.md), [3.1](feedback_integracao_fb_int_3_1.md), [3.2](feedback_integracao_fb_int_3_2.md), [4](feedback_integracao_fb_int_4.md) e [5](feedback_integracao_fb_int_5.md), incluindo seu complemento de simplificação administrativa.

Priorizados Feedback administrativo recém-simplificado, gráficos da Dashboard, formulário público/notificação e modal do Histórico. As correções A01–A14 têm evidências nos lotes VIS-5B; as ressalvas antigas de sobreposição do Contato foram tratadas na VIS-5B.2C e complementadas na FB-INT-3.2. Não foram reabertas como defeitos atuais sem reprodução. As nove falhas públicas mencionadas nos relatórios antigos também não foram presumidas atuais: o checkpoint posterior é de 947 testes aprovados.

Não foi repetida a matriz geral de responsividade/zoom. Navegador em 1440 px, com conferência adicional de Feedback/modal em 390 px. Reutilizados helper CDP, fixtures e cálculo de contraste já existentes nas auditorias. Testes de orientação, anúncios, radar, índice de notícias, Contato e Histórico complementam a inspeção dos componentes alterados.

## Verificações realizadas

Edge/Chromium local, perfil temporário, Vite em `127.0.0.1:5241`, `configFile:false` e `envDir:false`. Sessão e respostas HTTP inteiramente sintéticas; fontes e serviços externos bloqueados. O envio público recebe resposta de fixture em memória, sem encaminhamento ao backend ou persistência. Nenhuma alteração nas configurações de `localhost:5173` ou do perfil isolado.

| Verificação | Resultado observado |
| --- | --- |
| Feedback administrativo | Datas com nomes acessíveis e erro associado; data inválida encaminha foco ao campo; limpeza preserva a interface simplificada. Ausência de seletor de granularidade e gráficos nessa página preservada pelos testes. |
| Paginação | Enter em Próxima, carregamento, conclusão, Tab para a região da lista e retorno por Anterior. Corrigidos foco e anúncio descritos abaixo. |
| Modal de Feedback | Nome “Detalhes do feedback”, foco inicial no título, Tab/Shift+Tab contidos, Escape e retorno a Detalhes. Conferido em 1440 e 390 px. |
| Dashboard | Seis superfícies interativas com nome acessível após a correção; tabelas de valores exatos continuam abrindo com Enter e fechando com Espaço. Tab/Shift+Tab e setas horizontais nos dois gráficos de Feedback preservam foco/nome e exibem tooltips. |
| Feedback público | Validação vazia foca rádio; seta seleciona tipo; Tab alcança comentário e envio. `aria-busy` e status de envio presentes; sucesso recebe foco; Escape no fechamento da notificação devolve foco ao status persistente. |
| Histórico | Modal “Detalhes da alteração” com Tab/Shift+Tab internos, comparação acessível, Escape e retorno ao acionador. Nenhuma alteração no módulo. |
| Idioma, título e nomes | `pt-BR`, títulos específicos nas rotas observadas; nenhuma ausência de nome nos nós expostos de botão, textbox, combobox, imagem e application das três interfaces de Feedback conferidas. |
| Contraste amostrado | Mínimos de **5,63:1** no formulário público, **7,50:1** na seção de Feedback da Dashboard e **5,63:1** no Feedback administrativo. Cores computadas e composição alfa dos fundos; amostra de textos/controles habilitados, sem generalizar para todos os SVGs, imagens, estados hover ou telas. |
| Foco visível | Amostras de textarea público e botões administrativos com outline sólido de 3 px. Captura do modal a 390 px confirma título focado e conteúdo legível. Sem overflow horizontal nos cenários conferidos. |

O ensaio final principal concluiu com zero exceções JavaScript não tratadas. Os testes e a árvore acessível verificam semântica e interação; não comprovam a fala de um leitor de tela.

## Problemas reproduzidos e corrigidos

1. **Paginação perdia a referência de foco.** Com 21 registros sintéticos e limite de 20, Enter em Próxima desmontava o botão durante a consulta e deixava `document.activeElement` no `body`. A correção em `AdminFeedback.jsx` encaminha o foco imediatamente ao título persistente “Contribuições”, sem aguardar a resposta nem capturar foco posteriormente. Após a conclusão, Tab alcança a lista. Não altera paginação, parâmetros ou requisições.
2. **Conclusão da lista não tinha anúncio próprio.** A página e a contagem apareciam apenas em texto comum; o status transitório indicava carregamento. Acrescentada uma região persistente `status`, atômica, visualmente oculta por classe local, com total/página ou resultado vazio. Ela esvazia durante a consulta, evitando anunciar a página antiga como resultado novo. Erros e estados indisponíveis mantêm seus tratamentos existentes.
3. **Dois gráficos de Feedback tinham SVG interativo sem nome.** A árvore do Chromium expunha `application` sem nome, embora o contêiner `img` estivesse rotulado. Acrescentado `aria-label` diretamente ao `AreaChart` e às duas variantes de `BarChart` em `FeedbackGraficos.jsx`. `accessibilityLayer`, dados, tooltips, tabelas e aparência foram preservados. A variante não compacta compartilha a correção e recebe teste, embora a página administrativa atual oculte os gráficos.

Regressões adicionadas: um teste de paginação com resposta retida, anúncio, foco e continuidade por Tab; três testes com Recharts real para nomes no SVG e preservação após atualização dos dados. Nenhum teste anterior foi removido ou enfraquecido.

Evidências locais: [antes](../.cache/vis_5c/antes.json), [navegador final](../.cache/vis_5c/depois/resultado.json), [modal 390](../.cache/vis_5c/depois/modal_feedback_390.png), [roteiro](../.cache/vis_5c/navegador.mjs), [teclado dos gráficos](../.cache/vis_5c/complemento.log). Arquivos em `.cache` são ignorados pelo Git e não acompanham um clone.

## Validação

Node **24.22.1** existente, `cmd.exe`, dependências já instaladas. Nenhuma instalação.

| Execução | Resultado |
| --- | --- |
| Direcionados de Feedback, Histórico, Contato e VIS-5 | **160/160**, 12 arquivos, 85,27 s, exit 0. |
| Novo teste dos gráficos | **3/3**, um arquivo, 10,95 s, exit 0. |
| Rechecagem isolada de AdminFeedback | **28/28**, 11,15 s, exit 0. |
| Suíte completa frontend | **951/951**, **55/55 arquivos**, 272,45 s, exit 0: os **947 existentes + quatro novos**. |
| Lint frontend | Exit 0, sem mensagens. |
| Build frontend | Exit 0, 1.480 módulos, 4,97 s. |
| `git diff --check` | Exit 0; avisos de normalização futura LF/CRLF. |

Comandos a partir de `frontend`, com `..\.cache\d4_final\node24\node.exe`:

- `node_modules\vitest\vitest.mjs run test/AdminFeedback.test.jsx test/SecaoFeedback.test.jsx test/Feedback.test.jsx test/FeedbackNotificacao.test.jsx test/ContatoFoco.test.jsx test/ContatoGeometria.test.js test/AdminAuditoria.test.jsx test/OrientacaoPagina.test.jsx test/IndiceNoticias.test.jsx test/MapaAnuncios.test.jsx test/GraficosNomes.test.jsx test/ContrasteRadar.test.jsx --maxWorkers=2`
- `node_modules\vitest\vitest.mjs run test/FeedbackGraficosNomes.test.jsx --maxWorkers=1`
- `node_modules\vitest\vitest.mjs run --maxWorkers=2`
- `node_modules\eslint\bin\eslint.js .`
- `node_modules\vite\bin\vite.js build`

Logs locais: [direcionados](../.cache/vis_5c/direcionados_final.log), [gráficos](../.cache/vis_5c/graficos.log), [suíte](../.cache/vis_5c/suite.log), [lint](../.cache/vis_5c/lint.log), [build](../.cache/vis_5c/build.log). Build conserva os avisos de chunk acima de 500 kB e importação estática/dinâmica de `PatrimonioEditor`, além do diagnóstico de tempo dos plugins; nenhum aviso suprimido.

O primeiro navegador no sandbox falhou por timeout CDP; os ensaios concluídos usaram execução local autorizada fora dele. A rodada inicial de Vitest no sandbox foi interrompida por falta de progresso e não conta como aprovação. Ajustes em seletores e expectativas dos roteiros temporários não alteraram critérios ou testes existentes.

No complemento dos gráficos, seta para baixo não abriu tooltip. A leitura do middleware da versão instalada de Recharts confirmou setas horizontais; na distribuição vertical, Esquerda avança e Direita retorna. O ensaio final exibiu “Sugestão — 0” e “Elogio — 21”; no temporal, datas e valores foram exibidos com Direita. Não houve alteração da biblioteca nem da interação para acomodar o roteiro.

## Pendências e limitações

- `C:/Windows/System32/Narrator.exe` presente; NVDA ausente nos dois caminhos padrão conferidos. Não há nesta sessão recurso de escuta e controle assistivo interativo: **leitor de tela real não homologado**. Permanecem pendentes a fala de status, navegação dos gráficos e orientação em mudanças de contexto com Narrador/NVDA.
- Sem novo ensaio de login real, Google Maps do provedor, dispositivo físico ou toda a matriz de zoom. As evidências anteriores continuam referenciadas, sem ampliar suas garantias.
- Automação existente utilizada: Vitest/Testing Library, CDP/árvore acessível e medição de contraste reaproveitada. `axe-core`/`@axe-core` não encontrados na instalação frontend; não foram instalados. Não se apresenta esta execução como varredura axe ou certificação WCAG.
- Não houve medição percentual nova de cobertura instrumentada. Preservados os casos existentes e adicionadas regressões específicas.
- Backend, banco, permissões, autenticação, ambientes privados, perfil isolado, Histórico e Home/+25 não foram modificados. Sem nova homologação de persistência ou infraestrutura. Pendências operacionais/institucionais de FB-INT permanecem fora desta etapa.

**VIS-5C concluída no escopo complementar descrito, permitindo avançar para FUNC-1A/1B.** Os problemas reproduzidos foram corrigidos e a suíte completa passou. A homologação com leitor de tela real permanece como pendência explícita; este resultado não declara conformidade integral WCAG nem encerra as pendências operacionais de FB-INT.
