# FUNC-1A — Diagnóstico do gerenciamento dos acordeões de patrimônios

29/11/2026, America/Sao_Paulo. Branch `development/backend`; HEAD `f9803d89c7d91dd397f31780b620c8ab993615ae` (`fix(accessibilidade): foco paginacao e gráficos`). Checkout inicialmente limpo.

**Conclusão:** o banco, a leitura pública e a leitura administrativa já suportam seções personalizadas em `PatrimonioDetalhe`. Falta gerenciá-las no editor React e expor sua gravação validada/auditada na API. A FUNC-1B pode reutilizar o editor, a tabela e o endpoint `PATCH /api/admin/patrimonios/{id}` existentes, com ampliação pontual de contrato. **Não foi identificada necessidade de nova página, endpoint, tabela ou migration.** Uma alteração exclusivamente no frontend não é suficiente para gerenciar todos os acordeões atuais.

## Método e limites

Diagnóstico por leitura de componentes, serviços, rotas efetivamente montadas, Zod, schema Prisma, fontes de carga, implementação OpenAPI, auditoria e testes existentes. A documentação foi confrontada com o código, sem usar o Swagger para executar operações.

Não houve acesso ao banco, chamadas HTTP, navegador, servidor, testes, lint, build, migrations, seed ou importação. Não se afirma que todo registro das fontes versionadas esteja hoje no banco ou publicado. O checkpoint **951/951 frontend** é o da [VIS-5C](homologacao_vis_5c.md), preservado e não reexecutado nesta rodada. Somente este relatório foi acrescentado.

## 1. Inventário dos acordeões públicos

A rota `/patrimonios/:id` usa o parâmetro como **slug**. [PatrimonioDetalhe.jsx](../frontend/src/pages/PatrimonioDetalhe/PatrimonioDetalhe.jsx) monta uma coleção de seções e a entrega a [SecoesAcordeao.jsx](../frontend/src/pages/PatrimonioDetalhe/SecoesAcordeao.jsx). Não há um componente ou campo de banco diferente para cada título editorial.

| Acordeão/origem lógica | Campos que definem o conteúdo | Regra atual |
| --- | --- | --- |
| História | `Patrimonio.historia`; título fixo “História”; ícone fixo `historia` | Opcional. Entra antes das seções personalizadas quando tem texto e nenhum detalhe contém exatamente esse mesmo texto após `trim`. |
| Importância cultural | `Patrimonio.importanciaCultural`; título fixo “Importância cultural”; ícone fixo `importancia` | Mesma regra; aparece depois de História e antes dos detalhes personalizados. |
| Seções personalizadas, em quantidade variável | `detalhes[].titulo`, `texto`, `icone`, `ordem`; `id` identifica o registro | Texto vazio é filtrado. Detalhes são ordenados por `ordem` e concatenados aos dois campos anteriores. Títulos não são uma lista fixa nem um enum. |

Os títulos personalizados incluem conteúdos de história, arquitetura, proteção, usos, memória, cultura e localização documental. Exemplos efetivamente encontrados em [patrimonioSeedData.js](../backend/prisma/patrimonioSeedData.js):

| Grupo de conteúdo — classificação apenas deste diagnóstico | Exemplos de títulos versionados |
| --- | --- |
| História e usos | “Inauguração em 1915”, “O fim do ramal”, “Depois dos trens”, “Muitas funções ao longo dos anos”, “História” |
| Arquitetura | “Taipa de pilão e bambu”, “Arquitetura eclética”, “Art déco e neocolonial”, “Art Nouveau”, “Projeto de Vilanova Artigas” |
| Proteção e relevância | “Proteção estadual e municipal”, “Tombada em 2000”, “O destombamento”, “Importância cultural” |
| Cultura, ambiente e memória | “Irmandades negras”, “Fé e resistência”, “Tradições vivas”, “Biodiversidade e preservação”, “Memória e apagamento” |
| Situação e perdas | “O lugar hoje”, “A demolição”, “O que foi resgatado”, “Edificação remanescente e modificada” |
| Ressalvas documentais/territoriais | “Numeração documental divergente”, “Datas históricas divergentes”, “Referência territorial”, “Sítio histórico e navegação”, “Coordenadas cadastrais SEDUC”, “Sítio de memória” |

