# UI-ADMIN.3A — Diagnóstico dos editores administrativos e edição contextual

Data: 03/12/2026. Referência examinada: branch `development/backend`, HEAD `7ac3b53` (`fix(métricas): contabiliza visitas públicas de usuários`).

Checkpoint informado pelo solicitante: **1039/1039 testes frontend aprovados**. Esse resultado é a referência anterior; não foi reexecutado nem certificado por esta investigação.

## 1. Escopo, evidências e decisão recomendada

Investigação estática de rotas, componentes, estilos, clientes HTTP, controllers, schemas, serviços, modelo Prisma e testes existentes. Não foram iniciados frontend/backend, navegador, testes, lint, build, Docker, migrations ou seeds. Não houve conexão com banco, chamadas HTTP de negócio, instalação de dependências, commit, push ou deploy. O único arquivo produzido nesta etapa é este diagnóstico; não foi preparado ZIP.

Na entrada, `git status --short` apontava somente alteração local em `frontend/src/pages/Feedback/Feedback.module.css`. Ela deve permanecer intacta, assim como Footer, Contato, métricas e mudanças UI-ADMIN já incorporadas ao HEAD. A análise descreve o comportamento do código atual, não o conteúdo ou a disponibilidade de uma implantação/banco em execução.

**Conclusão:** é viável entregar ao Claude uma única tarefa frontend: modal comum para os novos editores, extração dos formulários existentes, edição contextual ADMIN de exposições/notícias/eventos e atualização silenciosa das telas. Não é necessário alterar backend, contratos, autenticação, rotas ou dependências. Regiões e Usuários devem receber modais administrativos; não há contexto público regional adequado para acrescentar edição direta agora.

Decisões de escopo propostas para essa tarefa:

- Manter `EditarPatrimonioModal` e `PatrimonioEditor` como referências homologadas, sem migrá-los na mesma entrega. Criar uma estrutura genérica irmã, compartilhada pelos novos modais, a partir das regras comprovadas de acessibilidade e apresentação.
- Reutilizar **um mesmo editor de conteúdo** no administrativo e no público. Exposições têm sua configuração; notícias e eventos compartilham o editor de Novidades.
- Eventos **não são um sexto CRUD nem uma página administrativa separada**: são `Novidade.tipo === "EVENTO"`, na rota `/admin/novidades` e na tabela `novidade`.
- No público, oferecer somente edição de registros existentes. Publicar, arquivar, excluir, criar conteúdos e administrar usuários permanecem no painel.
- Distinguir falha de gravação de falha ao atualizar a tela. Uma resposta de sucesso da escrita nunca deve ser convertida em convite para repetir POST/PATCH porque a recarga falhou.

Referências centrais: [rotas frontend](../frontend/src/App.jsx), [modal homologado](../frontend/src/features/admin/components/EditarPatrimonioModal.jsx), [editor homologado](../frontend/src/features/admin/components/PatrimonioEditor.jsx), [administração de conteúdo](../frontend/src/features/admin/components/AdminConteudo.jsx), [serviço editorial backend](../backend/src/services/conteudoService.js), [schema do banco](../backend/prisma/schema.prisma) e [BRANDING](../frontend/BRANDING.md).

## 2. Matriz geral por recurso

| Recurso | Página/rota atual | Formulário e estilos | Identidade, leitura e persistência | ADMIN / EDITOR | Modal e edição pública |
| --- | --- | --- | --- | --- | --- |
| Regiões | `AdminRegioes.jsx`; `/admin/regioes` | Formulário incorporado à página; `AdminRegioes.css`, `admin.css` | `id` UUID; lista admin paginada, sem GET de detalhe; POST/PATCH → `RegiaoPatrimonio` / `regioes_patrimonio` | ADMIN cria/edita/inativa; EDITOR pode consultar catálogo via API, mas não acessa essa página | Modal administrativo viável. Não acrescentar edição aos filtros ou às etiquetas públicas |
| Exposições | `AdminExposicoes.jsx`; `/admin/exposicoes` | Wrapper de `AdminConteudo.jsx`; `admin.css`, `admin-extras.css`; `ImagemAdmin` | `id` UUID, `slug` estável; GET lista/detalhe, POST/PATCH com imagem → `Exposicao` / `exposicao` | Ambos leem/criam rascunhos; EDITOR edita só rascunhos; ADMIN edita todos e publica/arquiva/exclui | Mesmo modal no painel e nos cards de `/conheca-mais#exposicoes`; público somente ADMIN |
| Novidades — notícias | `AdminNovidades.jsx`; `/admin/novidades` | `AdminConteudo.jsx`, tipo `NOTICIA`; estilos administrativos compartilhados | `id` UUID, `slug` estável; `/admin/novidades`; `Novidade` / `novidade` | Mesmas regras editoriais de Exposições | Mesmo modal nos cards de notícias e em `ItemLinha` da página de detalhes |
| Eventos | Mesma página `/admin/novidades`; seletor Tipo | Mesmo formulário, tipo `EVENTO`; não existe `AdminEventos` | Mesmos endpoints e DTO de Novidades; enum `EVENTO` | Mesmas regras de Novidades | Mesmo modal na agenda de Conheça Mais e em `ItemLinha`; preservar links por hash |
| Usuários | `AdminUsuarios.jsx`; `/admin/usuarios` | Formulário incorporado; `ForcaSenha.jsx`, `forca-senha.css`, `admin.css`, `admin-extras.css` | `id` UUID; `/admins` e `/admins/:id`; `User` / `users`; status separado | Todas as operações somente ADMIN; EDITOR bloqueado na rota frontend e backend | Modal exclusivamente administrativo; nenhuma ação pública |

Todos os caminhos de páginas/componentes administrativos nessa matriz estão sob `frontend/src/features/admin/`. Os estilos públicos de Conheça Mais e Detalhes estão atualmente em `frontend/src/styles/global.css`; não existem folhas próprias dessas duas páginas.

### 2.1 Convenções HTTP, autorização e auditoria comuns

- Os caminhos HTTP descritos abaixo são relativos a `/api`, montado em `backend/src/app.js`. O cliente `frontend/src/services/api.js` usa `VITE_API_BASE_URL` ou `http://localhost:3333/api`.
- Sucesso: `{ success: true, data }`; POST dos cadastros retorna 201; GET/PATCH/DELETE retornam normalmente 200. Lista administrativa paginada: `data: { itens, paginacao: { pagina, limite, total, totalPaginas } }`.
- `api.js` acrescenta Bearer, trata expiração e renovação centralmente. A repetição única após `ACCESS_TOKEN_EXPIRED` já existe porque o backend rejeita antes de efeitos de negócio. Não criar novo cliente HTTP, armazenamento de token, renovação ou retry de escrita nos editores.
- `authenticate.js` valida assinatura, usuário ativo, `tokenVersion`, sessão não revogada e prazo; `authorize.js` usa o papel atual obtido do serviço de acesso, não apenas o que está na UI. O frontend usa `usuario.perfil`; os DTOs de conta e o backend usam `role`. `AuthContext` já faz essa adaptação.
- Schemas Zod estritos rejeitam campos desconhecidos. Não enviar o objeto de leitura inteiro como PATCH: ele contém ID, slug, timestamps e campos administrativos que não pertencem ao corpo de atualização.
- Persistência real via Prisma/PostgreSQL. `services/index.js` troca a implementação por serviços em memória quando `MOCK_DATA=true`; isso não demonstra persistência no banco real.
- Escrita de negócio e `registrarAuditoria(tx, ...)` ficam na mesma transação. `audit_log` mantém ator, ação, entidade, UUID, valores anteriores/novos e timestamp. Falha da auditoria reverte a escrita; alterações sem diferença nos campos auditados não geram evento. Senhas, hashes e tokens não integram os snapshots de usuário.
- Não há `If-Match`, chave de idempotência ou versão de edição para os cinco recursos investigados. Locks protegem invariantes e serializam alterações no banco, mas não impedem que um formulário antigo sobrescreva valores mais recentes.

### 2.2 Matriz HTTP de consulta e escrita

| Recurso | Consultas | Escritas existentes |
| --- | --- | --- |
| Regiões | GET `/regioes` público; GET `/admin/regioes` com `busca` até 100, `ativo=true/false`, `pagina`, `limite` | POST `/admin/regioes`; PATCH `/admin/regioes/:id`; sem DELETE ou GET individual |
| Exposições | GET `/exposicoes` com `busca` até 200, `pagina`, `limite`; GET `/admin/exposicoes` acrescenta `status`; GET `/admin/exposicoes/:id` | POST `/admin/exposicoes`; PATCH `/admin/exposicoes/:id`; PATCH `/admin/exposicoes/:id/publicar`; PATCH `/admin/exposicoes/:id/arquivar`; DELETE `/admin/exposicoes/:id` |
| Notícias | GET `/novidades` com `busca` até 200, `tipo`, `pagina`, `limite`; GET `/admin/novidades` acrescenta `status`; GET `/admin/novidades/:id` | POST `/admin/novidades`; PATCH `/admin/novidades/:id`; PATCH `/admin/novidades/:id/publicar`; PATCH `/admin/novidades/:id/arquivar`; DELETE `/admin/novidades/:id` |
| Eventos | Mesmas consultas de Novidades; filtro HTTP `tipo=EVENTO` disponível, embora a UI administrativa atual não o use | Mesmas escritas de Novidades, com `tipo: EVENTO` no cadastro/edição |
| Usuários | GET `/admins` com `busca` até 254, `role`, `ativo=true/false`, `pagina`, `limite`; GET `/admins/:id` | POST `/admins`; PATCH `/admins/:id`; PATCH `/admins/:id/status`; sem DELETE |

