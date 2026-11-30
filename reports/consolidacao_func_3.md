# FUNC-3 — Consolidação dos fluxos públicos

30/11/2026, America/Sao_Paulo. Branch `development/backend`; HEAD inicial `264905b5b80c06057715975df55286724f5697a9`, coincidente com a referência local `origin/development/backend`. Checkout inicialmente limpo; status e referências conferidos sem fetch.

**Etapa concluída sem alterações de código.** Não foram identificadas regressões nos quatro fluxos conferidos. O único arquivo criado nesta etapa é este relatório.

## Situação das funcionalidades

| Funcionalidade | Conferência e resultado |
| --- | --- |
| Página 404 | `App.jsx` mantém a rota curinga com `NaoEncontrada`, cabeçalho/rodapé públicos, identidade visual e links para início e catálogo. O serviço de detalhe converte HTTP 404 em `null`; `PatrimonioDetalhe` mostra “Patrimônio não encontrado” e retorno ao catálogo, mesmo se houver um placeholder antigo. Falha de rede continua sendo erro com nova tentativa, sem substituir a ficha por mock. Testes de roteamento e detalhe aprovados. |
| Filtros e URL | Catálogo deriva busca, categoria, região, favoritos e página de `useSearchParams`; o Mapa deriva busca e categoria. Autocomplete reutiliza os candidatos filtrados e handlers existentes. Seleção no catálogo conserva categoria, região, favoritos e parâmetros extras, reiniciando a página. Digitação usa `replace`; filtros e paginação criam entradas no histórico. Entrada direta com query, voltar/avançar sem desmontar e páginas inválidas/excedentes estão cobertos pelos testes existentes aprovados. |
| Imagens alternativas | `ImagemPatrimonio` permanece nos cards do catálogo, Home, lista/painel do Mapa, galeria da ficha e exposições de Conheça Mais. Normalização e fallback neutro `/imagem-indisponivel.svg` tratam ausência, URL inválida e falha de carregamento; URL válida é preservada, troca da URL reinicia o estado e falha do próprio fallback não cria ciclo. O hero da ficha usa imagem de fundo e mantém a cor navy de base em CSS. Nenhuma fotografia, componente ou estilo precisou ser alterado. |
| Destaque da Home | Separação entre catálogo e conteúdo demonstrativo preservada. Hero aprovado, card compacto à direita, miniaturas e `heroDestaqueMock.extra = 25` intactos. Testes confirmam independência do card fixo, ordem dos destaques, filtro por categoria, navegação, favoritos e estados de carregamento/vazio/erro. |

Compartilhamento/atualização: a URL é a fonte de estado ao montar novamente o catálogo/Mapa; `frontend/nginx.conf` conserva o fallback SPA `try_files $uri $uri/ /index.html` para entrada direta. Essa configuração foi inspecionada, sem iniciar Nginx nem repetir a homologação em navegador. Favoritos são persistidos em `localStorage`: compartilhar `favoritos=1` compartilha o filtro, não os favoritos pessoais. Com armazenamento permanentemente indisponível, os favoritos em memória não sobrevivem à recarga, conforme comportamento preexistente. O parâmetro obsoleto `numeroExibicao` continua sendo removido com `replace`; os demais parâmetros são conservados. Páginas excedentes são limitadas na apresentação, sem canonicalização adicional da URL.

## Implementações anteriores reaproveitadas

- [FUNC-0](correcoes_func_0.md): sincronização de filtros/paginação com URL e histórico, fallback de rotas desconhecidas e reconciliação das expectativas do contador `+25`.
- [FUNC-2](implementacao_func_2.md): autocomplete compartilhado nas quatro interfaces, integração com filtros existentes e testes de regressão. Não houve reconstrução do componente nem nova auditoria visual.
- [Imagens da Home e fluxos públicos](home_referencia_2_imagens_2026_11_18.md): normalizador de URL, componente compartilhado e fallback neutro.
- [FUNC-0.1](correcoes_func_0_1.md) e [FUNC-0.2](correcoes_func_0_2.md): diagnóstico e correção do fallback de exposições; a correção permanece em `ConhecaMais.jsx`.
- [Restauração do card](restauracao_card_mock_2026_11_18.md): isolamento do conteúdo demonstrativo. O `+5` daquele registro histórico foi sucedido pela configuração `+25`, já reconhecida na FUNC-0; não é pendência nem motivo para restauração.
- [FUNC-1B](implementacao_func_1b.md): gerenciamento dos acordeões preservado; nenhuma intervenção no editor ou nos contratos.

