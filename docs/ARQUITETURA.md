# Arquitetura

Visão geral do Portal do Patrimônio Cultural de Guarulhos. Para detalhes de cada camada, consulte o [guia do backend](../backend/README.md) e a [arquitetura do frontend](../frontend/docs/ARQUITETURA.md).

## Componentes

```text
┌──────────────┐   HTTP    ┌─────────────┐   HTTP    ┌──────────────────┐   SQL    ┌────────────┐
│  Navegador   │ ────────► │    Nginx    │ ────────► │   API Express    │ ───────► │ PostgreSQL │
│ React (SPA)  │           │ (frontend + │           │ /api, /uploads   │          │     17     │
└──────────────┘           │  proxy)     │           └────────┬─────────┘          └────────────┘
                           └─────────────┘                    │
                                                              ▼
                                                    volume de uploads
                                                  (UPLOAD_ROOT / UPLOAD_DIR)
```

| Componente | Local no repositório | Responsabilidade |
| --- | --- | --- |
| Frontend | `frontend/` | Interface pública e painel administrativo (SPA React) |
| API | `backend/src/` | Regras de negócio, autenticação, autorização, validação, auditoria e entrega de mídia |
| Esquema e migrations | `backend/prisma/` | Modelo de dados, migrations (duas trilhas), cargas e importadores |
| Scripts operacionais | `backend/scripts/` | Validadores, homologações isoladas, retenção e utilitários de operação |
| Infraestrutura | `docker-compose.yml`, `infra/` | Pilha Docker, configuração do Nginx, papéis do PostgreSQL e exemplos de unidades `systemd` |
| CI | `.github/workflows/predeploy.yml` | Verificações de backend, frontend e testes isolados de infraestrutura |

## Backend

Estrutura de `backend/src/`:

| Diretório | Função |
| --- | --- |
| `routes/` | Declaração dos endpoints e encadeamento de middlewares (autenticação, autorização, validação, quota) |
| `controllers/` | Entrada HTTP: extrai parâmetros, chama serviços e monta a resposta |
| `services/` | Regras de negócio e persistência (patrimônios, regiões, conteúdo, mídia, auditoria, métricas, recibos, quotas) |
| `schemas/` | Validação de entrada com Zod |
| `middlewares/` | Autenticação, autorização, *rate limit*, cabeçalhos de segurança, *multipart*, quotas administrativas, recibos e tratamento de erros |
| `config/` | Variáveis de ambiente, limites, Prisma, armazenamento e métricas |
| `utils/` | Auxiliares (logger estruturado, auditoria, *hash* de estado, quarentena de uploads, identidade editorial, etc.) |
| `docs/` | **Implementação do contrato OpenAPI** (código JavaScript). Não é documentação Markdown |
| `errors/` | Tipos de erro HTTP da aplicação |

Pontos relevantes da montagem em `app.js` (nesta ordem):

1. `requestId`, `trust proxy` configurável por `TRUST_PROXY_IPS` e `securityHeaders`.
2. Roteador de Feedback público, **antes** do CORS e do parser geral, para controlar *preflight*, cabeçalhos e limite de corpo próprios.
3. CORS por `CORS_ORIGIN`, expondo `Retry-After`, `X-Request-Id`, `X-Operation-Class`, `X-Execution-State` e `Idempotency-Replayed`.
4. `Cache-Control: no-store` para `/api/auth`, `/api/admin` e `/api/admins`; `private, no-store` para auditoria e Feedback administrativo.
5. Roteador de métricas públicas (`/api/metricas`), com parser de 2 KB, antes do parser JSON geral (100 KB).
6. Entrega de mídia por rotas próprias (`/uploads/...`), que consultam o status do registro; não há `express.static` sobre as pastas de mídia protegida.
7. Swagger UI em `/api/docs` e especificação em `/api/docs.json`.
8. Roteador principal em `/api`, tratamento de rota inexistente e de erros.

O `GET /api/health` verifica apenas a resposta HTTP da aplicação; **não** confirma a disponibilidade do banco.