Nas listas paginadas, o schema usa página inicial 1, limite padrão 20 e máximo 100. `buscarTodasAsPaginas` pede lotes de 100 com trava de 50 páginas (até 5000 itens); as referências a coleção completa neste documento descrevem essa intenção do cliente, **sujeita à trava existente**. Não mudar esse contrato/limite para implementar modal. As ações editoriais publicar/arquivar não recebem campos do formulário: seu schema aceita corpo vazio/opcional. Erros seguem `{ success: false, message, details, error: { code, message } }`; `details` pode conter `{ field, message }` de validação.

## 3. Fluxo completo de Regiões

### 3.1 Matriz funcional

| Aspecto | Implementação atual |
| --- | --- |
| Entrada | `App.jsx` exige ADMIN; `AdminRegioes` também verifica `usuario.perfil` e não busca dados se não for ADMIN |
| Leitura | `listarRegioesAdmin({ busca, pagina, limite: 20 }, signal)`; consulta separada do texto digitado; busca aplicada no submit; aborta carregamentos antigos |
| Criação | `editando = "nova"`; `dados = { nome: "", slug: "", descricao: "", ativo: true }` |
| Edição | Copia o objeto da linha da listagem, convertendo descrição nula para `""`. **Não há busca de detalhe** |
| Campos | Nome obrigatório até 100; slug obrigatório até 120 apenas na criação, padrão `[a-z0-9]+(-[a-z0-9]+)*`; descrição/referência documental até 2000; checkbox ativo |
| Corpo | Nome com trim; descrição com trim ou `null`; ativo booleano. Slug somente no POST; PATCH nunca altera identidade pública |
| Estados | `carregando`, `erro`, `sucesso`, `editando`, `salvando`, `bloqueado`, `versao`, `consulta`, `dados`; foco no nome ao abrir |
| Sucesso | Fecha formulário, anuncia preservação de vínculos, incrementa versão e recarrega a consulta atual |
| Falha | `erroRegiao` usa mensagens seguras por status; 401/403/404/409 de escrita bloqueiam novos envios até atualização; falha da listagem também bloqueia ações |
| Duplicação | Guard `if (salvando || bloqueado) return`, controles desabilitados; slug UNIQUE no banco, conflito traduzido em 409. Não há idempotência de POST |
| Upload/operação separada | Nenhum upload. Ativar/inativar faz parte do mesmo PATCH do formulário; não existe DELETE |

O formulário não rastreia alterações locais para confirmar descarte, não contém o foco nem restaura explicitamente o foco ao acionador quando fecha. Esses comportamentos precisam ser acrescentados pelo invólucro modal. A lista continua no DOM durante carregamentos; não existe ajuste automático da página quando o total diminui como existe em Usuários.

### 3.2 Frontend → backend → banco → interface

1. Página → `services/regioesApi.js` → GET `/admin/regioes` → `routes/regiaoRoute.js` → autenticação ADMIN/EDITOR → `listRegioesSchema` → `regiaoController.adminList` → `regiaoService.listarRegioesAdmin`.
2. O serviço consulta `regiaoPatrimonio.count/findMany` em transação, buscando nome **ou slug**, ordenando por nome/ID e aplicando paginação. Retorna registros completos com `id`, `nome`, `slug`, `descricao`, `ativo`, `createdAt`, `updatedAt`.
3. Salvar → POST `/admin/regioes` ou PATCH `/admin/regioes/:id` → autorização adicional ADMIN → UUID/schema estrito → `regiaoController.create/update` → `salvarRegiao`.
4. Criação grava `regioes_patrimonio`; atualização bloqueia a linha com `FOR UPDATE`, confere existência e atualiza somente campos permitidos. Auditoria `REGIAO_CREATE` ou `REGIAO_UPDATE`, entidade `RegiaoPatrimonio`, no mesmo commit. Colisão de slug gera 409.
5. Resposta → fecha edição → mantém busca/página → nova listagem. Não existe sincronização automática de outras páginas montadas.

`Patrimonio.regiaoId` referencia esse catálogo com `onDelete: Restrict`. Inativar não remove vínculos existentes. `validarAtribuicaoRegiao` usa o mesmo lock e impede novas atribuições a região inativa. Região não é bairro, endereço ou geocodificação: não substituir um pelo outro.

Há outra criação regional em `OrganizacaoEditorial.jsx`, dentro de `PatrimonioEditor`. Ela persiste a região imediatamente e só depois seleciona seu UUID no formulário patrimonial; cancelar o patrimônio não desfaz a região. Esse fluxo, seu guard de duplicação e seus testes ficam **somente como referência**, sem conversão em modal aninhado nesta tarefa.

### 3.3 Contexto público e viabilidade

GET `/regioes` retorna apenas regiões ativas, sem paginação, com `{ id, nome, slug }`. Não entrega `descricao` nem `ativo` como campos de edição. Não há GET `/admin/regioes/:id`, GET público individual ou página `/regioes/:slug`.

Regiões aparecem nos filtros de `pages/Patrimonios/Patrimonios.jsx` e como texto em `components/MetadataEditorial/MetadataEditorial.jsx`, consumido pela ficha patrimonial e por `features/mapa/PlaquetaCard.jsx`; sugestões também usam o nome regional em `features/sugerirPatrimonios.js`. O objeto relacionado pode trazer o UUID real, mas editar ali alteraria um catálogo compartilhado, e não apenas a classificação do patrimônio exibido.

**Recomendação:** manter gestão regional no painel e atribuição no editor patrimonial existente. Não criar botões em filtros, chips, sugestões ou metadados só por simetria com notícias. Um contexto público dedicado exigiria decisão de produto fora desta construção; a viabilidade do modal administrativo independe disso.

## 4. Fluxo completo de Exposições

### 4.1 Matriz funcional

| Aspecto | Implementação atual |
| --- | --- |
| Entrada | `AdminExposicoes` monta `<AdminConteudo tipo="exposicoes" api={exposicoesAdminApi} />` |
| Lista | API paginada percorrida por `buscarTodasAsPaginas`; UI recebe array completo; busca por título e filtro de status locais, sem paginação visual |
| Edição | `editar(id)` marca ocupado, chama `api.detalhe(id)`, inicializa formulário, limpa arquivo/preview/erro e foca Título depois de reabilitar controles |
| Criação | Mesmo formulário sem GET de detalhe; marcador `"novo"`; imagem obrigatória |
| Campos obrigatórios | `titulo` até 200; `artista` até 200; `local` até 250; `periodo` até 200; `bio` até 20000 |
| Campo opcional | `ctaSaibaMais`, input URL até 2000; backend aceita HTTP/HTTPS, vazio ou null. O schema de URL não replica explicitamente o limite de 2000 do input |
| Imagem | JPEG/PNG/WebP/GIF, até 10 MiB; criação exige arquivo; edição preserva imagem se não houver novo arquivo; não há remoção avulsa da imagem de exposição |
| Publicação | RASCUNHO/PUBLICADO/ARQUIVADO na lista. Salvar formulário não envia `status`; publicar/arquivar/excluir são ações separadas, confirmadas com `window.confirm`, somente ADMIN |
| Erro e foco | Erro de lista com retry; erro de formulário textual e modal global; falha mantém dados/arquivo; foco retorna a Salvar depois do erro; abertura falha retorna ao acionador ou busca |
| Sucesso | Fecha formulário, mostra `Conteúdo salvo.`, recarrega lista e preserva filtros locais |

`AdminConteudo` mantém hoje, no mesmo componente, lista/filtros e toda a sessão de edição: `editando`, `form`, `arquivo`, `preview`, `formKey`, `ocupado`, `erroForm`, foco pendente. Há limpeza de `URL.createObjectURL` e reinicialização do input de arquivo por `formKey`. Extrair esses estados juntos evita arquivos ou rascunhos vazarem para o próximo registro.

Assim como Usuários, esse formulário incorporado não tem confirmação de descarte, contenção de foco ou trava de rolagem. Cancelar limpa a sessão local. Esses comportamentos do novo modal são requisitos da conversão, não capacidades que a página já possui.

### 4.2 Frontend → backend → banco → interface

