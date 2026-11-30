# FUNC-2 — Pesquisa e autocomplete de patrimônios

Início em 29/11/2026 e encerramento em 30/11/2026, America/Sao_Paulo. Branch `development/backend`; HEAD inicial `334fb3a23b72a5c847c7f97b5927d2be94a6119b`. Checkout inicialmente limpo. Referência anterior: [FUNC-1B](implementacao_func_1b.md), com 957 testes frontend aprovados.

## Diagnóstico breve e decisão

| Interface existente | Pesquisa e filtros anteriores | Integração realizada |
| --- | --- | --- |
| Home | Formulário envia `busca` para `/patrimonios`; filtro dos destaques é independente. | Sugestões do catálogo público; escolher uma abre a ficha. Enter sem opção ativa continua enviando a pesquisa. |
| Cabeçalho global | Busca expansível envia ao catálogo; fechamento devolve foco à lupa. | Mesmo autocomplete e abertura da ficha, preservando fechamento e foco. Atende também às demais páginas públicas. |
| Catálogo | Filtro local por nome/bairro/endereço/CEP, categoria principal/adicionais, região e favoritos; URL contém `busca`, `categoria`, `regiao`, `favoritos`, `pagina`. | Sugestões respeitam categoria, região e favoritos. Selecionar preenche a busca, conserva os filtros/parâmetros extras e reinicia a página pelo fluxo existente. |
| Mapa | Mesmo filtro textual local, categoria e URL; seleção abre o painel existente. | Sugestões respeitam categoria; selecionar preenche a busca e seleciona o patrimônio no painel. |
| Outras páginas públicas | Conheça Mais, ficha, Contato e Feedback não possuem outro campo específico de pesquisa de patrimônios. Índices de notícias e navegação editorial têm finalidade própria. | Usam a busca global; nenhum novo campo ou redesign nessas páginas. Pesquisas administrativas ficaram fora do escopo. |

Consultados `PatrimoniosContext`, `patrimoniosApi.js`, `buscarPatrimonios.js`, filtros/handlers das quatro interfaces e `backend/src/services/patrimonioService.js`. O GET público existente filtra `PUBLICADO`, permite `busca`, categoria, situação, bairro, região, número de exibição e paginação. A pesquisa remota já usa `contains` sem distinguir caixa em nomes, textos, detalhes e categorias; não foi presumida equivalência de acentos no PostgreSQL.

**Não foi necessária alteração de backend.** Antes desta etapa, o provider já carregava o catálogo público compartilhado por Home, Mapa e catálogo, por páginas de 100, com trava de 50 páginas. Essa estratégia não foi ampliada nem reexecutada pelo autocomplete. As sugestões usam exclusivamente os itens em memória e mostram até seis resultados. Nenhuma consulta por tecla, nova leitura de banco ou chamada a endpoint administrativo foi introduzida. A normalização existente de DTO mantém o slug no `id` usado pela navegação pública.

## Implementação

- Novo [BuscaPatrimonios.jsx](../frontend/src/components/BuscaPatrimonios/BuscaPatrimonios.jsx), com [estilo local](../frontend/src/components/BuscaPatrimonios/BuscaPatrimonios.css), reutilizado em Home, cabeçalho, catálogo e Mapa.
- Novo [sugerirPatrimonios.js](../frontend/src/features/sugerirPatrimonios.js): mínimo de dois caracteres, até seis sugestões, remoção de IDs duplicados e exclusão defensiva de itens com status explicitamente não publicado. A garantia principal de publicação continua sendo a API pública existente.
- Reaproveitado `normalizarTexto` de [buscarPatrimonios.js](../frontend/src/features/buscarPatrimonios.js), agora exportado: NFD, remoção de acentos e caixa baixa. O filtro anterior não teve sua lógica alterada.
- Relevância, nesta ordem: nome exato, início do nome, início de palavra, trecho interno do nome, categoria/região, demais correspondências do filtro existente, incluindo bairro/endereço/CEP. Empates preservam a ordem do catálogo. Não há correção ortográfica, pesquisa semântica ou IA.
- Categoria principal e região aparecem quando disponíveis, usando metadados normalizados e `CATEGORIA_META` existentes. Não há consulta individual para completar rótulos.
- `combobox`/`listbox` com nomes acessíveis, `aria-expanded`, `aria-controls`, `aria-activedescendant`, opção selecionada e anúncio persistente `polite`. Foco permanece no campo durante navegação; setas circulam pelas opções, Enter seleciona apenas quando há opção ativa, Escape fecha sem apagar o termo, Tab/saída do componente fecham a lista. Clique e toque também selecionam. Enter durante composição de texto não força seleção.
- Estados de carregamento, ausência de sugestões e erro são distintos. O usuário pode continuar a pesquisa livre. A opção ativa é vinculada ao termo e à identidade do item, evitando seleção antiga após mudança de busca ou candidatos.