Esses grupos não devem virar tabelas, abas obrigatórias ou tipos novos. O inventário funcional é a coleção livre de `detalhes`, além dos dois campos escalares; os exemplos não são um levantamento do conteúdo atualmente publicado no banco.

### Campos persistidos e apresentação

| Campo | Estrutura atual | Uso e suporte administrativo |
| --- | --- | --- |
| `historia` | `String? @db.Text` em `Patrimonio` | Texto editável no formulário atual; título/ícone/posição públicos são fixos. |
| `importanciaCultural` | `String? @db.Text` em `Patrimonio` | Mesmo suporte de História. |
| `detalhes[].id` | UUID, gerado no banco | Identidade da seção; deve ser preservada em edição/reordenação futura. |
| `detalhes[].patrimonioId` | UUID/FK para `Patrimonio`, exclusão em cascata | Vínculo interno; não é um campo livre para o administrador. |
| `detalhes[].titulo` | `String`, obrigatório | Rótulo do botão e heading `h2`; não há edição no formulário atual. |
| `detalhes[].texto` | `String`, obrigatório | Texto literal; `\n\n` separa parágrafos. Não interpreta HTML/Markdown nem transforma URLs em links. |
| `detalhes[].icone` | `String?` | Chave visual opcional, sem enum no Prisma. Ícone decorativo com `aria-hidden`. |
| `detalhes[].ordem` | `Int @default(0)`; índice `[patrimonioId, ordem]` | Ordena as seções. Não existe restrição única de ordem ou título nessa tabela. |

O mapa visual reconhece `historia`, `tempo`, `arquitetura`, `importancia`, `gente`, `ensino`, `natureza`, `tradicao`, `fe`, `musica`, `processo`, `alerta` e `hoje`. Ausência ou chave desconhecida usa `BookOpenIcon`. A fonte canônica contém também `localizacao`, que atualmente recebe esse fallback; uma seleção futura não deve apagar silenciosamente chaves legadas.

A primeira seção inicia aberta; outras podem abrir simultaneamente. Estado aberto/fechado é local, não persistido. Botões usam `aria-expanded`/`aria-controls`; painéis fechados usam `inert` e `aria-hidden`. Não existem campos próprios de publicação, visibilidade, imagem ou referência por seção. A publicação é do patrimônio inteiro.

Resumo, descrição, localização, imagens, fontes/referências, rotas e patrimônios relacionados são blocos distintos da ficha, **não acordeões dessa coleção**.

## 2. Origem e percurso dos dados

| Camada | Origem/comportamento confirmado no código |
| --- | --- |
| Prisma | [schema.prisma](../backend/prisma/schema.prisma): `Patrimonio.historia`, `importanciaCultural` e relação `detalhes` com `PatrimonioDetalhe`, mapeado para `patrimonio_detalhes`. A tabela já possui migration histórica; nenhuma nova é necessária para esses campos. |
| API real pública | `GET /api/patrimonios/{slug}` → controller → `patrimonioService.getPatrimonioBySlug`. Filtra `PUBLICADO`; `publicDetailSelect` devolve os dois textos e detalhes com `id`, `icone`, `titulo`, `texto`, `ordem`, ordenados por `ordem`. |
| API real administrativa | `GET /api/admin/patrimonios/{id}` usa UUID, devolve qualquer status autorizado e inclui `detalhes` ordenados por `ordem`, depois `id`. |
| Frontend público | [patrimoniosApi.js](../frontend/src/services/patrimoniosApi.js) preserva `detalhes` e os textos principais. Se não há detalhes, cria seções derivadas dos dois textos; a página evita repetir esses textos ao compor a coleção. |
| Conteúdo versionado/cargas | `backend/prisma/patrimonioSeedData.js`, `data/patrimonios.js`, `carga-inicial.js`, `import-patrimonios.js` e `sync-patrimonios.js` contêm dados e mecanismos de carga/sincronização de detalhes. Isso é suporte operacional, não CRUD administrativo HTTP. Nenhum deles foi executado. |
| Mock do backend | `services/index.js` seleciona serviços reais ou `mock/services.js` conforme `MOCK_DATA`. `mock/store.js`/`mock/catalog.js` mantêm detalhes em memória e os devolvem no DTO. Não comprovam persistência. |
| Mock do frontend | `features/mocks/patrimoniosMock.js` contém seções estáticas. Fallback da **listagem** somente em desenvolvimento e falha sem resposta HTTP. O detalhe definitivo sempre consulta a API: 404 vira ausência; falha de rede gera erro/retry. Enquanto carrega, a página pode usar temporariamente um item do catálogo. |
| Conteúdo fixo de interface | Títulos/ícones dos dois campos principais, mapeamento de ícones, regra de ordenação/composição e estado inicial aberto são código React; os textos das seções da API não são hardcoded na página. |