1. `conteudoApi.exposicoesAdminApi.listar()` → GET `/admin/exposicoes` paginado → `adminExposicaoRoute` → autenticação ADMIN/EDITOR + validação de query → `adminExposicaoController.list` → `exposicaoService` → fábrica `criarConteudoService` → Prisma `exposicao.count/findMany`.
2. Clique Editar → GET `/admin/exposicoes/:id` com UUID → controller `detail` → `findUnique` ou 404. Leitura é permitida a ADMIN/EDITOR para qualquer status; a restrição de escrita do EDITOR é aplicada também no serviço.
3. Criar → `api.criar(dados, arquivo)` → POST `/admin/exposicoes`, multipart no campo `imagem`. Editar → PATCH `/admin/exposicoes/:id`, JSON quando não há arquivo, multipart quando há.
4. Rota autentica antes do upload; `uploadImagem("exposicoes")` verifica campo, tipo, tamanho e assinatura binária. `createExposicaoSchema`/`updateExposicaoSchema` validam corpo. Controller delega `create/update` e marca `req.uploadPersistido` após sucesso.
5. Create valida papel e imagem, gera slug a partir do título e grava rascunho por padrão. Em colisão UNIQUE há até cinco tentativas internas, usando sufixo UUID nas seguintes: isso resolve colisão de slug, **não deduplica dois cadastros iguais**.
6. Update bloqueia registro com `FOR UPDATE`, exige RASCUNHO se EDITOR, mescla com estado atual, revalida o conjunto e preserva slug. Atualiza `updatedBy`; criação registra `createdBy`; tabela guarda timestamps editoriais e de criação/alteração. Auditoria `EXPOSICAO_CREATE/UPDATE/PUBLISH/ARCHIVE/DELETE`, entidade `Exposicao`, acompanha o commit.
7. Se imagem mudou, o arquivo antigo é limpo após commit. Falha de limpeza é registrada sem transformar gravação confirmada em falha. Antes de persistir, falhas de validação/permissão/banco descartam o upload novo. Exclusão usa quarentena e transação para coordenar arquivo e registro.
8. Resposta normalizada pelo cliente → fecha editor → `carregar()` busca lista de novo. Hoje a recarga não ativa loading inicial, mas uma falha define `erro` e troca a tabela pelo alerta; é necessário preservar tabela e oferecer aviso separado na futura recarga silenciosa.

DTO de leitura: campos do formulário mais `id`, `slug`, `imagemUrl`, `status`, `createdBy`, `updatedBy`, `publicadoEm`, `arquivadoEm`, `createdAt`, `updatedAt`. O DTO público exclui `createdBy/updatedBy`. O cliente mantém `id` como UUID, resolve `imagemUrl` e acrescenta alias `imagem`.

Endpoints adicionais: PATCH `/admin/exposicoes/:id/publicar`, PATCH `.../arquivar`, DELETE `/admin/exposicoes/:id`; não pertencem ao submit de campos. ADMIN também pode enviar status pelos contratos de criação/edição, mas a interface atual usa as ações dedicadas; a construção visual não deve mudar isso.

### 4.3 Proteções e limites atuais

Controles são desabilitados por `ocupado`, mas `salvar`, `editar` e `executar` não têm trava síncrona por ref nem um guard interno geral de reentrada. Isso reduz cliques duplicados na UI, sem garantir idempotência. O novo editor deve impedir reentrada durante requisição, sem repetir uma escrita com resultado incerto.

O formulário só aparece após GET de detalhe. A linha oculta Editar para EDITOR fora de rascunho, porém `AdminConteudo` não revalida explicitamente esse papel/status ao receber o detalhe; se mudou após a listagem, o PATCH recebe 403 do backend. O editor extraído pode informar o bloqueio ao carregar, preservando a validação definitiva do servidor.

Upload editorial é **parte do mesmo POST/PATCH do conteúdo**; escolher arquivo ou visualizar preview não persiste nada. Não importar para Exposições a advertência patrimonial de imagens/referências gravadas separadamente.

### 4.4 Contexto público

`ConhecaMais.jsx`, rota `/conheca-mais`, seção `#exposicoes`: `useConteudoPublico(listarExposicoes)` → GET `/exposicoes` → controller público → `service.list(query, true)` → somente PUBLICADO. Cards `<article className="expo-card">` têm objeto completo com UUID, artista, período, local, biografia, imagem e CTA. Não há página pública individual de exposição.

É adequado acrescentar botão de edição junto ao título/ações do card, exclusivo ADMIN, sem transformá-lo em parte do link externo `Saiba mais`. Usar o UUID do objeto e sempre carregar GET administrativo antes de editar. Após salvar, recarregar a coleção pública de exposições, preservando a página e o contexto visual.

## 5. Fluxo completo de Novidades — notícias

### 5.1 Matriz funcional e DTO

| Aspecto | Implementação atual |
| --- | --- |
| Entrada | `AdminNovidades.jsx` → `<AdminConteudo tipo="novidades" api={novidadesAdminApi} />`; `/admin/novidades` |
| Campos básicos | `tipo` NOTICIA/EVENTO; `titulo` obrigatório até 200; `tag` obrigatória até 100; `data` obrigatória, input date, ISO `YYYY-MM-DD`; `texto` obrigatório até 20000 |
| Resumo | Até 2000; obrigatório quando tipo NOTICIA tanto na UI quanto na validação final backend |
| Metadados | `quando` e `local` opcionais até 250; não são geolocalização nem campos de agenda estruturada |
| Bloco visual | Inputs `blocoDia` até 30, `blocoMes` até 30, `blocoLegenda` até 150; enviados como `bloco: { dia, mes, legenda }` |
| CTA | Inputs `ctaRotulo` até 150 e `ctaUrl` até 2000; preencher ambos ou nenhum; enviados como `{ rotulo, url }` ou `null`; backend exige HTTP/HTTPS |
| Fontes | Array até 50: `veiculo` obrigatório até 200, `assunto` opcional até 500, `url` obrigatória HTTP/HTTPS (input até 2000). Adicionar/remover só altera o formulário local |
| Imagem | Opcional no POST e PATCH; mesma validação de arquivo de Exposições; checkbox de remoção envia `imagemUrl: null` no PATCH; arquivo novo desmarca remoção |
| Lista/estado | Mesmos estados, foco, busca local por título, filtro local por status, mensagens e ações de `AdminConteudo`; não há filtro de tipo na UI atual |
| Permissões | Leitura ADMIN/EDITOR; EDITOR cria/edita rascunhos; ADMIN publica, arquiva, exclui e edita qualquer status |

As strings são aparadas no submit. `formularioInicial` copia fontes e desdobra `bloco/cta`; o payload remonta objetos. A normalização de `conteudoApi` também preenche dia/mês vazios a partir da data para apresentação. Ao editar, esses defaults já podem estar no formulário e ser reenviados; não confundir a normalização atual com uma migração de dados a ser feita por Claude.

### 5.2 Frontend → backend → banco → interface

1. Lista → `novidadesAdminApi.listar()` → GET `/admin/novidades`, todas as páginas; detalhe → GET `/admin/novidades/:id`. `adminNovidadeRoute` valida UUID/query, autentica ADMIN/EDITOR; `adminNovidadeController` delega a `novidadeService` e à mesma fábrica editorial.
2. Submit → POST `/admin/novidades` ou PATCH `/admin/novidades/:id`; JSON sem imagem; multipart com imagem e JSON serializado nos campos `bloco`, `cta`, `fontes` e nulls. `jsonMultipart` aceita tanto objetos JSON quanto strings JSON desses campos.
3. `createNovidadeSchema` exige data calendário válida, textos, URL e resumo para notícia. O schema parcial de PATCH é complementado pela mesclagem/validação final no serviço: mudar EVENTO para NOTICIA sem resumo válido é rejeitado mesmo quando só `tipo` foi enviado.
4. `prepararNovidade` converte data para meia-noite UTC correspondente ao dia ISO; desdobra bloco/CTA em colunas. `Novidade.data` é `DATE`, fontes são `JSONB`, imagem é URL opcional. Não há tabela ou CRUD separado para fontes e CTA.
5. Create/Update/lock/status/upload seguem Exposições. Slug nasce do título, fica estável ao editar e é UNIQUE. Auditoria usa `NOVIDADE_CREATE/UPDATE/PUBLISH/ARCHIVE/DELETE`, entidade `Novidade`, inclusive para eventos.
6. `serializarNovidade` converte data novamente para `YYYY-MM-DD`, remonta `bloco`, `cta` e `fontes`. O cliente normaliza imagem e bloco; a página fecha editor, anuncia sucesso e recarrega a lista mantendo filtros. Falhas preservam formulário e têm os mesmos limites de foco/duplicação descritos em Exposições.

Endpoints de status/exclusão: PATCH `/admin/novidades/:id/publicar`, PATCH `.../arquivar`, DELETE `/admin/novidades/:id`. Arquivamento preserva registro; exclusão é definitiva e confirmada. `publicadoEm` é atualizado ao transitar para PUBLICADO; `arquivadoEm` é definido ao arquivar e limpo ao sair desse estado. Nenhuma dessas ações deve acontecer implicitamente ao salvar campos.

### 5.3 Contexto público

- `ConhecaMais.jsx`, `/conheca-mais#novidades`: filtra `tipo === "NOTICIA"`; primeiras duas notícias em destaque, demais em cards. Helpers locais: `NoticiaImagem`, `NoticiaTag`, `NoticiaLink`. `Leia mais` aponta para `/conheca-mais/detalhes#${id}`.
- `ConhecaMaisDetalhes.jsx`, `/conheca-mais/detalhes`: carrega toda a coleção pública com `useConteudoPublico(listarNovidades)`; `ItemLinha` exibe artigo, data, texto, quando/local, imagem, CTA e fontes. `IndicePagina` usa o UUID como âncora; ícones editoriais buscam `slug ?? id`.
- GET público `/novidades` força PUBLICADO; não existe GET público `/novidades/:id`. A página de detalhes é uma coleção agrupada por mês, e não uma rota individual por notícia.

