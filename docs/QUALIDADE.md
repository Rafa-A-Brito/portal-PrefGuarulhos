# Qualidade, testes e validação

Como validar alterações no portal. Os comandos abaixo existem nos `package.json` e nos scripts do repositório; os resultados numéricos de execuções passadas **não** são reproduzidos aqui — estão em [reports/](../reports/README.md), sempre com data, base (*commit*) e contexto.

> Nenhuma contagem histórica de testes representa o estado atual. Execute a suíte no *checkout* que será integrado.

## Backend (`backend/`)

| Comando | O que faz |
| --- | --- |
| `npm run lint` | ESLint no backend |
| `npm test` | `scripts/run-suite.js`: suíte completa, em série. Sem banco de teste exclusivo configurado, as integrações aparecem como *skips* explícitos |
| `npm run test:mock` | Testes do modo de demonstração (HTTP, bcrypt e sistema de arquivos reais, sem PostgreSQL); usa a porta 3333, que deve estar livre |
| `npm run prisma:validate` / `prisma:generate` / `prisma:status` | Validação do *schema*, geração do cliente e conferência do histórico de migrations do destino |
| `npm run test:db:assert` | Confere se o destino é um banco de teste exclusivo |
| `npm run test:db:migrate` / `test:db:status` / `test:db:integrity` | Aplicam migrations, mostram o status e executam o SQL de integridade no banco de teste |
| `npm run test:integration` | Integrações PostgreSQL (`scripts/test-db.js test`) |
| `npm run test:uploads:e2e` | Ensaio de upload de ponta a ponta contra a pilha isolada |
| `npm run test:postgres`, `test:visitacao:postgres`, `test:auth-seeds:postgres` | Validadores que criam cluster PostgreSQL temporário e exclusivo (variável `PG_BIN`; padrão no Windows: PostgreSQL 18) |

Outros validadores em `backend/scripts/`, executados com `node`: `validate-r1.js` (replay das duas trilhas de migrations), `validate-d2b.js`, `validate-raio-postgres.js`, `validate-auth-proxy.js` (Nginx real em configuração temporária), `validar_migrations.js`, `validar_metricas_test.js`, `validar_feedback_f4.js`, `testar_proxy_metricas.js` e as homologações `homologar_auditoria.js`, `homologar_feedback.js`, `homologar_feedback_f4.js` e `homologar_metricas.js`. As homologações são **opt-in**, exigem ambientes exclusivos e não devem ser apontadas para bancos compartilhados.

### Guarda de banco de teste

Testes que gravam dados exigem `TEST_DATABASE_URL` apontando para um PostgreSQL **exclusivo**, com `TEST_DATABASE_EXCLUSIVE=1`. A guarda (`scripts/assert-test-db.js`) valida o protocolo, o *host* (`localhost`, *loopback* ou `db_test`), a porta e o nome do banco terminado em `_test` (ou iniciado em `test_`), exige destino diferente do banco normal e recusa URLs com parâmetros que redirecionam a conexão. Testes de privilégios usam `SECURITY_API_DATABASE_URL`, `SECURITY_MIGRATION_DATABASE_URL` e `SECURITY_TEST_DATABASE_EXCLUSIVE=1`.

Para uma validação completamente isolada, use o `compose.test.yml` (autônomo, **nunca combinado** com `docker-compose.yml`), que sobe `portal_test` em `tmpfs`, com portas padrão 5434, 3334 e 8091:

```sh
# Na raiz; /caminho/test.env é um arquivo fora do repositório com TEST_POSTGRES_PASSWORD,
# TEST_JWT_SECRET, TEST_DATABASE_URL, TEST_DATABASE_EXCLUSIVE=1 e um DATABASE_URL inatingível.
docker compose --env-file /caminho/test.env -p portal-validation -f compose.test.yml up -d --build --wait

# Dentro de backend:
node --env-file=/caminho/test.env scripts/test-db.js migrate
node --env-file=/caminho/test.env scripts/test-db.js status
node --env-file=/caminho/test.env scripts/test-db.js integrity
node --env-file=/caminho/test.env scripts/test-db.js test
node --env-file=/caminho/test.env scripts/run-suite.js
node --env-file=/caminho/test.env scripts/upload-e2e.js

# Na raiz, encerrar APENAS o projeto descartável:
docker compose --env-file /caminho/test.env -p portal-validation -f compose.test.yml down
```

