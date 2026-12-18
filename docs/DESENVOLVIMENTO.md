# Desenvolvimento local

Guia para preparar e executar o portal em máquina de desenvolvimento. Para a pilha Docker, consulte [Implantação](IMPLANTACAO.md); para testes, [Qualidade](QUALIDADE.md).

## Pré-requisitos

- Node.js 24 e npm.
- PostgreSQL 18.6 no desenvolvimento local documentado ou PostgreSQL 17 no Compose/CI; alternativamente, o [modo de demonstração](../backend/docs/DEMONSTRACAO.md), que dispensa banco.
- Opcional: chave de navegador do Google Maps, restrita por origem e por API.

## Configuração dos ambientes

Na raiz do repositório:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

No Windows (`cmd.exe`), use `copy` no lugar de `cp`. Os arquivos `.env.example` são **exemplos**: contêm *placeholders* que a validação rejeita de propósito. Nunca versione `.env`, dumps, chaves ou credenciais.

Gere cada segredo de forma independente, em terminal privado:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

### Backend (`backend/.env`)

| Variável | Finalidade |
| --- | --- |
| `DATABASE_URL` | Conexão da **API** (papel `portal_api` ou equivalente de desenvolvimento) |
| `MIGRATION_DATABASE_URL` | Conexão de **migração** (papel `portal_migrator`); usada somente pelo processo de migração, nunca pela API |
| `PORT` | Porta da API (padrão `3333`) |
| `CORS_ORIGIN` | Origem permitida do frontend (por exemplo, `http://localhost:5173`) |
| `JWT_SECRET` | Segredo de assinatura (mínimo de 32 caracteres; placeholders conhecidos são rejeitados) |
| `JWT_TTL_SECONDS`, `AUTH_SESSION_TTL_SECONDS` | Duração do acesso (padrão 300 s; 60–1800) e da sessão (padrão 28800 s; 300–86400) |
| `AUTH_SECURITY_SECRET` | Segredo estável para HMAC de contadores e sinais de login (obrigatório no Compose) |
| `TRUST_PROXY_IPS` | IPs/CIDRs dos proxies confiáveis; vazio ignora `X-Forwarded-For` |
| `LOGIN_RATE_*`, `LOGIN_ACCOUNT_*`, `AUTH_ACCESS_RETENTION_DAYS`, `AUTH_ALERT_*`, `AUTH_LOCATION_URL` | Limites e avisos de login — ver [Autenticação](../backend/docs/AUTENTICACAO.md) |
| `UPLOAD_ROOT`, `UPLOAD_DIR`, `UPLOAD_MAX_IMAGE_BYTES`, `UPLOAD_MAX_DOCUMENT_BYTES` | Armazenamento e limites de upload — ver [Mídias](../backend/docs/MIDIAS.md) |
| `PATRIMONIOS_PUBLIC_BASE_URL` | URL pública do backend, exigida por `seed:pesquisa` |
| `METRICAS_*` | Métricas de visualizações (desligadas por padrão) — ver [Métricas](../backend/docs/METRICAS.md) |
| `FEEDBACK_*` | Feedback público (desligado por padrão) — ver [Feedback](../backend/docs/FEEDBACK.md) |
| `SEC_*` | Limites de escrita administrativa — ver [Segurança](../backend/docs/SEGURANCA.md#limites-de-escrita-administrativa) |
| `MOCK_DATA` | `true` ativa a demonstração em memória; bloqueado em produção |
| `TEST_DATABASE_URL`, `TEST_DATABASE_EXCLUSIVE` | Exclusivos para testes de integração em banco descartável |

> **Nota:** as variáveis `SEC_*` têm valores padrão no código (`backend/src/config/limitesAdministrativos.js`), mas não constam dos arquivos `.env.example` nem do `docker-compose.yml`. Até que os exemplos sejam atualizados, consulte `backend/src/config/limitesAdministrativos.js` para a lista completa e os tetos aceitos.

### Frontend (`frontend/.env.local`)

| Variável | Finalidade |
| --- | --- |
| `VITE_API_BASE_URL` | Base da API (por exemplo, `http://localhost:3333/api`); no Docker, a base `/api` é definida no *build* |
| `VITE_GOOGLE_MAPS_API_KEY` | Chave do Google Maps (pública por natureza; restrinja por domínio e serviço). Sem chave, o mapa usa o modo alternativo |
| `VITE_GOOGLE_MAPS_MAP_ID` | *Map ID* do projeto Google Cloud (`DEMO_MAP_ID` apenas para testes) |
| `VITE_USE_MOCK_MAP` | `true` força o mapa simulado (somente desenvolvimento) |
| `VITE_GEOCODING_ATIVO` | Ativa a geocodificação de endereço no cadastro |
| `VITE_MOSTRAR_DETALHES_ERRO` | Mostra o detalhe técnico no modal de erro (mantenha `false` em produção) |
| `VITE_METRICAS_ATIVAS` | Habilita a coleta pública de métricas no cliente (ativação explícita) |
| `VITE_FEEDBACK_ATIVO` | Habilita o formulário público de Feedback (somente processo autorizado) |
| `FEEDBACK_PROXY_TARGET` | Destino do proxy do Vite para `/api/feedback` (não é `VITE_*`) |

Variáveis `VITE_*` são incorporadas ao *build* e ficam visíveis no navegador. Nunca coloque segredos nelas.

## Backend

```bash
cd backend
npm ci
npm run prisma:validate
npm run prisma:generate
npm run prisma:status      # confirma o destino e o histórico de migrations
npm run dev
```

A API fica em `http://localhost:3333/api`; a documentação interativa, em `http://localhost:3333/api/docs`.

### Banco de dados e migrations

> Em instalação **já existente**, não execute `migrate deploy`, `db push`, `migrate reset` nem seeds apenas para iniciar o projeto. Verifique o destino da conexão, os backups e o histórico de migrations. O nome do banco não identifica a trilha aplicada.

Para banco novo ou atualização expressamente autorizada, depois de conferir o destino, o backup e **todas** as migrations pendentes, aplique a trilha correspondente ao histórico real do banco. As duas trilhas, o procedimento por trilha e as restrições estão em [Banco de dados](../backend/docs/BANCO-DADOS.md). Não misture históricos e não use `db push` para igualar linhagens.

### Primeiro administrador

O script não sobrescreve contas existentes. Defina temporariamente `ADMIN_NAME`, `ADMIN_EMAIL` e `ADMIN_PASSWORD` (mínimo de 12 caracteres e máximo de 72 bytes UTF-8) e execute, dentro de `backend`:

```bash
npm run admin:create
```

Forneça `ADMIN_PASSWORD` por um mecanismo privado de variáveis de ambiente. Não inclua a senha em comandos compartilhados, documentação ou logs; remova-a do processo após o uso.

É uma operação explícita de escrita no banco selecionado. Não existem credenciais padrão. Depois disso, `POST /api/admins` permite que um `ADMIN` autenticado cadastre outras contas; não há cadastro público.

### Cargas e importações

Seeds e importadores simulam por padrão (*dry-run*) e só escrevem com confirmações explícitas. Procedimento completo: [Curadoria e cargas](../backend/docs/CURADORIA.md).

## Frontend

```bash
cd frontend
npm ci
npm run dev        # Vite em http://localhost:5173
npm run build
npm run preview
```

Defina `VITE_API_BASE_URL=http://localhost:3333/api` em `frontend/.env.local`.

Ferramentas opcionais de desenvolvimento: `npm run mock-server` (usa `json-server` e `frontend/db.json`) **não representa a API real**. A listagem de patrimônios pode recorrer ao catálogo local somente em desenvolvimento e em falha de rede; o detalhe continua consultando a API.

## Demonstração sem banco

```bash
cd backend && npm ci && MOCK_DATA=true npm start
```

Contas, endpoints, limitações e retorno ao ambiente real: [Modo de demonstração](../backend/docs/DEMONSTRACAO.md).

## Feedback no desenvolvimento

O ambiente habitual documentado usa `npm run dev` nas duas pastas, PostgreSQL 18.6 local e configuração privada de Feedback habilitada. Isso não altera os padrões desligados dos exemplos nem comprova homologação de produção.

O repositório inclui `backend/scripts/feedback_local.cjs` e os comandos `dev:feedback` (backend e frontend) para exercitar o Feedback em um cluster PostgreSQL exclusivo da máquina do desenvolvedor. O perfil é específico de uma máquina e depende de arquivos privados fora do Git. Ver [Feedback](../backend/docs/FEEDBACK.md#desenvolvimento-local).

## Boas práticas

- Atualize a documentação junto com o código; contratos HTTP ficam no OpenAPI (`backend/src/docs/`).
- Não altere migrations já aplicadas; crie novas migrations aditivas.
- Mantenha o pacote de testes verde antes de abrir *pull request* (ver [Qualidade](QUALIDADE.md)).