Botões podem ficar nos cards e no cabeçalho de cada `ItemLinha`, fora dos links de navegação/CTA. Ambos usam o mesmo modal administrativo de conteúdo, passando recurso `novidades` e `item.id`, nunca `slug`, título ou índice de array.

## 6. Fluxo completo de Eventos

### 6.1 Matriz específica

| Aspecto | Comportamento que distingue Evento |
| --- | --- |
| Identidade | Registro `Novidade` com `tipo: "EVENTO"`; mesmo UUID, slug, tabela e auditoria |
| Criação | Em Novo conteúdo de Novidades, selecionar Evento; o default atual é NOTICIA. Não existe rota ou serviço `eventosApi` |
| Obrigatórios | Tipo, tag, data, título e texto; resumo deixa de ser obrigatório. `quando`, `local`, bloco, CTA, fontes e imagem continuam opcionais |
| Modelo de data | Um único dia ISO para ordenação; `quando` permite descrição textual de horários/períodos; não introduzir início/fim, duração, timezone ou recorrência no contrato |
| Edição | GET `/admin/novidades/:id` carrega `tipo: EVENTO`; PATCH no mesmo endpoint. Permitir a troca de tipo já existente, aplicando resumo obrigatório se virar notícia |
| Persistência | `novidadeService` → `conteudoService` → `novidade`, `tipo_novidade`, fontes JSONB, auditoria `NOVIDADE_*`; upload opcional no mesmo request |
| Publicação/erro | Mesmos estados e permissões de notícias, mesmos controles e limites de duplicação |

### 6.2 Interação → HTTP → banco → apresentação pública

Selecionar Evento → preencher formulário compartilhado → POST/PATCH `/admin/novidades` → autenticação/validação/upload → validação final com `tipo: EVENTO` → transação em `novidade` e `audit_log` → DTO aninhado normalizado → lista administrativa atualizada. Publicar/arquivar/excluir permanecem requests separados ADMIN.

GET `/novidades` também retorna eventos publicados. Em `ConhecaMais.jsx`, a agenda `#agenda` seleciona até **quatro** próximos eventos, ordenados pela data crescente a partir de hoje no fuso local. Se não há futuros, usa os mais recentes em ordem decrescente. Há link para agenda completa e contagem de eventos restantes. Em Detalhes, os mesmos registros usam `ItemLinha`, classe `detalhes-item--evento`, agrupamento por mês e ordenação recentes/antigos.

A agenda renderiza o resumo do evento dentro de um `<Link className="ultima">`. O botão de edição deve ser **irmão do Link**, nunca botão dentro de link. No detalhe deve ficar no artigo, e não no índice de navegação. Alterar data/tipo pode deslocar o item para outro mês, removê-lo dos quatro da agenda ou transferi-lo entre notícia/evento; o pós-save precisa recalcular todas essas derivações e resolver foco quando o acionador deixa de existir.

## 7. Fluxo completo de Usuários

### 7.1 Matriz funcional

| Aspecto | Implementação atual |
| --- | --- |
| Entrada | `/admin/usuarios` sob `RotaProtegida` ADMIN; menu administrativo condicionado ao perfil |
| Lista | `listarUsuarios({ pagina, limite: 20, busca?, role?, ativo? }, signal)`; busca por nome/e-mail aplicada no submit; filtros de perfil/situação imediatos; aborta leitura anterior |
| Paginação | Mantém consulta após gravação; se página excede `max(1, totalPaginas)`, corrige para última válida e consulta de novo |
| Criar | Nome obrigatório até 100; e-mail obrigatório até 254; password somente na criação; perfil default EDITOR; conta nasce ativa |
| Editar | GET fresco por ID antes de abrir; nome/e-mail/role; não tem senha nem controle de status dentro desse formulário |
| Senha | Pelo menos 12 caracteres Unicode (`Array.from`), no máximo 72 bytes UTF-8 (`TextEncoder`); `ForcaSenha` orienta força, sem criar contrato adicional de complexidade |
| Própria conta | Select de perfil desabilitado; atualização dos próprios dados chama `atualizarUsuario` do contexto; botão de status desabilitado para a própria conta |
| Status separado | Ativar/desativar na linha; desativação pede confirmação; PATCH dedicado; ocupa a página e recarrega lista |
| Estados | `aberto`, `editando`, `abrindo`, `formulario`, `erroFormulario`, `salvando`, `alterandoStatus`; `ocupado` combina abertura/gravação/status; lista tem loading/erro/revisão próprios |
| Erros | 400/409 ao salvar ficam no formulário; demais erros vão ao modal global; falha de detalhe devolve foco ao Editar depois de reabilitado; falha mantém valores locais |
| Foco | Nome após consulta/criação; Cancelar retorna ao acionador se conectado/habilitado. Quando removido, atualmente evita focá-lo, mas não define fallback lógico como Conteúdo |
| Duplicação | Botões/fieldset desabilitados durante operação; não há trava síncrona própria no início de salvar/status. E-mail UNIQUE evita segunda conta com mesmo e-mail, mas não substitui controle de reentrada |

### 7.2 Frontend → backend → banco → interface

1. `services/adminApi.js` → GET `/admins` ou `/admins/:id` → `adminRoute` com autenticação e autorização ADMIN para **todos** os métodos → schemas → `adminController` → `adminService` → Prisma `user`.
2. `listAdmins` busca nome/e-mail, filtra `role/isActive`, ordena nome/ID e pagina. `getAdmin` inclui contas inativas. DTO explícito: `{ id, nome, email, role, ativo, criadoEm, atualizadoEm }`; não entrega hash, senha, tokenVersion ou sessões.
3. POST `/admins` recebe `{ nome, email, role, password }`: Zod apara nome/e-mail, converte e-mail em minúsculas e valida tamanho da senha; `hashPassword` gera hash; transação cria `users` ativo e auditoria `USER_CREATE`.
4. PATCH `/admins/:id` recebe `{ nome, email, role }`, sem senha ou ativo. O serviço bloqueia em ordem de UUID todos os ADMINs ativos e o alvo, em READ COMMITTED; impede auto-rebaixamento e perda do último ADMIN ativo; atualiza usuário + `USER_UPDATE` na mesma transação. E-mail duplicado gera 409 `ADMIN_ALREADY_EXISTS`.
5. PATCH `/admins/:id/status` recebe `{ ativo: boolean }`. Bloqueia autodesativação e desativação do último ADMIN; se status já é o pedido, retorna sem modificar timestamps/versões. Mudança real, inclusive reativação, incrementa `tokenVersion`, revoga sessões ainda abertas em `auth_sessions` e grava `USER_ACTIVATE/DEACTIVATE` atomicamente.
6. Sucesso no formulário → atualiza contexto se for a própria conta → fecha → recarrega consulta/página. Sucesso no status → recarrega. O loading atual desmonta a tabela, o que deve ser evitado em recargas pós-save do modal para preservar posição/foco.

Não há DELETE de usuário, upload ou redefinição de senha administrativa nesse editor. A troca da própria senha continua em `/admin/senha` → PATCH `/auth/senha`, fora do escopo. Rebaixamento de outra conta altera a autorização efetiva porque cada autenticação lê seu papel atual; não modificar a política de sessões/autenticação nesta tarefa.

## 8. Referência homologada e arquitetura recomendada

### 8.1 O que aproveitar de Patrimônios

`AdminPatrimonios` já separa lista/filtros/status de editor. `EditarPatrimonioModal` é montado tanto ali quanto em `PatrimonioDetalhe`, carrega `PatrimonioEditor` por `lazy/Suspense` e usa `createPortal(document.body)`.

O padrão a preservar nos novos modais inclui:

- `role="dialog"`, `aria-modal`, título associado por ID único; foco inicial previsível, Tab/Shift+Tab contidos incluindo rodapé e `summary`.
- Fundo inerte, preservando/restaurando atributos anteriores; modal global `alertdialog` tem prioridade, inclusive se estiver dentro de `#root`.
- `Escape`, X, Cancelar e clique no fundo passam pela mesma política de fechamento; backdrop só fecha se o clique começou e terminou no fundo.
- Durante leitura/gravação relevante, impedir fechamento que perca sessão de edição; durante gravação/upload, apresentar aviso acessível. Confirmar descarte se houver alterações locais.
- Travar overflow do body com compensação da barra; restaurar overflow, padding, posição e foco com `preventScroll`; limpar listeners/observadores na desmontagem.
- Cabeçalho e ações visíveis, corpo rolável, footer associado ao **formulário nativo** por `form={formId}` quando fora dele. Validação HTML e Enter devem continuar funcionando.
- Layout com altura por viewport/dvh, safe areas no celular, foco visível, alvos de toque de 44 px, adaptação para janela baixa/zoom, movimento reduzido. Referência atual: largura máxima 1120 px, altura máxima 900 px, backdrop z-index 900 e erro global acima; os novos formulários curtos podem ter largura menor.

O modal de patrimônio não é uma base genérica pronta: importa e instancia `PatrimonioEditor`, conhece `uuid`, categorias, criação de rascunho que permanece aberta e avisos sobre imagens/referências/regiões/ligações persistidas separadamente. Usá-lo diretamente para os demais recursos exigiria props artificiais e acoplamento incorreto.