## Origem dos dados da Home

| Elemento | Origem e comportamento atual |
| --- | --- |
| Banner do hero | Asset local `viaduto_cid_guarulhos.png`, composição e textos existentes. |
| Card flutuante | `features/mocks/destaquesMock.js`: “Antigo hospital municipal”, “Centro, Guarulhos”, resumo, três assets locais e contador fixo `extra: 25`. Link para `/patrimonios`. O `+25` é demonstrativo, não contagem da API ou indicador de popularidade. |
| Seção Destaques | `Inicio` recebe `patrimonios` de `PatrimoniosContext`, carregados por `listarPatrimonios` via GET público `/patrimonios`. O serviço normaliza DTOs e concatena páginas de até 100 registros, com limite preexistente de 50 páginas. A Home usa os primeiros seis itens na ordem recebida, após o filtro opcional por categoria principal/adicional. Não calcula ranking de tendências ou popularidade. Os links dos cards mantêm o destino de categoria no catálogo. |
| Categorias e pesquisa | Contagens calculadas a partir do mesmo catálogo; sugestões usam os itens já carregados. Não há nova consulta por tecla. |
| Exceção de desenvolvimento | O serviço pode usar `patrimoniosMock` quando `import.meta.env.DEV` e a falha não tem resposta HTTP. Em produção, a falha sobe ao contexto. Portanto, o catálogo é integrado à API, mas o fallback local de desenvolvimento não deve ser apresentado como dado real. |

Não houve consulta ao backend/banco para homologar os registros atualmente publicados. A origem descrita foi confirmada no código; os testes usam dados sintéticos.

## Testes e verificações

Execução via `cmd.exe`, a partir de `frontend`, com o Node já disponível em `.cache/d4_final/node24/node.exe`:

```bat
..\.cache\d4_final\node24\node.exe node_modules\vitest\vitest.mjs run test/RoteamentoPublico.test.jsx test/PatrimonioDetalhe.test.jsx test/FluxosFrontendF2.test.jsx test/BuscaPublica.test.jsx test/BuscaPatrimonios.test.jsx test/Inicio.test.jsx test/ImagemPatrimonio.test.jsx test/ExposicoesImagens.test.jsx test/PlaquetaCard.test.jsx --maxWorkers=2
```

**Resultado: 159/159 testes aprovados, 9/9 arquivos, exit 0, 64,36 s.** Sem edição de testes, remoção de casos ou enfraquecimento de assertivas.

Os **971 testes existentes** e sua cobertura de cenários foram preservados por ausência de alterações nos fontes/testes. A aprovação completa de 971/971 é a evidência anterior da FUNC-2, não uma nova execução nesta etapa. Não houve medição percentual de cobertura instrumentada.

Sem alterações funcionais, não se acionou a validação condicional de suíte completa, lint e build. `git diff --check` e a conferência de whitespace do relatório novo foram aprovados. A conferência final do status identificou somente este relatório como novo.

## Pendências e limites

Nenhuma pendência necessária para encerrar a FUNC-3 no escopo solicitado. A validação atual é de código/configuração e testes React/JSDOM; não repete os ensaios visuais anteriores, não certifica recarga em hospedagem real e não acessa serviços externos.

Backend, banco, migrations, autenticação, permissões, contratos HTTP, Feedback, Histórico, editor de acordeões, autocomplete e Home/+25 permaneceram intactos. Sem redesign, instalação de dependências, commit, push ou deploy.