**Debounce/cancelamento remoto:** não aplicáveis à digitação nesta implementação, pois ela não inicia pedidos remotos. Os resultados são derivados do termo atual e do catálogo atual. Testado o recebimento tardio do catálogo após trocar o termo e após fechar a lista: não reaparece a busca anterior nem se reabre a lista fechada. O anúncio com debounce já existente no Mapa foi preservado. Não se afirma que esta etapa tenha reformulado o controle de concorrência do carregamento global do provider.

Durante o ensaio visual foram corrigidos o recorte das opções pela Home, a rolagem até a última opção ao reabrir com seta para cima e o estilo local do anúncio visualmente oculto. O ajuste de overflow da Home só se aplica enquanto suas sugestões estão abertas. A lista tem rolagem própria, quebra de texto e opções com altura mínima de 44 px.

## Evidências de funcionamento

Navegador Chromium/Edge local, perfil temporário, Vite em `127.0.0.1:5252`, com `configFile:false` e `envDir:false`. Respostas HTTP sintéticas em memória, sem backend/banco: nove patrimônios, duas regiões e uma categoria. Rotas de escrita recusadas pela fixture; serviços externos bloqueados. Não se usou o perfil habitual nem se alterou `localhost:5173`.

| Ensaio | Resultado |
| --- | --- |
| Desktop, 1440 px | Home, catálogo e Mapa com sugestões legíveis, limites horizontais conferidos e sem overflow da página. |
| Mobile, 390 px | Home, catálogo, Mapa e cabeçalho; lista rolável, seleção por toque no cabeçalho e fechamento por Escape/Tab. Inspeção das capturas após os ajustes. |
| Teclado e foco | Seleção por setas/Enter, reabertura com seta para cima traz a última opção à área visível; foco no campo e fechamento conferidos. |
| Acentos/caixa | `ESTACAO` e `arvore` encontram os registros sintéticos “Estação Árvore”. |
| Filtros/URL | Categoria e região restringem sugestões do catálogo; selecionar conserva `origem=ensaio` e região, reiniciando a página. Mapa abre o painel existente. Favoritos e histórico voltar/avançar cobertos pelos testes React. |
| Rede | A contagem de GETs da listagem não aumenta ao digitar/trocar termos/selecionar na Home. Navegar à ficha dispara apenas a leitura de detalhe esperada. Recarregamentos completos do roteiro mantêm as leituras do provider, inclusive duplicação de desenvolvimento por StrictMode. |
| Falha HTTP | Resposta sintética 503 produz “Sugestões indisponíveis”, sem opções antigas. Vazio e carregamento também cobertos nos testes de componente. |
| Geometria e execução | Opções amostradas com 56,39 px de altura e pelo menos 136,18 px de largura; zero exceções JavaScript não tratadas. |

Evidências locais ignoradas pelo Git: [roteiro](../.cache/func_2/navegador.mjs), [resultado](../.cache/func_2/resultado.json), [log](../.cache/func_2/navegador.log), [Home desktop](../.cache/func_2/browser/home_1440.png), [Home mobile](../.cache/func_2/browser/mobile_home.png), [catálogo mobile](../.cache/func_2/browser/mobile_patrimonios.png), [Mapa mobile](../.cache/func_2/browser/mobile_mapa.png), [cabeçalho mobile](../.cache/func_2/browser/cabecalho_390.png). Esses arquivos não acompanham um clone.

## Testes e verificações

Adicionados 14 casos em [BuscaPatrimonios.test.jsx](../frontend/test/BuscaPatrimonios.test.jsx) e [BuscaPublica.test.jsx](../frontend/test/BuscaPublica.test.jsx): normalização, ranking, limites, publicação, metadados, teclado, foco/rolagem, seleção, saída, vazio, carregamento, erro, dados tardios, composição de texto e integração das quatro interfaces.