**Proposta:** criar `EditorModal` sem conhecimento de recurso/API. Os novos editores o compartilham. Conservar o modal patrimonial intacto como referência de comportamento e CSS; não introduzir o risco adicional de modificar seu ciclo de criação/UUID e uploads nesta tarefa. A estrutura comum nasce reutilizável sem exigir uma migração do editor já homologado.

### 8.2 Divisão de responsabilidades

| Unidade proposta | Responsabilidade e fronteira |
| --- | --- |
| `EditorModal.jsx` + `EditorModal.css` | Portal, título/subtítulo, corpo/rodapé, foco, inert, rolagem, prioridade de erro global, fechamento, descarte e status ocupado. Recebe conteúdo/ações e políticas por props; não chama API |
| `ConteudoEditor.jsx` + `ConteudoEditor.css` | Extrair de AdminConteudo constantes/campos, normalização do formulário, estados locais, detalhe, validação, fontes, arquivo/preview, payload e save. Configuração `tipo`/`api` existente distingue Exposições de Novidades; Evento segue enum do formulário |
| `EditarConteudoModal.jsx` | Combina invólucro e ConteudoEditor, define rótulos de criação/edição, encaminha `onSalvo`, estado sujo/ocupado e retorno de foco. Mesma exportação no painel e no público |
| `RegiaoEditor.jsx` + `RegiaoEditor.css`; `EditarRegiaoModal.jsx` | Extração dos campos/payload/erros e sessão de edição de Regiões. Recebe objeto da linha e modo criar/editar, sem inventar endpoint de detalhe. Mantém política de bloqueio/recarregamento |
| `UsuarioEditor.jsx` + `UsuarioEditor.css`; `EditarUsuarioModal.jsx` | Extração do formulário, leitura por UUID, validação de senha, erro e save. Reutiliza ForcaSenha/useAuth; mantém atualização da própria conta. Status continua na listagem |
| `EdicaoConteudoPublico.jsx` + `EdicaoConteudoPublico.css` | Controle contextual compartilhado: elegibilidade ADMIN, registro/API real, botão e modal de conteúdo. Controla no máximo uma sessão de edição por página; botão separado dos links |
| `useConteudoPublico.js` (extensão compatível) | Preservar API atual `itens/carregando/erro/tentarNovamente` e acrescentar recarga silenciosa aguardável, aviso de sincronização e invalidação de respostas antigas |
| Páginas existentes | Conservam filtros, paginação, ordenação, listagem, ações de status e estado de abertura. Recebem callback após gravação para reler fonte apropriada sem desmontar a página |

Os nomes novos são recomendações de arquivos a criar, não artefatos já implementados. Não é necessário introduzir um motor genérico de formulários ou biblioteca de estado/modal. Se forem úteis helpers internos de serialização, mantê-los junto ao editor; extraí-los para utilitários apenas se houver consumidor real.

Contrato sugerido do invólucro: `titulo`, `subtitulo`, `ocupado`, `sujo`, `onSolicitarFechar`, `retornoFoco`, `children`, slot de ações e aviso acessível. A propriedade `sujo` compara estado local com o baseline carregado, incluindo arquivo/remoção/fontes; não usar `updatedAt` como substituto de versão otimista. Callbacks de editor devem distinguir `onSalvo({ id, dados, criado })` de cancelamento; o pai só invalida dados depois de sucesso confirmado.

Criações de Conteúdo, Região e Usuário hoje encerram o formulário após POST. Preservar isso. Não herdar a permanência aberta de Patrimônios, que existe para anexar imagens/referências depois de obter UUID. Para esses três novos editores, cancelar antes do submit não tem efeitos persistidos.

### 8.3 Extrações e preservação de estado

- `AdminConteudo`: manter `itens`, busca/filtro, estado da lista, sucesso e publicar/arquivar/excluir; mover toda a sessão do formulário para ConteudoEditor. Guardar acionador e resolver retorno por UUID, depois busca/novo. Revalidar status ao abrir para EDITOR e impedir resposta tardia de abrir outro registro.
- `AdminRegioes`: manter consulta, busca, página, versão, lista e bloqueio da consulta; transferir formulário e bloqueio de edição com regra clara de atualização. Erros 401/403/404/409 não podem ser “resolvidos” apenas fechando/reabrindo o modal e reenviando a mesma escrita. Preservar o caminho de Atualizar regiões para reler e revisar dados.
- `AdminUsuarios`: manter filtros, paginação, lista, status separado e proteção da própria conta; mover formulário/abertura/salvamento. Resolver foco após a lista recarregada, inclusive quando filtro/status/nome retira o item. Preservar correção da página inválida.
- O pai permanece montado. Não usar `navigate`, reload global ou key variável na página para abrir/fechar editores. Guardar busca digitada e consulta aplicada separadamente onde já são distintas.
- Uma trava síncrona local de envio, liberada no finally, evita reentrada além de `disabled`; ela não promete deduplicação no backend. Se POST teve sucesso, recarga falhou, mostrar sucesso com aviso e oferecer **somente nova leitura**.
- Fechamento por navegação/desmontagem deve limpar pedidos pendentes e impedir atualização de estado obsoleto. Não alterar guards de rota/autenticação para implementar modais.

## 9. Edição contextual: contratos, mocks e sincronização

### 9.1 Matriz dos pontos públicos

| Contexto | Dados/identificador | Editor/carga administrativa | Atualização depois de salvar |
| --- | --- | --- | --- |
| Cards de notícia, Conheça Mais | `novidades.itens`, NOTICIA, `item.id` UUID | EditarConteudoModal → `novidadesAdminApi.detalhe(id)` | Reconsultar novidades; recalcular destaque, cards, contagem e agenda se tipo mudou |
| Agenda de eventos, Conheça Mais | Mesma coleção, EVENTO, `item.id` UUID | Mesmo modal e endpoint de Novidades | Recalcular quatro eventos, ordem e restantes; foco alternativo se evento saiu do recorte |
| Artigos de notícias/eventos, Detalhes | `ItemLinha`, âncora `id`, slug para ícone | Mesmo modal de Novidades | Recalcular meses, índice, fontes deduplicadas e seleção; preservar ordem e hash válidos |
| Cards de exposição, Conheça Mais | `exposicoesEstado.itens`, `e.id` UUID | Mesmo modal configurado para Exposições → detalhe admin | Reconsultar exposições e recalcular grid de uma/duas/múltiplas exposições |
| Filtros/metadata regional | ID/slug/nome do catálogo ou relação patrimonial | Sem contexto direto recomendado; não existe detalhe admin por ID | Nenhuma nova edição pública; consumidores continuam sua leitura normal |
| Usuários | Nenhum contexto público | Não disponibilizar | Exclusivamente administrativo |

A ficha pública de Patrimônios é referência para a condição ADMIN, UUID administrativo, editor compartilhado e separação entre gravação e atualização. Porém, ela tem identidade pública por slug e um catálogo/contexto próprios. Não copiar sua recuperação por slug nem seus callbacks de operações persistidas para conteúdos cujo ID público já é UUID.

### 9.2 Dados reais e demonstração

- `conteudoApi.normalizar` preserva o UUID backend em `id`. Em Patrimônios, a normalização usa slug em `id` e UUID em `uuid`; **essa convenção não se aplica a Novidades/Exposições**.
- Em DEV, somente falhas de rede sem resposta (`ERR_NETWORK`, `ECONNABORTED`, `ETIMEDOUT`) acionam `features/mocks/conteudoMock.js`; os itens recebem `demonstracao: true`. Lista vazia, erro HTTP e produção não recebem esse fallback.
- Exemplos locais usam IDs como `demo-roberto` ou identificadores textuais de notícias. Não renderizar botão administrativo quando `demonstracao`, identidade inválida, sessão ainda carregando ou conteúdo ainda não carregado. Não deduzir UUID por título, slug, posição ou mock.
- A API em `MOCK_DATA=true` usa UUIDs sintéticos válidos e implementações em memória (`backend/src/mock/content.js`/`store.js`). Seus DTOs editoriais não carregam necessariamente `demonstracao: true`. **UUID válido e ausência dessa flag não provam origem de produção.** O modo mock deve ser isolado pela configuração do ambiente de prévia; não adicionar campos ao contrato backend para resolver isso nesta tarefa.
- Nenhuma evidência de runtime foi coletada para afirmar se os registros de uma implantação específica são reais. A disponibilidade de IDs e endpoints está confirmada nos contratos e implementação.

### 9.3 Autorização e mídia

Renderizar controle contextual somente após restauração da sessão e `usuario.perfil === "ADMIN"`, com item de fonte apta à edição. O backend já autoriza ADMIN em GET/PATCH editoriais. EDITOR continua sem botão público, embora possa editar rascunhos no painel.

Não pré-carregar detalhes administrativos para todos os cards nem colocar DTO administrativo no estado público. Consultar somente quando abrir o editor. Sessão expirada/revogada deve seguir o `api.js`/AuthContext existentes; 403 não deve virar sucesso local. Se a autorização for perdida durante leitura/save, não manter controles ativos que dependem dela.

`ImagemAdmin` já consulta mídia editorial do próprio backend como Blob autenticado e revoga URL temporária. Imagens não publicadas exigem Bearer; `<img src>` sozinho não o envia. Servidor usa `/uploads/exposicoes/:arquivo` e `/uploads/novidades/:arquivo`, consulta publicação a cada GET/HEAD e envia `private, no-store`. Preservar esse componente no editor, inclusive quando aberto pelo público; não expor token em URL ou enviar Bearer a CTA/hosts externos.

