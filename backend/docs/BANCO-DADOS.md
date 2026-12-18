# Banco de dados

PostgreSQL gerenciado por Prisma 7 (`@prisma/adapter-pg`). O modelo físico está em `backend/prisma/schema.prisma` e nas migrations versionadas. **O `schema.prisma` e as migrations são a fonte de verdade**; este guia as resume.

> Regras inegociáveis: não editar migrations já aplicadas; não usar `migrate reset`, `db push`, `migrate resolve` com alteração de *checksum* ou exclusão de registros de `_prisma_migrations` para "igualar" históricos; não misturar as duas trilhas; nunca usar credenciais de produção para criar ou validar migrations.

PostgreSQL 18.6 é a versão do desenvolvimento local registrada nas evidências. Compose e CI usam PostgreSQL 17. A compatibilidade e os privilégios precisam ser verificados no destino; uma validação local não substitui a do ambiente de implantação.

## Modelos

| Grupo | Modelos (Prisma → tabela física quando relevante) |
| --- | --- |
| Acervo | `Patrimonio`, `Categoria`, `PatrimonioCategoria` (categorias adicionais), `RegiaoPatrimonio` (`regioes_patrimonio`), `Localizacao` (`local`), `PatrimonioImagem`, `PatrimonioDocumento`, `PatrimonioDetalhe`, `PatrimonioFato`, `PatrimonioLigacao`, `Rota`, `RotaPatrimonio` |
| Conteúdo editorial | `Exposicao`, `Novidade`, `SiteHero` |
| Usuários e sessões | `User` (`users`), `AuthSession`, `RefreshToken`, `LoginAccountLimit`, `LoginAccess` |
| Auditoria e administração | `AuditLog` (`audit_log`), `QuotaAdministrativa`, `ReciboAdministrativo` |
| Feedback | `Feedback`, `ReciboFeedback` |
| Métricas | `VisualizacaoUnicaDia`, `VisualizacaoTotalDia`, `OperacaoMetricas`, `DiaMetricasConferido`, `SondaMetricas` |

Enums: `Role`, `StatusPublicacao` (`RASCUNHO`, `PUBLICADO`, `ARQUIVADO`), `SituacaoPatrimonio` (`PRESERVADO`, `EM_RESTAURACAO`, `NECESSITA_RESTAURACAO`, `EM_RUINAS`, `DEMOLIDO`, `NAO_INFORMADO`), `StatusVisitacao` (`ABERTO`, `ACESSO_PARCIAL`, `TEMPORARIAMENTE_FECHADO`, `SEM_VISITACAO_PUBLICA`, `NAO_INFORMADO`), `TipoNovidade`, `TipoFeedback`, `EstadoSondaMetricas`.

Os nomes de modelos e propriedades usados pelo JavaScript não são renomeados; `@map`/`@@map` separam o contrato do Prisma Client da nomenclatura física em `snake_case`. Nomes físicos não são contrato HTTP.

### Pontos de modelagem

