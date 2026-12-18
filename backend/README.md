# Backend — API do Portal do Patrimônio Cultural de Guarulhos

API REST em Node.js 24 e Express 5, com validação Zod, autenticação Bearer de sessões renováveis, autorização por perfil (`ADMIN`/`EDITOR`), auditoria transacional, entrega segura de mídia e contrato OpenAPI. Persistência em PostgreSQL por Prisma 7.

Este arquivo é um **índice**. Os procedimentos completos estão em [docs/README.md](docs/README.md) e nos guias por tema.

## Execução rápida

```bash
cd backend
npm ci
npm run prisma:validate && npm run prisma:generate
npm run prisma:status        # confirma destino e histórico de migrations
npm run dev                  # http://localhost:3333/api
```

- **Sem banco:** `MOCK_DATA=true npm start` — [Modo de demonstração](docs/DEMONSTRACAO.md) (contas e dados fictícios).
- **Banco real:** exige `DATABASE_URL` autorizada, backup e conferência da trilha de migrations — [Banco de dados](docs/BANCO-DADOS.md) e [Desenvolvimento](../docs/DESENVOLVIMENTO.md). Em instalação existente **não** rode `migrate reset`, `db push` ou seeds para "fazer funcionar".
- **Primeiro administrador:** `npm run admin:create` ([Desenvolvimento](../docs/DESENVOLVIMENTO.md#primeiro-administrador)).

## Documentação da API

Com a API em execução: **Swagger UI** em `http://localhost:3333/api/docs` e especificação OpenAPI 3.0.3 em `GET /api/docs.json`. Essas rotas não consultam o banco. Para testar rotas protegidas, faça `POST /api/auth/login` na própria interface, copie `data.token`, clique em **Authorize** e informe o JWT (o Swagger envia `Authorization: Bearer <token>` somente nas operações protegidas; `persistAuthorization` está desligado). *Try it out* em `POST`/`PATCH` executa ações reais no banco configurado.

`backend/src/docs/` contém a **implementação JavaScript do contrato OpenAPI** — não é documentação Markdown.

## Estrutura

```text
backend/
├── src/
│   ├── routes/ controllers/ services/ schemas/ middlewares/ config/ utils/ errors/
│   ├── docs/          # contrato OpenAPI (código)
│   ├── app.js         # montagem do Express
│   └── server.js      # inicialização
├── prisma/            # schema, migrations (duas trilhas), seeds, importadores, dados de carga
├── scripts/           # validadores, homologações isoladas, retenção, SQL de privilégios
├── test/              # testes (inclui test/deferred/ com referências não executadas)
├── reports/           # artefatos editoriais preservados (ver aviso abaixo)
└── docs/              # guias por tema
```

Visão de arquitetura: [docs/ARQUITETURA.md](../docs/ARQUITETURA.md).

## Comandos principais

| Comando | Finalidade |
| --- | --- |
| `npm run dev` / `npm start` | API com `nodemon` / API simples |
| `npm run lint` · `npm test` | Lint e suíte completa (`scripts/run-suite.js`) |
| `npm run test:mock` | Testes do modo de demonstração |
| `npm run prisma:validate` · `prisma:generate` · `prisma:status` | Validar *schema*, gerar cliente, conferir migrations |
| `npm run prisma:migrate:dev` · `prisma:migrate:deploy` | Criar/aplicar migrations (somente conforme [Banco de dados](docs/BANCO-DADOS.md)) |
| `npm run admin:create` | Primeiro administrador (variáveis `ADMIN_*`) |
| `npm run seed:inicial` · `seed:pesquisa` · `import:patrimonios` | Cargas com *dry-run* por padrão — [Curadoria](docs/CURADORIA.md) |
| `npm run test:db:*` · `test:integration` · `test:uploads:e2e` · `test:postgres` · `test:visitacao:postgres` · `test:auth-seeds:postgres` | Validações em banco exclusivo — [Qualidade](../docs/QUALIDADE.md) |
| `npm run dev:feedback` · `feedback:*` | Perfil local de Feedback — [Feedback](docs/FEEDBACK.md#desenvolvimento-local) |

## Guias por tema

| Tema | Guia |
| --- | --- |
| Autenticação, perfis e sessões | [AUTENTICACAO.md](docs/AUTENTICACAO.md) |
| Segurança e limites administrativos | [SEGURANCA.md](docs/SEGURANCA.md) |
| Auditoria e logs | [AUDITORIA.md](docs/AUDITORIA.md) |
| Banco de dados e migrations | [BANCO-DADOS.md](docs/BANCO-DADOS.md) |
| Importação, cargas e curadoria | [CURADORIA.md](docs/CURADORIA.md) |
| Patrimônios (consulta, administração, regiões, visitação, raio) | [PATRIMONIOS.md](docs/PATRIMONIOS.md) |
| Mídias e arquivos | [MIDIAS.md](docs/MIDIAS.md) |
| Feedback | [FEEDBACK.md](docs/FEEDBACK.md) |
| Métricas e Dashboard | [METRICAS.md](docs/METRICAS.md) |
| Modo de demonstração | [DEMONSTRACAO.md](docs/DEMONSTRACAO.md) |

## Preservação documental

Scripts e testes dependem do caminho e do conteúdo destes arquivos:

- `reports/D1B-auditoria-preliminar-D1C.md`, `reports/D1C-auditoria-editorial.md` e os artefatos `reports/D1C-*.json`, `organizacao-editorial-dry-run.json`, `patrimonios-*.json/.patch/.txt`, `novidades-import-dry-run.json` (lidos ou comparados por `gerar-curadoria-editorial.js`, `d1c.test.js` e `aplicar-organizacao-editorial.js`);
- [`prisma/lineages/README.md`](prisma/lineages/README.md) e [`test/deferred/README.md`](test/deferred/README.md) (texto integral preservado);
- `prisma/EDITORIAL-CURADO.md` e `prisma/SYNC_PATRIMONIOS.md` (ver [Curadoria](docs/CURADORIA.md)).