### 9.4 Recarga silenciosa e conteúdo não publicado

O hook público atual limpa `itens` ao tentar novamente e também ao falhar. Isso serve para o estado inicial/retry atual, mas não para o pós-save. Acrescentar um caminho silencioso que mantenha a coleção enquanto consulta, invalide respostas antigas e devolva o resultado ao chamador, sem mudar o comportamento de retry inicial existente.

Fluxo recomendado:

1. Guardar referência do acionador, ID, posição de rolagem e, quando pertinente, artigo/offset visual; manter página, filtros e URL.
2. Abrir mesmo editor por UUID e carregar detalhe administrativo completo. Carregamento/falha ficam no diálogo, sem zerar o conteúdo público.
3. Confirmar POST/PATCH administrativo. No público só haverá PATCH; salvar não publica nem arquiva.
4. Reconsultar a lista **pública** correspondente, que continua filtrando PUBLICADO mesmo se o cliente estiver autenticado. Não substituir coleção pública pela resposta do GET/PATCH admin.
5. Se sucesso da recarga e item presente, atualizar derivados e devolver foco ao botão do mesmo ID; se mudou de posição, preservar contexto visual quando possível, sem forçar navegação.
6. Se sucesso da recarga e item ausente, removê-lo da lista, informar que não está mais disponível publicamente e focar título da seção ou próximo controle útil. Arquivamento/exclusão pode ter ocorrido em outro contexto; ausência em um recorte de quatro eventos, isoladamente, não prova despublicação.
7. Se o GET público falhar, informar “alterações gravadas; não foi possível atualizar a visualização”, manter dados anteriores identificados como desatualizados e oferecer retry de leitura. Não afirmar publicação nem expor a versão administrativa. Se já for conhecido que o registro está não publicado, não conservar o artigo como conteúdo público válido.

Na página de Detalhes, o efeito de rolagem depende hoje de `[hash, ids]`. Uma nova lista recria grupos/IDs e pode executar `scrollTo(0, 0)` sem hash ou rolar novamente à âncora, mesmo sem navegação do usuário. Separar intenção de navegação/carga inicial da reconciliação pós-save; suprimir a rolagem automática apenas nessa atualização. Preservar o comportamento de acesso direto, hash após carregamento e clique no índice.

Se o hash aponta ao item que desapareceu, ajustar apenas essa âncora obsoleta com `replace`, para seção/âncora válida, sem nova entrada no histórico nem salto arbitrário. Se o item permanece, manter hash, ordem recentes/antigos e posição. O painel móvel do índice é um `<dialog>` nativo: fechá-lo antes de abrir edição evita disputa com o portal/inert e a camada superior do diálogo nativo. Não colocar botões de edição dentro dele.

Não há cache compartilhado entre as duas páginas públicas de conteúdo hoje. A tela atual pode reler sua coleção; ao navegar à outra, seu hook monta e consulta novamente. Não é necessário introduzir cache global ou contexto de conteúdo para essa entrega.

## 10. Arquivos para a tarefa única do Claude

Esta é uma delimitação de edição e de referências; **não é um pacote ZIP nem autorização para alterar arquivos nesta investigação**. Todos os caminhos abaixo são relativos à raiz do repositório. Arquivos de referência podem ser importados/consultados, mas não devem sofrer alterações para fazer a prévia funcionar.

### 10.1 Arquivos existentes que poderão ser modificados

| Caminho exato | Mudança permitida na futura construção |
| --- | --- |
| `frontend/src/features/admin/components/AdminConteudo.jsx` | Extrair formulário; montar modal; preservar lista, filtros, publicação/arquivo/exclusão; recarga e foco |
| `frontend/src/features/admin/pages/AdminExposicoes.jsx` | Apenas integração/configuração do editor de exposições se necessária; wrapper pode permanecer igual |
| `frontend/src/features/admin/pages/AdminNovidades.jsx` | Apenas integração/configuração do editor compartilhado de notícia/evento se necessária |
| `frontend/src/features/admin/pages/AdminRegioes.jsx` | Abrir modal; extrair formulário; preservar catálogo/paginação/bloqueios e recarga |
| `frontend/src/features/admin/pages/AdminRegioes.css` | Ajustes locais da página decorrentes da retirada do formulário; não renomear classes por estética |
| `frontend/src/features/admin/pages/AdminUsuarios.jsx` | Extrair formulário; integrar modal; preservar filtros/status/contexto e foco |
| `frontend/src/pages/ConhecaMais/ConhecaMais.jsx` | Controles contextuais em notícias/eventos/exposições, integração modal e reconciliação das coleções |
| `frontend/src/pages/ConhecaMaisDetalhes/ConhecaMaisDetalhes.jsx` | Controle em ItemLinha, integração modal, recarga e preservação de índice/hash/rolagem |
| `frontend/src/hooks/useConteudoPublico.js` | Extensão compatível para recarga silenciosa aguardável e proteção de respostas tardias; manter consumidores atuais |

Preferir CSS dos novos componentes para a apresentação dos modais e dos botões públicos. `admin.css`, `admin-extras.css` e `global.css` são referências compartilhadas, **não alvos de redesign**; assim se evita afetar Footer, Contato, Feedback, painel, métricas e páginas fora do escopo. Não há necessidade de alterar `App.jsx`, navegação, guards ou serviços HTTP.

### 10.2 Componentes/arquivos novos recomendados

```text
frontend/src/features/admin/components/EditorModal.jsx
frontend/src/features/admin/components/EditorModal.css
frontend/src/features/admin/components/ConteudoEditor.jsx
frontend/src/features/admin/components/ConteudoEditor.css
frontend/src/features/admin/components/EditarConteudoModal.jsx
frontend/src/features/admin/components/RegiaoEditor.jsx
frontend/src/features/admin/components/RegiaoEditor.css
frontend/src/features/admin/components/EditarRegiaoModal.jsx
frontend/src/features/admin/components/UsuarioEditor.jsx
frontend/src/features/admin/components/UsuarioEditor.css
frontend/src/features/admin/components/EditarUsuarioModal.jsx
frontend/src/components/EdicaoConteudoPublico/EdicaoConteudoPublico.jsx
frontend/src/components/EdicaoConteudoPublico/EdicaoConteudoPublico.css
```

Os wrappers finos podem usar apenas o CSS do invólucro/editor. Não criar páginas, endpoints, schemas ou serviços exclusivos de eventos. Não instalar biblioteca de modal, formulário, UI ou mocks.

### 10.3 Referências frontend obrigatórias, somente leitura

| Grupo | Caminhos exatos |
| --- | --- |
| Visual homologado | `frontend/BRANDING.md`; `frontend/src/styles/global.css`; `frontend/src/features/admin/admin.css`; `frontend/src/features/admin/admin-extras.css`; `frontend/src/features/admin/components/EditarPatrimonioModal.jsx`; `frontend/src/features/admin/components/EditarPatrimonioModal.css`; `frontend/src/features/admin/components/PatrimonioEditor.jsx`; `frontend/src/features/admin/components/PatrimonioEditor.css` |
| Integração homologada | `frontend/src/features/admin/pages/AdminPatrimonios.jsx`; `frontend/src/pages/PatrimonioDetalhe/PatrimonioDetalhe.jsx`; `frontend/src/pages/PatrimonioDetalhe/PatrimonioDetalheEdicao.css`; `frontend/src/pages/PatrimonioDetalhe/PatrimonioDetalhe.css` |
| Transporte e contratos | `frontend/src/services/api.js`; `frontend/src/services/adminApi.js`; `frontend/src/services/conteudoApi.js`; `frontend/src/services/regioesApi.js`; `frontend/src/services/patrimoniosApi.js` |
| Autenticação/rotas/layout | `frontend/src/App.jsx`; `frontend/src/main.jsx`; `frontend/src/features/admin/components/AdminLayout.jsx`; `frontend/src/features/admin/components/RotaProtegida.jsx`; `frontend/src/context/AuthContext.jsx`; `frontend/src/context/AuthContextInstance.js`; `frontend/src/context/authConstants.js`; `frontend/src/hooks/useAuth.js` |
| Erros e helpers | `frontend/src/context/ErroModalContext.jsx`; `frontend/src/context/erroModalContextInstance.js`; `frontend/src/hooks/useErroModal.js`; `frontend/src/components/ErroModal/ErroModal.jsx`; `frontend/src/utils/erros.js`; `frontend/src/utils/retryAfter.js` |
| Imagem/senha/estado | `frontend/src/features/admin/components/ImagemAdmin.jsx`; `frontend/src/features/admin/components/ForcaSenha.jsx`; `frontend/src/features/admin/components/forca-senha.css`; `frontend/src/utils/forcaSenha.js`; `frontend/src/components/ImagemPatrimonio.jsx`; `frontend/src/utils/urlImagem.js`; `frontend/src/components/EstadoConteudo.jsx` |
| Dependências do público | `frontend/src/hooks/usePatrimoniosContext.js`; `frontend/src/context/patrimoniosContextInstance.js`; `frontend/src/context/PatrimoniosContext.jsx` |
| Região e fronteira patrimonial | `frontend/src/features/admin/components/OrganizacaoEditorial.jsx`; `frontend/src/features/admin/components/OrganizacaoEditorial.css`; `frontend/src/pages/Patrimonios/Patrimonios.jsx`; `frontend/src/pages/Patrimonios/Patrimonios.css`; `frontend/src/components/MetadataEditorial/MetadataEditorial.jsx`; `frontend/src/components/MetadataEditorial/MetadataEditorial.css`; `frontend/src/features/mapa/PlaquetaCard.jsx`; `frontend/src/features/mapa/PlaquetaCard.css` |
| Exemplos editoriais e imagens | `frontend/src/features/mocks/conteudoMock.js`; `frontend/src/features/mocks/novidadesMock.js`; `frontend/src/assets/exposicoes/roberto_farias.jpg`; `frontend/src/assets/exposicoes/coletiva_bairros.jpg`; `frontend/src/assets/novidades/285_festa_bonsucesso.jpg`; `frontend/src/assets/novidades/lago_dos_patos.jpg`; `frontend/src/assets/novidades/visita_casarao_nossa_historia.jpeg`; `frontend/src/assets/novidades/projeto_bonsucesso_cultura_e_tradicao.jpeg` |
| Ambiente de prévia | `frontend/package.json`; `frontend/package-lock.json`; `frontend/index.html`; `frontend/vite.config.js`; `frontend/vitest.config.js`; `frontend/test/setup.js`; `AGENTS.md`; este relatório |