### Modo de demonstração

Com `MOCK_DATA=true`, a API usa serviços em memória selecionados em `src/services/index.js`, sem Prisma, PostgreSQL ou migrations. O modo é bloqueado quando `NODE_ENV=production`. Ver [Modo de demonstração](../backend/docs/DEMONSTRACAO.md).

## Dados

- Modelos principais: `Patrimonio`, `Categoria`, `PatrimonioCategoria`, `RegiaoPatrimonio`, `Localizacao`, `PatrimonioImagem`, `PatrimonioDocumento`, `PatrimonioDetalhe`, `PatrimonioFato`, `PatrimonioLigacao`, `Rota`, `RotaPatrimonio`, `Exposicao`, `Novidade`, `SiteHero`, `User`, `AuthSession`, `RefreshToken`, `AuditLog`.
- Modelos de segurança e operação: `LoginAccountLimit`, `LoginAccess`, `QuotaAdministrativa`, `ReciboAdministrativo`.
- Modelos de Feedback e métricas: `Feedback`, `ReciboFeedback`, `VisualizacaoUnicaDia`, `VisualizacaoTotalDia`, `OperacaoMetricas`, `DiaMetricasConferido`, `SondaMetricas`.

O diagrama representa o Compose com PostgreSQL 17; o desenvolvimento local documentado usa PostgreSQL 18.6.

Detalhes, relacionamentos, regras de exclusão e as duas trilhas de migrations: [Banco de dados](../backend/docs/BANCO-DADOS.md).

## Frontend

SPA React com roteamento no cliente. Os provedores são aninhados em `App.jsx` nesta ordem: `ErroModalProvider` → `ErrorBoundary` → `AuthProvider` → `PatrimoniosProvider` → `BrowserRouter`. O site público e a área `/admin` compartilham os provedores. O cliente HTTP único (`src/services/api.js`) concentra o cabeçalho `Authorization`, a renovação de sessão e o controle de escritas administrativas. Detalhes: [Arquitetura do frontend](../frontend/docs/ARQUITETURA.md) e [Integração com a API](../frontend/docs/INTEGRACAO-API.md).

## Fluxos principais

**Leitura pública.** O frontend carrega o catálogo por `GET /api/patrimonios` (páginas de até 100 itens, mantido no `PatrimoniosContext`) e a ficha por slug em `GET /api/patrimonios/:slug`. Apenas registros `PUBLICADO` são retornados; ligações só apontam para destinos publicados.

**Escrita administrativa.** `rota → authenticate → authorize → (validação) → quota administrativa → [recibo de idempotência] → controller → service`. O serviço executa a mudança e a auditoria na mesma transação. Detalhes de perfis em [Autenticação](../backend/docs/AUTENTICACAO.md), de limites em [Segurança](../backend/docs/SEGURANCA.md) e de eventos em [Auditoria](../backend/docs/AUDITORIA.md).

**Mídia.** Arquivos são entregues por `/api/uploads/...` e `/uploads/...`. Mídia ligada a patrimônio publicado é pública; mídia exclusivamente de rascunho ou arquivado exige usuário ativo `ADMIN` ou `EDITOR`. Ver [Mídias](../backend/docs/MIDIAS.md).

## Fronteiras de segurança

- Dois papéis de banco com finalidades distintas: `portal_api` (aplicação, CRUD) e `portal_migrator` (migrations, DDL). **Suas credenciais não se misturam**: a API nunca recebe a conexão de migração e o job `migrate` nunca recebe a da API.
- Papéis operacionais adicionais para métricas e Feedback (`portal_metricas_operador`, `portal_feedback_operador`) são usados apenas por scripts de operação.
- O Nginx sobrescreve `X-Forwarded-*` e o Express confia somente no endereço configurado em `TRUST_PROXY_IPS`.
- O frontend guarda a sessão em `sessionStorage`; isso não elimina o risco de XSS (ver [Autenticação](../backend/docs/AUTENTICACAO.md#limitações)).