`sync-patrimonios.js` reconcilia detalhes por título normalizado e pode atualizar conteúdos conhecidos pela fonte canônica, preservando adicionais segundo suas regras. Uma futura edição administrativa não deve executar esse sincronizador nem alterar seus arquivos; eventual nova sincronização operacional precisa considerar que pode sobrepor textos editados pelo administrador.

## 3. Administração, contratos e validações existentes

[PatrimonioEditor.jsx](../frontend/src/features/admin/components/PatrimonioEditor.jsx) é compartilhado entre [AdminPatrimonios.jsx](../frontend/src/features/admin/pages/AdminPatrimonios.jsx) e [EditarPatrimonioModal.jsx](../frontend/src/features/admin/components/EditarPatrimonioModal.jsx), aberto na ficha pública. Carrega o detalhe administrativo completo por UUID, mantém estado de formulário, ocupação, alterações locais e callbacks de gravação/atualização.

O formulário oferece “História (opcional)” e “Importância cultural (opcional)”. Seu estado inicial e payload **não incluem `detalhes`**. `adminApi.criarPatrimonio` e `atualizarPatrimonio` usam as operações existentes:

| Operação existente | Capacidade pertinente |
| --- | --- |
| `POST /api/admin/patrimonios` | Cria patrimônio como rascunho; aceita História e Importância cultural. Não aceita a coleção `detalhes`. |
| `PATCH /api/admin/patrimonios/{id}` | Edita os dois textos e demais campos permitidos; omissão preserva. Não há contrato validado para gravar `detalhes`. |
| `PATCH .../{id}/publicar` e `.../{id}/arquivar` | Alteram publicação do patrimônio inteiro, somente ADMIN. Não publicam/arquivam uma seção individual. |
| `GET/POST .../{id}/fatos`, `PATCH/DELETE .../{id}/fatos/{itemId}`, `PATCH .../{id}/fatos/ordem` | CRUD e reordenação específicos de fatos, já disponíveis. Não são operações de `PatrimonioDetalhe`. |
| Mesmas operações em `.../{id}/ligacoes` | CRUD e reordenação de patrimônios relacionados, com interface `AdminLigacoes` já integrada ao editor. |

[patrimonioSchema.js](../backend/src/schemas/patrimonioSchema.js) usa `z.strictObject`: campos desconhecidos são rejeitados. `historia` e `importanciaCultural` são strings com `trim`, mínimo de um caractere, opcionais, **não nullable** na escrita. O schema Prisma permite `null`, mas o contrato HTTP atual não. O `PATCH` é parcial e não aceita corpo vazio.

No editor, `opcional()` converte texto vazio em `undefined`. Assim, limpar uma História previamente salva **omite o campo no PATCH e mantém o texto no banco**. Trata-se de lacuna deduzida diretamente do fluxo de código/contrato, sem simular uma gravação nesta rodada. A mesma limitação vale para Importância cultural.

O `detailSchema` do importador aceita array com `titulo`/`texto` não vazios e `icone` opcional/nullable; não é usado pelas rotas administrativas. Não se deve importar o script operacional para validar requisições web.

### Swagger/OpenAPI

O documento ativo vem de `backend/src/docs/openapi.js`, que importa `paths.js` e `schemas.js`; `pathsDestino.js`/`schemasDestino.js` não são a referência ativa desse documento. Os endpoints acima estão documentados, incluindo CRUD editorial de fatos/ligações. **Não há rota documentada ou montada de escrita de `/detalhes`.**