Os casos anteriores foram preservados. Em `Inicio.test.jsx` e `FluxosFrontendF2.test.jsx`, apenas os seletores dos campos afetados foram ajustados de `textbox` para `combobox`, e o seletor dos destaques passou a usar seu nome acessível. Não foram removidos casos nem enfraquecidas as verificações de filtros, URL, paginação e navegação.

Execução com Node 24.22.1 já disponível, `cmd.exe` e dependências instaladas. Comandos a partir de `frontend`, precedidos por `..\.cache\d4_final\node24\node.exe`:

| Verificação | Comando/resumo | Resultado |
| --- | --- | --- |
| Direcionados iniciais | `node_modules/vitest/vitest.mjs run test/BuscaPatrimonios.test.jsx test/Inicio.test.jsx test/MapaAnuncios.test.jsx test/OrientacaoPagina.test.jsx test/OrganizacaoEditorial.test.jsx --maxWorkers=2` | 74/74, cinco arquivos, 36,05 s, exit 0. |
| Direcionados após ajuste de teclado | `node_modules/vitest/vitest.mjs run test/BuscaPublica.test.jsx test/BuscaPatrimonios.test.jsx test/FluxosFrontendF2.test.jsx --maxWorkers=2` | 28/28, três arquivos, 23,31 s, exit 0. |
| Suíte completa final | `node_modules/vitest/vitest.mjs run --maxWorkers=2` | **971/971 testes, 58/58 arquivos**, 260,22 s: os **957 existentes + 14 novos**, sem falhas. |
| Lint | `node_modules/eslint/bin/eslint.js .` | Exit 0, sem mensagens. |
| Build | `node_modules/vite/bin/vite.js build` | Exit 0, 1.484 módulos, 3,27 s. |
| Whitespace | `git diff --check` | Exit 0; avisos de normalização futura LF/CRLF. |

Logs: [direcionados iniciais](../.ai-scratch/func_2_direcionados.log), [direcionados finais](../.cache/func_2/direcionados_final.log), [suíte final](../.cache/func_2/suite_final.log), [lint](../.cache/func_2/lint.log), [build](../.cache/func_2/build.log). O build conserva os avisos de chunk maior que 500 kB, importação estática/dinâmica do editor e tempo de plugins.

A primeira tentativa de suíte completa foi interrompida após falta de progresso no sandbox e três falhas por seletores antigos `textbox`. Não conta como aprovação. A execução final usa os seletores corrigidos e execução local autorizada. Os ensaios intermediários de navegador que identificaram recorte/rolagem foram substituídos pelo ensaio final completo; critérios funcionais foram preservados. A amostragem de hit-test considera a interseção visível das opções com o contêiner rolável, sem exigir que todas caibam simultaneamente.

## Limitações e preservação

- Sugestões limitam-se ao catálogo público já carregado e aos metadados nele presentes. Não pesquisam texto integral de todas as fichas nem modificam a amplitude da pesquisa remota. A estratégia preexistente de paginação do provider não foi ampliada; otimização para um acervo substancialmente maior fica fora desta etapa.
- O fallback de catálogo mock em desenvolvimento, somente nas condições preexistentes de falha de rede sem resposta HTTP, permanece intacto. Não é apresentado como conteúdo publicado real.
- Browser com fixtures e viewport mobile, sem aparelho físico, teclado virtual ou leitor de tela real. O Mapa foi conferido pelo modo alternativo existente; os avisos de falha do Google Maps decorrem do bloqueio deliberado de serviços externos. O 503 foi induzido. Não se declara conformidade integral WCAG.
- Não houve nova medição percentual de cobertura instrumentada. A preservação refere-se aos casos/assertivas existentes, acrescidos das regressões desta funcionalidade.
- Nenhuma alteração de backend, banco, migrations, contratos HTTP, autenticação ou permissões; nenhuma dependência instalada, seed/importador/sincronizador executado ou formatação massiva. Feedback, Histórico, editor de acordeões, Home/+25 e demais implementações foram preservados. Sem commit, push ou deploy.

**FUNC-2 concluída no escopo descrito:** autocomplete nas quatro interfaces, testes direcionados e suíte completa aprovados, lint/build e conferência de whitespace concluídos. As limitações de navegador, dados e cobertura instrumentada permanecem explícitas acima.