Outros arquivos Compose de teste existem para homologações específicas (`compose.feedback.test.yml`, `compose.metricas.test.yml`); cada um é autônomo e documentado no guia do tema ([Feedback](../backend/docs/FEEDBACK.md), [Métricas](../backend/docs/METRICAS.md)).

## Frontend (`frontend/`)

| Comando | O que faz |
| --- | --- |
| `npm run lint` | ESLint |
| `npm test` | Vitest (`vitest run`); o CI usa `npm test -- --maxWorkers=2` |
| `npm run build` | *Build* de produção com Vite |

Os testes do frontend rodam em jsdom: **não substituem** ensaio visual, de leitor de tela ou de navegadores reais. Um teste de contrato do Feedback público importa o *schema* do backend; por isso o CI instala as dependências do backend no job do frontend.

Os testes do frontend estão em `frontend/test/`, incluindo `ForcaSenha.test.jsx`. Os do backend estão em `backend/test/`, incluindo `mockData.test.js` e `docs.test.js`.

### Verificação documental e editorial sem banco

Na pasta `backend`, use `node --test test/d1c.test.js test/docs.test.js` para conferir os artefatos editoriais e o OpenAPI. A comparação editorial normaliza apenas a apresentação Markdown; JSON e JavaScript são comparados integralmente. `node scripts/gerar-curadoria-editorial.js --check` faz comparação textual estrita e pode apontar a formatação histórica dos relatórios protegidos. Não regenere esses relatórios para eliminar essa diferença sem revisão específica.

## Verificação geral antes de integrar

```bash
# backend
npm run prisma:validate && npm run prisma:generate && npm run lint && npm test
# frontend
npm run lint && npm test -- --maxWorkers=2 && npm run build
# raiz
git diff --check
```

`prisma:status` deve apontar para o banco correto. Integrações que gravam dados exigem PostgreSQL de teste exclusivo; nunca execute testes destrutivos contra bancos compartilhados ou de produção.

## Integração contínua

O workflow `.github/workflows/predeploy.yml` ("Pre-deploy checks") define dois jobs com Node 24:

- **Backend / API / PostgreSQL isolado:** instala dependências, valida e gera o Prisma, executa lint, cria credenciais efêmeras, sobe um PostgreSQL de teste novo a partir de `compose.feedback.test.yml`, executa `scripts/homologar_feedback.js completo`, valida exemplos `systemd` sem instalá-los, testa o Nginx/HTTPS em fixtures isoladas, audita dependências (`npm audit --audit-level=high`) e encerra apenas o Compose de teste.
- **Frontend / interface:** instala dependências do frontend e as do backend (necessárias ao teste de contrato), executa lint, testes, *build* e auditoria de dependências.

O arquivo é o único workflow versionado (`.gitignore` ignora os demais). O resultado de execuções remotas específicas só pode ser afirmado com o registro da execução; relatórios que mencionam CI estão em [reports/HISTORICO-SEGURANCA.md](../reports/HISTORICO-SEGURANCA.md) e [reports/HISTORICO-FEEDBACK.md](../reports/HISTORICO-FEEDBACK.md).

## Limites da validação automatizada

- Mocks e *fixtures* não comprovam *rollback*, concorrência, privilégios ou persistência reais; para isso existem as integrações em PostgreSQL exclusivo.
- Testes em jsdom não comprovam leiaute, contraste real nem comportamento com tecnologia assistiva.
- Homologação em ambiente real (PostgreSQL 17 do Compose, Nginx, TLS e agendamentos no host) depende de execução autorizada; ver [Planejamento](PLANEJAMENTO.md).