Há uma lacuna adicional de documentação: os DTOs ativos `PatrimonioDetalhe` e `PatrimonioAdmin` não descrevem a propriedade `detalhes`, embora o serviço a devolva. O nome OpenAPI `PatrimonioDetalhe` designa a ficha pública completa e não equivale ao modelo Prisma homônimo de uma seção. A FUNC-1B deve documentar a coleção de resposta e a ampliação de escrita, sem criar rotas novas.

## 4. Autorização e auditoria

- Rotas administrativas passam por `authenticate` e `authorize("ADMIN", "EDITOR")`. São conferidos token, usuário ativo, versão do token e sessão não revogada/não expirada; a identidade usada é a autenticada, não a enviada no payload.
- `updatePatrimonio` permite ADMIN em qualquer status e EDITOR somente em `RASCUNHO`. Publicar/arquivar são exclusivos de ADMIN. O formulário aplica a mesma elegibilidade de edição; o botão de edição na **ficha pública** é mais restrito e aparece somente para ADMIN com UUID. A FUNC-1B deve preservar essas diferenças existentes.
- Escritas principais usam transação, locks existentes, `updatedBy` e eventos `PATRIMONIO_CREATE`/`PATRIMONIO_UPDATE`. A falha ao persistir a auditoria é propagada, permitindo rollback da operação. Comparações sem alteração relevante não geram evento adicional pelo helper.
- `utils/auditoria.js` inclui História e Importância cultural na lista permitida; `formatarAuditoria.js` já as apresenta no Histórico. **A coleção `detalhes` não está coberta por essa serialização nem pela apresentação atual.** Apenas acrescentá-la à lista de campos não basta: o helper genérico de escalares não serializa arrays de objetos.
- `auditoriaService.js` reaplica `auditValues` na leitura. Portanto a futura cobertura deve funcionar tanto na gravação quanto na consulta e apresentação do histórico, sem perder eventos antigos.
- Fatos e ligações têm eventos próprios `FATO_*`/`LIGACAO_*`, inclusive reordenação, snapshots e transações. O serviço limita EDITOR a rascunhos, confere pertencimento dos itens, impede autorrelação/destino duplicado, trata ordem ocupada e recusa identidades legadas consolidadas. Esses mecanismos permanecem separados.
- Consulta ao Histórico (`/api/admin/auditoria`) exige ADMIN. Não é necessário alterar permissões, autenticação ou modelo `AuditLog` para acrescentar a auditoria dos detalhes.

## 5. Matriz de implementação e lacunas

“Implementado” nesta matriz significa identificado no código atual, não nova homologação de runtime.

| Capacidade | Banco/API | Editor/público | Situação global |
| --- | --- | --- | --- |
| Ler e exibir acordeões personalizados | Relação e GET público/admin existentes | Público renderiza a coleção | **Implementado** |
| Cadastrar/editar História e Importância cultural | POST/PATCH validados e auditados | Textareas existentes | **Implementado** |
| Remover conteúdo dos dois campos opcionais | Banco aceita null; HTTP não aceita limpeza | Campo vazio é omitido | **Parcialmente implementado** |
| Cadastrar/editar título, texto e ícone de detalhes | Persistência/leitura existem; contrato de escrita ausente | Controles e estado ausentes | **Parcialmente implementado** |
| Remover/reordenar detalhes | Relação e campo `ordem` existem; escrita HTTP ausente | Ações ausentes | **Parcialmente implementado** |
| Salvar detalhes com validação de vínculo e auditoria | Não há fluxo HTTP específico; auditoria ignora a coleção | Não há envio/comparação no Histórico | **Ausente** |
| Documentar `detalhes` no Swagger ativo | Resposta real não descrita; escrita não definida | Não aplicável | **Ausente** |
| Gerenciamento em seção própria do editor | Editor compartilhado reutilizável | Não existe seção para a coleção | **Ausente** |
| Gerenciar fatos históricos | Modelo, CRUD, ordenação e auditoria próprios | Sem formulário React atual; normalização pública não conserva `fatos` | **Parcialmente implementado**, separado do escopo dos acordeões |
| Gerenciar patrimônios relacionados | Modelo, CRUD, ordenação e auditoria próprios | `AdminLigacoes` integrado; cards públicos por `ligacoes` | **Implementado** para o fluxo atual |
| Publicação independente de cada acordeão | Não há status individual | Não há controle | **Ausente**, mas não necessário ao objetivo atual |