Não é necessário executar o editor de Patrimônios na prévia dos novos recursos. Ele importa mapas, CEP, referências e ligações; fornecê-lo como referência de código/estilo evita transformar essas integrações em dependências da construção visual. Se a seleção posterior quiser executar a aplicação inteira, deverá preservar a árvore de imports da aplicação, em vez de tentar reduzir o projeto alterando imports/configurações originais.

### 10.4 Referências backend/banco, somente leitura

Fornecer estes arquivos para contratos e invariantes, sem colocá-los na lista de edição do Claude:

```text
backend/prisma/schema.prisma
backend/src/app.js
backend/src/routes/index.js
backend/src/routes/regiaoRoute.js
backend/src/routes/adminExposicaoRoute.js
backend/src/routes/adminNovidadeRoute.js
backend/src/routes/adminRoute.js
backend/src/routes/exposicaoRoute.js
backend/src/routes/novidadeRoute.js
backend/src/controllers/regiaoController.js
backend/src/controllers/adminExposicaoController.js
backend/src/controllers/adminNovidadeController.js
backend/src/controllers/adminController.js
backend/src/controllers/exposicaoController.js
backend/src/controllers/novidadeController.js
backend/src/controllers/midiaPublicaController.js
backend/src/schemas/regiaoSchema.js
backend/src/schemas/conteudoSchema.js
backend/src/schemas/exposicaoSchema.js
backend/src/schemas/novidadeSchema.js
backend/src/schemas/adminSchema.js
backend/src/services/index.js
backend/src/services/regiaoService.js
backend/src/services/conteudoService.js
backend/src/services/exposicaoService.js
backend/src/services/novidadeService.js
backend/src/services/adminService.js
backend/src/middlewares/authenticate.js
backend/src/middlewares/authorize.js
backend/src/middlewares/validate.js
backend/src/middlewares/uploadImage.js
backend/src/middlewares/multipart.js
backend/src/middlewares/descartarUploadEmFalha.js
backend/src/middlewares/errorHandler.js
backend/src/utils/novidadeData.js
backend/src/utils/auditoria.js
backend/src/utils/arquivoUpload.js
backend/src/utils/quarentenaUpload.js
```

Para entender o modo de demonstração, apenas se a seleção posterior optar por fornecê-lo: `backend/src/config/runtime.js`, `backend/src/mock/content.js`, `backend/src/mock/store.js` e `backend/src/mock/helpers.js`, também somente leitura. A prévia recomendada abaixo não precisa iniciar backend nem carregar esse store.

Não incluir `.env`, credenciais, dumps, uploads privados, backups, cookies, sessionStorage, `.cache/met_local/resultado_met_local_1.json` ou dados de usuários reais. Migrations, recuperação, snapshots e hashes operacionais não são dependências de uma prévia visual e permanecem intactos.

### 10.5 Dependências e dados sintéticos da prévia

O projeto já fornece React/ReactDOM 19, React Router 7, Heroicons 2 e Axios 1; Vite/plugin React estão nas dependências de desenvolvimento, e Vitest/Testing Library/jsdom já existem para homologação futura. Usar as versões do lockfile, sem atualizar manifesto/lock. Não é necessária dependência adicional, banco, Google Maps, chave de CEP ou serviço externo para esses formulários.

Prévia isolada recomendada: um harness React com Router de memória, `AuthContext.Provider` com usuários fictícios e `ErroModalProvider` real; contexto patrimonial sintético apenas para as estatísticas de Conheça Mais. Usar um adaptador Axios local ou adaptadores de serviço em memória que respeitem os mesmos contratos; todo request não previsto deve falhar localmente. Nunca deixar a prévia cair no `baseURL` real ao faltar um mock. O fallback DEV de `conteudoApi` não é suficiente, pois não simula gravações nem os papéis.

O harness e fixtures, se criados futuramente, devem ficar em `.ai-scratch/ui_admin_previa/` e em `frontend/test/fixtures/ui_admin_editores.js` para dados de teste reaproveitáveis. Não acrescentar uma rota de demonstração ao portal nem mudar autenticação de produção. Arquivos novos de fixture seguem snake_case; componentes React seguem PascalCase.

Conjunto sintético mínimo:

- ADMIN, EDITOR e visitante; restauração pendente, expiração/403; usuário próprio, outro ADMIN, EDITOR ativo/inativo; e-mail fictício `example.test`.
- Região ativa/inativa, descrição nula, slug estável, lista vazia e segunda página. Conflito 409 e catálogo bloqueado após falha.
- Exposição rascunho/publicada/arquivada, imagem existente, nova imagem local válida, arquivo inválido/grande, CTA vazio e texto longo.
- Notícia com resumo, imagem, bloco, CTA e fontes; notícia sem opcionais; evento com resumo vazio e `quando/local`; mudança de tipo; cinquenta fontes/URLs extensas.
- UUIDs sintéticos válidos e slugs distintos; DTO público sem atores; DTO administrativo completo; arrays aninhados sem compartilhamento mutável entre respostas.
- Latência de detalhe/save, erro de validação, falha de lista inicial, PATCH bem-sucedido seguido de falha da recarga; item arquivado/excluído fora da tela; evento saindo dos quatro da agenda.
- Previews de arquivos com Blob/object URL locais. Não simular upload persistido ao selecionar arquivo: somente no submit, como a API atual.

Simular as respostas, e não enfraquecer as validações para facilitar screenshots. Se o harness importar o cliente real, restaurar seu adapter ao desmontar; não colocar mocks em `services/api.js` ou nos serviços de produção. Datas da agenda precisam ser controladas no ensaio para que a prévia não dependa do dia de execução.

## 11. Testes existentes e critérios de homologação posterior

### 11.1 Matriz de evidências existentes

Arquivos abaixo foram localizados e inspecionados por leitura de código/casos. Não houve execução nesta etapa.

| Recurso/tema | Testes frontend existentes | Testes backend existentes | O que preservar |
| --- | --- | --- | --- |
| Regiões | `frontend/test/OrganizacaoEditorial.test.jsx`; `frontend/test/OrganizacaoEditorialRegiao.test.jsx`; casos regionais de `frontend/test/AdminPatrimonios.test.jsx` | `backend/test/d2b.test.js`; `backend/test/d2b.integration.test.js`; `backend/test/auditoria.integration.test.js` | Slug imutável, descrição null, ativo/inativo, catálogo vazio, EDITOR sem gestão, mensagens seguras, uma escrita em erro, vínculo preservado, criação regional independente do patrimônio |
| Exposições | `frontend/test/AdminConteudoFoco.test.jsx` (parametrizado para exposições); `frontend/test/ExposicoesImagens.test.jsx`; `frontend/test/ImagemAdmin.test.jsx` | `backend/test/conteudo.test.js`; `backend/test/auditoriaOperacoes.test.js`; `backend/test/securityUploads.test.js` | GET antes de edição, foco, preview autenticado, imagem obrigatória no POST, preservação/substituição, limpeza segura, status/permissões e auditoria |
| Notícias | `frontend/test/AdminConteudoFoco.test.jsx` (novidades); `frontend/test/ConhecaMais.test.jsx`; `frontend/test/IndiceNoticias.test.jsx` | `backend/test/conteudo.test.js`; `backend/test/auditoriaOperacoes.test.js` | DTO de bloco/CTA/fontes, resumo obrigatório, imagem opcional, API vazia sem mock, hash e conteúdo real retornado |
| Eventos | `frontend/test/ConhecaMais.test.jsx`; `frontend/test/IndiceNoticias.test.jsx`; fluxo compartilhado de `AdminConteudoFoco.test.jsx` | `backend/test/conteudo.test.js` (inclusive EVENTO → NOTICIA) | Quatro próximos/fallback recente, ordem e data local, grupos mensais, tipo compartilhado, resumo condicional. A parametrização administrativa atual não cria uma bateria específica de todos os campos EVENTO |
| Usuários | `frontend/test/AdminUsuariosFoco.test.jsx`; `frontend/test/NavegacaoAdmin.test.jsx`; `frontend/test/ForcaSenha.test.jsx` | `backend/test/adminManagement.test.js`; `backend/test/admin.test.js`; `backend/test/admin.integration.test.js`; `backend/test/adminStatusSessions.integration.test.js`; `backend/test/auditoria.integration.test.js` | Foco após detalhe, bloqueio EDITOR, validações, campos restritos, auto/último ADMIN, status separado/idempotente, revogação e sigilo |
| Modal patrimonial de referência | `frontend/test/EditarPatrimonioModal.test.jsx`; `frontend/test/AdminPatrimonios.test.jsx`; `frontend/test/PatrimonioDetalhe.test.jsx` | Contratos patrimoniais existentes, fora da alteração | Inert, prioridade do erro, foco, footer nativo, rolagem, busy/dirty, UUID sem remontagem e operações já persistidas |
| Auth/layout/métricas | `frontend/test/AuthFlows.test.jsx`; `frontend/test/RefreshFlows.test.jsx`; `frontend/test/AdminLayout.test.jsx`; `frontend/test/RoteamentoPublico.test.jsx`; `frontend/test/participacaoMetricas.test.jsx`; `frontend/test/useVisualizacaoPatrimonio.test.jsx` | Autenticação e métricas fora do escopo | Renovação central, Outlet estável, acesso público/painel, coleta já homologada sem mudanças |