- **Região** é uma **entidade de referência** (`RegiaoPatrimonio`) ligada ao patrimônio por `Patrimonio.regiaoId` (FK `RESTRICT`), com `slug` único e indicador `ativo`. `Patrimonio` possui `numeroExibicao` (único) e `ordemExibicao` (opcionais). O antigo enum territorial em `local.regiao` pertence à **trilha da equipe** e não ao schema atual (ver [Patrimônios](PATRIMONIOS.md#regiões)).
- `Localizacao` (1:1, `UNIQUE (patrimonio_id)`) guarda endereço, número, complemento, bairro, cidade (padrão `Guarulhos`), UF (padrão `SP`), CEP e coordenadas `DECIMAL(10,7)`.
- `Patrimonio` inclui `raioProtecaoEntornoMetros DECIMAL(12,3)`, `statusVisitacao`, `motivoRestricao`, `previsaoReabertura` (`DATE`), `situacao`, `status`, autoria (`createdBy`, `updatedBy`) e datas de publicação/arquivamento.
- Identificadores são UUID com `gen_random_uuid()`; instantes técnicos usam `TIMESTAMPTZ(3)`; `old_values`/`new_values` de `audit_log` são `JSONB`.
- Padrões: papel `EDITOR`, usuário ativo, `RASCUNHO`, `NAO_INFORMADO`.

### Integridade e regras de exclusão

- Únicos: e-mail, slugs (categoria, patrimônio, rota, região), `categoria.nome`, `local.patrimonio_id`, `(rota_id, patrimonio_id)`, `(rota_id, ordem)`, número de exibição, `(patrimonio_id, ordem)` em seções/fatos, origem/destino das ligações e **no máximo uma capa por patrimônio** (índice único parcial).
- *Checks* em SQL: ordens não negativas, latitude em [-90, 90], longitude em [-180, 180], número de exibição positivo, ligações com origem diferente do destino.
- `ON DELETE`: categoria → patrimônio `RESTRICT`; usuário → autoria do patrimônio `RESTRICT` (prefira desativar); patrimônio → localização, imagens, documentos, detalhes, fatos e ligações `CASCADE`; rota/patrimônio → `rota_patrimonio` `CASCADE`; usuário → `audit_log` `SET NULL` (histórico preservado). Prefira `ARQUIVADO` à exclusão física.
- As FKs de `AuthSession.user` e `RefreshToken.session` declaram `onUpdate: NoAction`, coerente com o banco criado pelas migrations (histórico em [HISTORICO-SEGURANCA](../../reports/HISTORICO-SEGURANCA.md)).
- `@updatedAt` é aplicado pelo Prisma; escritas fora do Prisma são responsáveis por atualizar o valor.

## Duas trilhas de migrations

As duas trilhas **não se misturam**. A escolha depende do histórico **realmente aplicado** no banco de destino (consulte `_prisma_migrations`); o nome do banco não identifica a trilha.

| | Trilha padrão | Trilha da equipe |
| --- | --- | --- |
| Pasta | `prisma/migrations` | `prisma/lineages/equipe/migrations` |
| Configuração | `prisma.config.js` (`DATABASE_URL`); migração com `prisma.migrate.config.js` (`MIGRATION_DATABASE_URL`) | `prisma.equipe.config.js` (`EQUIPE_DATABASE_URL`; recusa o banco `patrimonio_guarulhos`) |
| Uso | Compose e ambientes cujo histórico coincide com ela | Somente ambientes que já aplicaram a linhagem da equipe |
| Banco local exclusivo autorizado | — | `prisma.local-equipe.config.js` (exige `LOCAL_EQUIPE_DATABASE_URL` *loopback* e `LOCAL_EQUIPE_CONFIRM_DB` com o nome exato) |

**Trilha padrão (17 migrations):**
`20260929230000_initial_schema` · `20260930120000_add_demolido_situacao` · `20261005004508_categorias_adicionais` · `20261006014922_adicionar_detalhes_e_heroes` · `20261006180000_exposicoes_novidades` · `20261014010000_add_fatos_ligacoes` · `20261016120000_add_regioes_numero_ordem` · `20261020190000_add_user_token_version` · `20261021130000_add_auth_sessions` · `20261026120000_add_visualizacoes_metricas` · `20261027120000_add_operacao_metricas` · `20261102120000_add_feedback` · `20261110120000_login_account_limits` · `20261110130000_login_accesses` · `20261116120000_add_status_visitacao` · `20261118120000_add_raio_protecao_entorno` · `20261205120000_sec_1_quotas_recibos`.

**Trilha da equipe (13 migrations):**
`20260929230000_initial_schema` · `20260930120000_add_demolido_situacao` · `20261005004508_categorias_adicionais` · `20261005230000_add_pesquisa_patrimonios` · `20261006014922_adicionar_detalhes_e_heroes` · `20261006180000_exposicoes_novidades` · `20261013180000_add_regiao_patrimonio` · `20261014120000_reconcile_d1b_forward` · `20261020190000_add_user_token_version` · `20261021120000_add_current_region_relation` · `20261021130000_add_auth_sessions` · `20261116120000_add_status_visitacao` · `20261118120000_add_raio_protecao_entorno`.

> **Atenção:** no repositório, a trilha da equipe **não contém** as migrations de métricas, Feedback, limites de login, histórico de acessos e quotas administrativas, embora o `schema.prisma` atual declare esses modelos. Um ambiente nessa trilha precisa de decisão documentada da equipe antes de usar essas funcionalidades. **Não** resolva a diferença com `db push` nem com *reset*.

### Compatibilidade entre trilhas

- A equipe confirmou que `20261005230000_add_pesquisa_patrimonios` e `20261013180000_add_regiao_patrimonio` foram aplicadas em outro ambiente relevante; foi escolhida a opção de **preservar duas linhagens**. Migrations aplicadas ausentes da trilha escolhida são **impedimento**, não algo a ignorar.
- Na trilha da equipe, a correção de integridade é *forward-only* (`reconcile_d1b_forward`): adiciona restrições, não recria tabelas, não apaga dados e aborta se encontrar descrições nulas, textos vazios ou comprimentos fora dos limites (resolução depende de decisão documental).
- Colunas e tabelas adiadas da equipe (região por enum, seções, numeração) são extras históricos preservados fisicamente; **não** autorizam migrations destrutivas para removê-las.
- Revalidação: `node scripts/validate-r1.js` (cria bancos exclusivos `portal_r1_*_test`, valida *replay*/*upgrade* e executa testes; não toca o banco da aplicação). O documento [lineages/README.md](../prisma/lineages/README.md) preserva as decisões de compatibilidade e suas atualizações datadas.

## Aplicar migrations

Somente após backup e conferência de destino, trilha e *checksums*:

```sh
# Verificar
npm run prisma:validate && npm run prisma:generate && npm run prisma:status

# Trilha padrão no Compose: job "migrate" (portal_migrator, MIGRATION_DATABASE_URL)
docker compose run --rm migrate

# Trilha da equipe (ambiente verificado): conta de migração própria
npx prisma migrate deploy --config prisma.equipe.config.js
```

- A **API usa `portal_api`** (`DATABASE_URL`); a **migração usa `portal_migrator`** (`MIGRATION_DATABASE_URL`/`EQUIPE_DATABASE_URL`). Nunca troque as credenciais entre os dois processos.
- Criar uma migration em desenvolvimento: `npm run prisma:migrate:dev -- --name nome --create-only`, revisar o SQL e só então aplicar. Checks e índices parciais são adicionados manualmente ao SQL quando o Prisma não os expressa.
- Diferenças de CRLF/LF não justificam editar *checksum*; fontes e artefatos com hashes revisados têm LF fixado em `.gitattributes`.

### Banco local com histórico da equipe

Se o banco local tem `add_pesquisa_patrimonios` e `add_regiao_patrimonio`, **não aplique a trilha padrão**. Confira registros e *checksums* de `_prisma_migrations`, salve backup e use o *config* específico:

```sh
npx prisma migrate status --config prisma.local-equipe.config.js
npx prisma migrate deploy --config prisma.local-equipe.config.js
```

Esse procedimento não executa seeds. A autorização deve abranger todas as migrations pendentes da trilha selecionada.

## Papéis e privilégios

Papéis `portal_api` e `portal_migrator` (criados por `infra/postgres/10-roles.sh` em volume novo), `portal_metricas_operador` (`20-metricas-role.sh`, só em ambiente de teste) e `portal_feedback_operador` (`30-feedback-role.sh`). Detalhes e transição para instalações existentes: [Segurança](SEGURANCA.md#contas-de-banco-e-docker), [Métricas](METRICAS.md) e [Feedback](FEEDBACK.md). Scripts SQL de privilégios: `backend/scripts/sql/permissoes_auditoria.sql`, `permissoes_feedback.sql`, `permissoes_metricas.sql`, `permissoes_sec_1.sql`, `retencao_sec_1.sql`.

## Testes de integridade

`npm run test:db:integrity` (`scripts/test-db.js integrity`) executa o SQL de integridade dentro de uma transação terminada em `ROLLBACK`: tabelas, PKs, FKs, nomes físicos, unicidade, localização 1:1, regras de rota, capa única, limites geográficos, *cascades*, `RESTRICT` de autoria e `SET NULL` de `audit_log`. Pressupõe banco vazio e exclusivo de teste com migrations aplicadas. Prefira `npm run test:postgres`, que cria o ambiente isolado. Ver [Qualidade](../../docs/QUALIDADE.md).

## Backup

Dump em formato custom com variáveis `PG*` temporárias, cópia coordenada dos uploads (incluindo a quarentena), e `pg_restore` de teste em banco descartável: ver [Implantação](../../docs/IMPLANTACAO.md#backup-e-recuperação). Operações em banco real (sincronização, publicação, recuperação editorial) fazem backup `pg_dump -Fc` como pré-condição documentada em [Curadoria](CURADORIA.md).