### Coexistência de textos: risco concreto para a integração

A deduplicação pública compara **conteúdo**, não título ou identidade. Existem seções de título “História”/“Importância cultural” também em `detalhes`. Se o administrador altera apenas o campo principal e o detalhe conserva o texto antigo, a página pode passar a mostrar ambos. Analogamente, remover o detalhe não remove o campo principal, que pode continuar aparecendo como acordeão derivado.

A FUNC-1B precisa apresentar claramente as duas origens e preservar essa composição; não converter automaticamente todos os detalhes em História, nem eliminar seções por título. A mesma ressalva vale para os limites de reordenação: hoje os dois textos principais precedem os detalhes quando não deduplicados.

Fatos não devem ser convertidos em texto de acordeão: usam `PatrimonioFato` (`rotulo`, `valor`, `ordem`) e endpoints próprios. A ausência de exibição pública atual é explícita em `PatrimonioDetalhe.test.jsx`. Relacionados usam `PatrimonioLigacao` (`patrimonioDestinoId`, `texto`, `ordem`); o público mostra cards de destinos autorizados pela API e não o texto da ligação. Não reintroduzir fatos ou redesenhar relacionados como efeito colateral desta frente.

## 6. Proposta objetiva para FUNC-1B

1. **Acrescentar uma seção “Conteúdo dos acordeões” ao `PatrimonioEditor` existente**, preferindo uma seção ao acréscimo de navegação desnecessária. Mostrar os dois campos principais com origem/títulos fixos e, separadamente, a lista de seções personalizadas. Oferecer adicionar, editar título/texto/ícone, remover com confirmação e mover para cima/baixo por botões acessíveis. Não adicionar publicação individual, HTML rico ou outra página.
2. **Reutilizar GET e PATCH por UUID.** Estender o PATCH existente com `detalhes` opcional: omissão preserva a coleção; quando enviada, representa a coleção final editada; `[]` remove somente os detalhes personalizados. Itens existentes carregam `id`; novos recebem UUID no backend. Derivar ordens consecutivas da sequência recebida. No cadastro novo, salvar primeiro o patrimônio e habilitar essa seção após obter UUID, seguindo o ciclo já usado para relações/mídias; não é necessário ampliar também o POST inicialmente.
3. **Validar e persistir atomicamente na transação atual.** Validar título/texto não vazios, limites explícitos de tamanho/quantidade a definir no contrato, ícone opcional, IDs distintos e pertencentes ao patrimônio. Rejeitar IDs de outra ficha, em vez de reassociá-los. Criar novos, atualizar existentes e remover apenas os itens explicitamente ausentes da coleção submetida, preservando IDs dos restantes. Não enviar a coleção em salvamentos que não a editaram; definir o tratamento de edição concorrente antes da implementação para evitar sobrescrita silenciosa de dados carregados anteriormente.
4. **Definir limpeza explícita dos dois textos principais no PATCH**, preferencialmente `null`, já compatível com o banco. Omissão continua preservando. Ajustar o frontend para distinguir vazio intencional de campo não enviado; explicar que remover uma origem não apaga uma seção duplicada da outra. Não sincronizar ou deduplicar registros automaticamente por título.
5. **Estender a auditoria existente**, mantendo entidade `Patrimonio` e evento `PATRIMONIO_UPDATE`: serialização permitida da coleção antes/depois, com `id`, título, texto, ícone e ordem; apresentação legível no Histórico. Preservar ausência de evento em no-op e rollback em falha de auditoria. Sem nova tabela ou alteração de permissões. Atualizar também o modo mock para manter paridade do contrato.
6. **Integrar ao ciclo de formulário compartilhado**: estado inicial, dirty/busy, cancelamento, erros e `onSaved`; conferir a atualização da ficha pública e do catálogo depois de salvar no modal. Evitar formulários HTML aninhados; manter `AdminLigacoes` e suas gravações separadas. Preservar nomes acessíveis, foco após adicionar/remover/reordenar, texto literal e comportamento dos disclosures.
7. **Validar na etapa de implementação**, não nesta rodada: round-trip de leitura/edição/remoção/ordenação, IDs estáveis, omissão versus `[]`, limpeza com `null`, duplicidade entre fontes, autorização ADMIN/EDITOR por status, auditoria/rollback, no-op, modo mock e atualização após modal. Reaproveitar os testes atuais e acrescentar regressões direcionadas. Caso haja mudanças funcionais, a FUNC-1B deverá executar as verificações autorizadas nessa etapa, preservando os 951 casos existentes.