`AdminConteudoFoco` tem casos que digitam nos filtros ou clicam Novo enquanto o formulário incorporado está aberto. `AdminUsuariosFoco` também muda filtros com formulário aberto e verifica Escape sem diálogo de edição. Esses gestos **precisam de adaptação intencional**: com fundo inerte, passam a ser bloqueados. Preservar a finalidade dos testes (rascunho/foco seguro, acionador removido, prioridade do alerta), simulando remoção/reconciliação assíncrona ou fechando o modal antes de filtrar. Não manter o fundo interativo só para fazer esses testes antigos passarem.

### 11.2 Arquivos de testes que poderão acompanhar a construção

Alterações futuras delimitadas: `frontend/test/AdminConteudoFoco.test.jsx`, `frontend/test/AdminUsuariosFoco.test.jsx`, `frontend/test/OrganizacaoEditorial.test.jsx`, `frontend/test/ConhecaMais.test.jsx`, `frontend/test/IndiceNoticias.test.jsx`. Preservar cenários/contratos e adaptar somente o necessário à modalidade e aos controles contextuais.

Novos testes recomendados, todos em `frontend/test/`: `EditorModal.test.jsx`, `EditarConteudoModal.test.jsx`, `EditarRegiaoModal.test.jsx`, `EditarUsuarioModal.test.jsx`, `EdicaoConteudoPublico.test.jsx`, `useConteudoPublico.test.jsx`. Os demais testes listados são referências e verificações de regressão, não arquivos a reescrever. Não alterar testes/backend para acomodar payload inválido ou permissão ampliada.

### 11.3 Critérios objetivos para aceitar a entrega do Claude

1. **Escopo:** diff restrito aos alvos frontend, novos componentes e testes necessários; sem backend, banco, contrato, dependência, autenticação, rota nova, refatoração patrimonial ou mudanças em Footer/Contato/Feedback/métricas.
2. **Regiões:** criar, editar, inativar/reativar em modal; slug read-only na edição; descrição vazia envia null; catálogo vazio válido; consulta/página mantidas; 401/403/404/409 conservam bloqueio/revisão; nenhum botão público regional.
3. **Exposições:** POST requer imagem e mantém multipart correto; PATCH sem arquivo conserva imagem; preview protegido funciona; campos/URLs/limites preservados; status/exclusão separados; EDITOR só grava rascunhos.
4. **Notícias/Eventos:** mesmo editor e API; resumo condicional; data sem deslocamento; bloco/CTA/fontes serializados corretamente; 50 fontes no máximo; remover imagem envia null e é incompatível com substituição simultânea; trocar tipo respeita validação e derivados públicos.
5. **Usuários:** criação com senha Unicode/bytes correta; edição sem password/ativo; atualizar própria conta mantém contexto; status na lista, confirmação de desativação, auto/último ADMIN respeitados; nenhuma UI pública e nenhum DELETE.
6. **Modal:** teclado completo, nome acessível, foco inicial e retorno lógico; fundo inerte; Escape/X/backdrop/Cancelar consistentes; erro global prioritário sem fechar editor; busy bloqueia fechamento; dirty pede descarte; sem listeners, inert, overflow ou object URLs abandonados.
7. **Gravação:** um envio por ação enquanto pendente; nenhum retry automático de POST/PATCH por timeout/rede ou falha de recarga; sucesso da escrita seguido de GET falho resulta em aviso de sincronização, sem duplicar registro/auditoria.
8. **Contextual:** somente ADMIN autenticado e sessão restaurada; IDs UUID do objeto; mocks locais sem controles reais; detalhe administrativo carregado ao abrir; mesmo editor do painel; sem tokens em URL ou nova autenticação.
9. **Pós-save público:** reler endpoint público; preservar URL/ordenação/rolagem; atualizar cards, agenda, grid, grupos, índice e fontes; item não publicado sai do conjunto público; retorno de foco sobrevive à remoção/reordenação e hash obsoleto tem tratamento previsível.
10. **Visual:** seguir BRANDING/Poppins/tokens e modal de patrimônio; conferir desktop, 320–390 px, tablet, zoom 200%, janela baixa/teclado virtual; ações alcançáveis e campos/fontes/URLs longas sem overflow horizontal; movimento reduzido.
11. **Navegação:** abrir/fechar não remonta página, não reinicia filtros/paginação, não gera entrada desnecessária no histórico; links de agenda/CTA continuam separados dos botões; índice móvel e editor não disputam foco.
12. **Validação autorizada posterior:** executar os testes direcionados aos componentes/hooks alterados e as regressões relevantes quando solicitado; registrar resultado efetivamente obtido. O checkpoint 1039/1039 permanece histórico até nova execução autorizada, sem pressupor total fixo após novos testes. Nenhum desses comandos foi executado nesta investigação.

## 12. Riscos e limites para a construção

| Risco | Evidência atual | Encaminhamento frontend dentro do escopo |
| --- | --- | --- |
| Acoplar recursos a Patrimônios | Modal instancia editor patrimonial e conhece operações separadas | Estrutura genérica nova; referência patrimonial intacta |
| Perder estado ao extrair | Form/lista/foco estão juntos em três implementações | Separar sessão de formulário do estado persistente da página, sem remontar o pai |
| Duplicar cadastro | Disabled não equivale a idempotência; slug editorial permite colisão com sufixo | Guard síncrono no editor; preservar sucesso confirmado; não repetir escrita incerta |
| Sobrescrever edição concorrente | Locks sem versão de formulário; PATCH envia múltiplos campos | Carregar detalhe fresco onde existe, preservar falhas e não prometer resolução otimista. Regiões continuam baseadas na lista; não inventar endpoint/versionamento |
| Expor rascunho no portal | DTO admin inclui qualquer status | Usar resposta pública para reconciliação; detalhe admin restrito ao modal |
| Quebrar índice/rolagem | Detalhes observa `[hash, ids]`; hook público limpa lista | Recarga silenciosa e diferenciação de navegação versus pós-save |
| Perder foco após salvar | Linha pode sumir por busca/status/data/tipo; Usuários não tem fallback completo | Resolver elemento atual por ID e depois seção/busca/Novo; esperar commit do DOM |
| Disputa entre diálogos | Erro global e índice móvel têm mecanismos distintos | Dar prioridade ao alertdialog e não manter índice móvel aberto ao editar |
| Imagem inacessível ou token vazado | Mídia não publicada requer autenticação; URLs externas existem | Reutilizar ImagemAdmin e validação de origem; preservar multipart/Blob/cleanup |
| Tratar mock como conteúdo real | Fallback frontend tem flag; mock backend tem UUID válido sem a mesma flag | Ambiente de prévia isolado, adapters fechados e identificação explícita da demonstração |
| Alterar senha/perfil indevidamente | Contratos de criação, edição e status diferentes | Manter DTOs separados e regras de própria/última conta; não mudar auth |
| Regressão visual global | Estilos de conteúdo e admin são compartilhados com telas recentes | CSS novo escopado; folhas globais e arquivos recentes somente referência |
| Testes antigos exigirem fundo interativo | Casos de foco foram escritos para formulário incorporado | Adaptar gestos à modalidade mantendo a intenção de proteção/foco |

Não foi avaliada aparência em navegador nesta etapa, nem confirmada a existência de arquivos de upload ou dados em produção. As regras de banco e auditoria são conclusões da implementação e dos testes lidos, sem execução. Não há necessidade de investigação adicional como pré-condição para a tarefa visual: os limites e casos acima já delimitam uma entrega frontend única, com prévias sintéticas e homologação posterior controlada.

Verificação documental final: caminhos de referência e links relativos conferidos; arquivos propostos como novos identificados separadamente. O SHA-256 da alteração local de Feedback permaneceu igual antes/depois da criação do relatório. O status final conserva essa alteração preexistente e acrescenta apenas `reports/diagnostico_ui_admin_3a.md`.
