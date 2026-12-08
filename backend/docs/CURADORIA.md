# Importação, cargas e curadoria editorial

Procedimento vigente para instalação de dados, seeds, importadores, sincronização e curadoria editorial.

> **Regra geral:** os seeds e importadores descritos abaixo simulam por padrão (*dry-run*) e só gravam com `--apply`, confirmação do banco, responsável e **hash do estado revisado**. Nada neste guia autoriza execução em banco real: confira o destino, faça backup e revise o relatório antes. Não use `migrate reset`, `db push` nem recriação de volumes para resolver conflitos de dados.

Guias relacionados: [Autenticação](AUTENTICACAO.md) (primeiro administrador), [Banco de dados](BANCO-DADOS.md) (trilhas), [Patrimônios](PATRIMONIOS.md), [Mídias](MIDIAS.md). Os guias técnicos dos artefatos editoriais permanecem em [`prisma/EDITORIAL-CURADO.md`](../prisma/EDITORIAL-CURADO.md) e [`prisma/SYNC_PATRIMONIOS.md`](../prisma/SYNC_PATRIMONIOS.md) .

## Fontes de dados

- **Canônica:** `backend/prisma/patrimonioSeedData.js` — 34 identidades, descrições completas, localização, detalhes e imagens locais.
- **Pesquisa da equipe:** `prisma/data/patrimonios.js` (snapshot de 34 entradas). Não autoriza substituir conteúdo canônico nem administrativo.
- **Identidades auditadas:** `prisma/data/identidadesPesquisa.js` reproduz as correspondências das auditorias editoriais. A entrada 13 é alias de *Casa José Maurício* (9); por isso `seed:pesquisa` prepara **33 identidades**, sem criar segunda ficha por semelhança de nomes. A *Primitiva Igreja do Rosário* permanece entre os 34 canônicos. Nome normalizado isolado **nunca** comprova identidade.
- **Fatos e ligações editoriais:** decisões aprovadas em `prisma/data/patrimonioEditorialCurado.js` (ver [Curadoria editorial](#curadoria-editorial)). Os 83 fatos brutos da pesquisa foram rejeitados, duplicados ou ficaram sem suporte; **não** são reintroduzidos.
- Os assets originais em `public/patrimonios` permanecem intactos e são servidos por `/arquivos/patrimonios/...`. `seed:pesquisa` exige `PATRIMONIOS_PUBLIC_BASE_URL` (URL pública HTTP(S) do backend, sem credenciais, *query* ou fragmento) e grava a URL completa da imagem.
- Fontes e artefatos com hashes revisados têm LF fixado em `.gitattributes`.

## Cargas iniciais

```sh
# Dentro de backend, com DATABASE_URL deliberadamente selecionada
npm run seed:inicial  -- --dry-run --created-by-email=RESPONSAVEL
npm run seed:pesquisa -- --dry-run --created-by-email=RESPONSAVEL
```

`npm run prisma:seed` aponta ao seed inicial seguro e também simula por padrão. Revise `itens`, `conflitos`, `pendencias` e `estado_hash`; então, no ambiente autorizado:

```sh
npm run seed:inicial  -- --apply --confirm-db=NOME_DO_BANCO --created-by-email=RESPONSAVEL --expected-state-hash=HASH_REVISADO
npm run seed:pesquisa -- --apply --confirm-db=NOME_DO_BANCO --created-by-email=RESPONSAVEL --expected-state-hash=HASH_REVISADO
```

Garantias e regras:

- `seed:inicial` usa os 34 canônicos; `seed:pesquisa`, as 33 identidades comprovadas. As duas **criam somente ausentes, sempre como `RASCUNHO`** (não há *flag* para publicar) e preservam integralmente os existentes (UUID, slug, nome, textos, status, datas, autoria, localização, capa, detalhes e relações). A carga não chama `update` nem `delete` nesses registros, não republica arquivados nem remove conteúdo ausente da fonte. Reexecução não duplica nem avança `updatedAt`. **Não** execute um esperando que atualize o outro.
- O responsável (`--created-by-email`) deve existir e estar ativo como `ADMIN` ou `EDITOR`. O autor técnico é `seed.patrimonios@localhost.invalid` (`EDITOR` inativo, senha aleatória desconhecida); conta técnica ativa ou com papel divergente é conflito, nunca corrigida automaticamente.
- A conexão real precisa corresponder ao nome em `--confirm-db`. Categorias ausentes são criadas apenas quando necessárias; existentes não são atualizadas.
- O vínculo `INITIAL_LOAD_BINDING` na auditoria associa uma chave estável ao UUID e permite reconhecer alterações posteriores de nome/slug. Ausência de vínculo, colisão ou ambiguidade **bloqueia o lote**. Para correspondência manual comprovada, revise e passe `--reconcile=arquivo.json`:

```json
[{"sourceKey":"canonical/CHAVE_DA_FONTE","patrimonioId":"UUID_EXISTENTE","expectedHash":"HASH_DO_REGISTRO_NO_DRY_RUN"}]
```

  O hash deve corresponder exatamente; o plano inteiro deve ser revisto depois. Não contorne conflitos com senha, UUID ou nome presumidos.
- `PatrimonioDetalhe` recebe os detalhes canônicos (título, ícone, texto e ordem); a descrição obrigatória vem da fonte canônica, sem texto inventado. No modo pesquisa, número/ordem de exibição e a imagem da identidade auditada são preservados nos novos registros.
- O raio de proteção e a visitação **não** recebem valores oficiais pelas cargas: novos registros iniciam com raio nulo e `NAO_INFORMADO` ([Patrimônios](PATRIMONIOS.md)). Depois de cadastrar manualmente um raio, gere novo *dry-run* e novo hash antes de repetir o `--apply`.

## Atualizações intencionais e importadores

Carga inicial e atualização são operações diferentes. Os modos do importador simulam por padrão; o *dry-run* usa transação `READ ONLY` e não cria usuário, categoria, auditoria, diretório ou arquivo.

```sh
npm run import:patrimonios -- --dry-run --created-by-email=RESPONSAVEL
npm run import:patrimonios -- --backfill-location --dry-run --created-by-email=RESPONSAVEL
npm run import:patrimonios -- --backfill-details  --dry-run --created-by-email=RESPONSAVEL
npm run import:patrimonios -- --backfill-images   --dry-run --created-by-email=RESPONSAVEL
npm run import:patrimonios -- --sync-patrimonios  --dry-run --created-by-email=RESPONSAVEL
node scripts/import-novidades.js --dry-run --created-by-email=RESPONSAVEL
```

Toda escrita exige `--apply --confirm-db=NOME_DO_BANCO --created-by-email=RESPONSAVEL --expected-state-hash=HASH_REVISADO` além do modo escolhido. **Refaça o *dry-run* após qualquer edição de fonte ou imagem;** hash antigo impede a aplicação. Não há *retry* oculto.

- A importação normal preserva registros reconhecidos e exige categorias existentes; para *bootstrap* com criação segura de categorias, use o seed inicial. Publicação só por `ADMIN` e com `--status=PUBLICADO` explícito; o padrão é `RASCUNHO`. Backfills e *sync* não publicam. Registros existentes por *slug* são ignorados; nome normalizado coincidente com slug diferente é conflito; dados inválidos ou conflitos bloqueiam o lote antes de escrever.
- O *dry-run* informa host, porta, banco, status, fonte, existentes, criar, ignorar, conflitos, erros e *warnings*. `--json` escreve apenas JSON em stdout (diagnósticos fatais em stderr). Saída com conflitos ou erros retorna código 1. Não existem `--fill-missing`, `--overwrite` ou `--create-categorias`.
- Imagens: nomes, extensões e existência são verificados antes; a cópia é exclusiva; destino com conteúdo diferente é erro; imagem idêntica já existente é reutilizada com aviso. Em falha de transação, apenas a imagem criada pela tentativa é compensada (confere *inode*, *hash* e referências); falha na compensação mantém o erro original e reporta possível órfão. Banco e sistema de arquivos não são atômicos.
- O `apply` **não é atomicamente global** no importador original (cada item e suas relações usam transação); os modos de lote mutável recentes usam uma transação única, proteção de concorrência e erro de banco reverte o lote.

### Sincronização canônica (`--sync-patrimonios`)

Modo exclusivo (não combina com backfills nem com `--status`). Usa transação `READ ONLY`/`RepeatableRead` e confere `current_database()` no *dry-run*; o *apply* usa `Serializable`, *advisory lock* compartilhado com os importadores e bloqueio das linhas. Procura candidatos por *slug* da fonte e aliases estáveis; ausência ou ambiguidade bloqueia o lote e nunca cria terceiro patrimônio. Preserva IDs, slugs, status, `publicadoEm`, `createdBy` e `updatedBy`; `updatedAt` pode avançar. A consolidação dos dois legados aprovados exige `--consolidate-legacy` **no *dry-run* e no *apply*** (novo hash); sem ele, um legado pendente é conflito e nunca é arquivado como efeito colateral. Pré-condições operacionais (não automatizadas): backup externo (`pg_dump -Fc`) e revisão humana do *diff*. Detalhes: [`prisma/SYNC_PATRIMONIOS.md`](../prisma/SYNC_PATRIMONIOS.md). A aplicação no banco real não está comprovada nas evidências disponíveis.

### Publicação operacional temporária de 14 patrimônios

`backend/scripts/publish-patrimonios-14.js` (citado pelo próprio script como documentação). Executar em `backend`, com `ADMIN` ativo como responsável:

```sh
node scripts/publish-patrimonios-14.js --created-by-email=admin@exemplo.com --dry-run
```

Sem *flag* de modo, simula. A CLI aceita exclusivamente o banco `patrimonio_guarulhos` e uma *allowlist* fixa (não há *flag* para incluir outros *slugs*); o *dry-run* usa conexão somente leitura e a mesma validação de publicação da API. Somente após revisão do relatório, a publicação manual seria `--apply --confirm-db=patrimonio_guarulhos`; **sua aplicação não está comprovada nas evidências disponíveis** e uma repetição após sucesso aborta. A operação inteira usa uma transação `Serializable` e, antes do *commit*, exige 33 `PUBLICADO`, 1 `RASCUNHO` (`antigo-poco-municipal`) e 2 `ARQUIVADO`, com data e responsável nos 14 publicados. O Poço Municipal mantém restrição documental e permanece `RASCUNHO`. Mantém a regra da API (`publicadoEm`, `arquivadoEm` nulo, `updatedBy`).

## Curadoria editorial

Fonte de execução: exclusivamente `prisma/data/patrimonioEditorialCurado.js`; o catálogo da equipe é insumo de auditoria, não de escrita. Revisão reproduzível, **sem banco**, em `backend`:

```sh
node scripts/gerar-curadoria-editorial.js --check
node --test test/d1c.test.js
```

`gerar-curadoria-editorial.js --write` regenera apenas os quatro artefatos documentais a partir de `data/decisoesEditorialD1C.js`; alterar uma decisão exige revisar justificativa, evidência canônica, texto final e testes. **Os artefatos `backend/reports/D1B-auditoria-preliminar-D1C.md`, `D1C-auditoria-editorial.md/.json` e `D1C-excluidos-editoriais.json` têm dependências de scripts e testes: não os edite, mova ou renomeie.**

Importador (preparado, **não executado no banco real**):

```sh
node prisma/import-editorial-curado.js --dry-run --confirm-database=patrimonio_guarulhos
```

Sem argumentos também é *dry-run* (transação `RepeatableRead` `READ ONLY`). O relatório traz banco, `source_total`, `creates`, `updates`, `unchanged`, `conflicts`, `errors`, `applied`, `estado_hash` e diff por campo. O `--apply` exige em conjunto `--expected-state-hash=<SHA-256>`, `--confirm-database=<nome>` e `--author-id=<UUID>`; o autor deve estar ativo (`ADMIN`, ou `EDITOR` limitado a origens em `RASCUNHO`). Este guia **não autoriza** sua execução.

Identidade e preservação: *slugs* canônicos identificam os patrimônios; chaves editoriais semânticas, os itens; criação registra `D1C_EDITORIAL_IMPORT` (namespace `D1C-v1`) em `audit_log`; atualização exige vínculo de auditoria inequívoco e igualdade do registro atual com o último *snapshot* importado (edição ou exclusão administrativa posterior bloqueia sobrescrita); colisão de ordem, rótulo ou par origem/destino impede o lote; itens administrativos extras permanecem intactos (não há `delete`/`deleteMany`); o apply usa `Serializable`, *locks* em ordem de UUID e recalcula o plano e o hash antes de mutar. As ligações aprovadas vêm de 27 originais: 14 no manifesto final; cinco fatos pendentes de fonte e seis divergentes seguem fora ([Planejamento](../../docs/PLANEJAMENTO.md#curadoria-e-operação)). O `test/d1c.integration.test.js` exige a guarda de banco exclusivo e fixtures sintéticas. Guia técnico: [`prisma/EDITORIAL-CURADO.md`](../prisma/EDITORIAL-CURADO.md).

## Recuperação editorial e organização editorial

- `backend/scripts/recuperacao-editorial.js` e `validar-recuperacao-editorial.js`: o relatório histórico registra parecer **apto tecnicamente, aplicação não autorizada nem executada**. Antes de qualquer INSERT/UPDATE o script salva o JSON original e um `pg_dump -Fc` completo com *snapshot* exportado, SHA-256 e `pg_restore --list`; falha em qualquer etapa bloqueia as gravações; confere endpoint, endereço, porta e cluster do destino e o *advisory lock* `(73033, 1)`.
- `backend/scripts/aplicar-organizacao-editorial.js` lê `backend/reports/organizacao-editorial-dry-run.json` (artefato preservado). Não renomeie nem mova esse arquivo.

## Validação

```sh
npm run lint && npm test
npm run test:auth-seeds:postgres     # cluster temporário exclusivo, ambas as trilhas
node scripts/validate-r1.js          # replay das duas trilhas
```

`test:auth-seeds:postgres` usa `PG_BIN` (padrão do Windows: PostgreSQL 18), cria cluster temporário com senha efêmera e porta *loopback*, aplica as trilhas, gera bancos separados por teste e os remove; **não** lê a `DATABASE_URL` da aplicação. Arquivos `.reference` (ver `backend/test/deferred/README.md`) não são considerados executados.