## 7. Arquivos relevantes para FUNC-1B

| Grupo | Arquivos e finalidade |
| --- | --- |
| Editor compartilhado | [PatrimonioEditor.jsx](../frontend/src/features/admin/components/PatrimonioEditor.jsx), [PatrimonioEditor.css](../frontend/src/features/admin/components/PatrimonioEditor.css), [AdminPatrimonios.jsx](../frontend/src/features/admin/pages/AdminPatrimonios.jsx), [EditarPatrimonioModal.jsx](../frontend/src/features/admin/components/EditarPatrimonioModal.jsx): interface, estado e retorno após gravação. |
| Cliente HTTP/publicação da ficha | [adminApi.js](../frontend/src/services/adminApi.js), [patrimoniosApi.js](../frontend/src/services/patrimoniosApi.js), [PatrimonioDetalhe.jsx](../frontend/src/pages/PatrimonioDetalhe/PatrimonioDetalhe.jsx), [SecoesAcordeao.jsx](../frontend/src/pages/PatrimonioDetalhe/SecoesAcordeao.jsx): aproveitar contrato e preservar composição. |
| Escrita e validação | [patrimonioSchema.js](../backend/src/schemas/patrimonioSchema.js), [patrimonioService.js](../backend/src/services/patrimonioService.js), [adminPatrimonioController.js](../backend/src/controllers/adminPatrimonioController.js), [adminPatrimonioRoute.js](../backend/src/routes/adminPatrimonioRoute.js): ampliar o PATCH, sem rota nova. |
| Auditoria | [auditoria.js](../backend/src/utils/auditoria.js), [auditoriaService.js](../backend/src/services/auditoriaService.js), [formatarAuditoria.js](../frontend/src/features/admin/formatarAuditoria.js): persistir, sanitizar e apresentar a coleção. |
| Contrato e mock | [schemas.js](../backend/src/docs/schemas.js), [paths.js](../backend/src/docs/paths.js), [catalog.js](../backend/src/mock/catalog.js): documentar leitura/escrita e manter demonstração compatível. |
| Estruturas a reutilizar/preservar | [schema.prisma](../backend/prisma/schema.prisma), [patrimonioEditorialService.js](../backend/src/services/patrimonioEditorialService.js), [patrimonioEditorialRoute.js](../backend/src/routes/patrimonioEditorialRoute.js), [AdminLigacoes.jsx](../frontend/src/features/admin/components/AdminLigacoes.jsx), [PatrimoniosRelacionados.jsx](../frontend/src/pages/PatrimonioDetalhe/PatrimoniosRelacionados.jsx). |
| Testes existentes a estender/conferir | `frontend/test/AdminPatrimonios.test.jsx`, `PatrimonioDetalhe.test.jsx`, `SecoesAcordeao.test.jsx`, `PatrimoniosRelacionados.test.jsx`, `formatarAuditoria.test.js`; `backend/test/adminPatrimonio.test.js`, `adminPatrimonio.integration.test.js`, `patrimonio.test.js`, `patrimonioEditorial.test.js`, `auditoria.test.js`, `auditoriaOperacoes.test.js`. Não executados aqui. |
| Fontes operacionais somente como referência | `backend/prisma/patrimonioSeedData.js`, `import-patrimonios.js`, `sync-patrimonios.js` e migrations históricas: preservar conteúdo, caminhos e recuperação; não usar como mecanismo de salvamento do editor. |

## Encerramento

FUNC-1A concluída como diagnóstico estático. A FUNC-1B requer mudanças pontuais no frontend, no contrato/serviço de escrita existente e na auditoria/documentação, **sem alteração identificada de schema físico ou infraestrutura**. Backend, banco, migrations, endpoints, permissões, autenticação, Feedback, Histórico, Home/+25 e demais implementações permaneceram intactos nesta rodada. Sem commit, push ou deploy.
