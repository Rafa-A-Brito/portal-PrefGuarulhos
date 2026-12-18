# Auditoria administrativa e logs

Contrato da auditoria persistente (`AuditLog`) e dos logs operacionais. A auditoria usa o modelo `AuditLog` existente, sem nenhuma escrita HTTP manual, mecanismo de reversão ou *endpoint* para arquivos de log.

> A auditoria é gravada pela aplicação dentro da transação de negócio; a existência da tabela não implica registro automático por trigger.

## Cobertura

| Recurso | Operações | Ações / entidade |
| --- | --- | --- |
| Usuários | `POST /api/admins`, `PATCH /api/admins/:id`, `PATCH .../:id/status` | `USER_CREATE`, `USER_UPDATE`, `USER_ACTIVATE`, `USER_DEACTIVATE` / `User` |
| Própria senha | `PATCH /api/auth/senha` | `USER_PASSWORD_CHANGE` / `User`; ator e alvo são o próprio usuário; JSONs antigo/novo ficam SQL `NULL` |
| Patrimônios | criar, editar, publicar, arquivar | `PATRIMONIO_CREATE/UPDATE/PUBLISH/ARCHIVE` / `Patrimonio` (inclui localização, região, categorias, textos, visitação e raio; número/ordem atribuídos na publicação) |
| Fatos e ligações | `POST/PATCH/DELETE` e `PATCH .../ordem` | `FATO_*`, `LIGACAO_*` (`CREATE/UPDATE/DELETE/REORDER`) |
| Imagens | upload (`imagem` ou `arquivo`), `PATCH`, `DELETE`, inclusive o alias `/api/admin/patrimonios/imagens/:imagemId` | `IMAGEM_CREATE/UPDATE/DELETE` / `PatrimonioImagem` |
| Documentos e referências | `POST/PATCH/DELETE` | `DOCUMENTO_CREATE/UPDATE/DELETE` / `PatrimonioDocumento` |
| Regiões | `POST/PATCH /api/admin/regioes` | `REGIAO_CREATE/UPDATE` / `RegiaoPatrimonio` |
| Exposições e novidades | criar, editar, excluir, publicar, arquivar | `EXPOSICAO_*`, `NOVIDADE_*` |

Hero, categorias e rotas turísticas não têm escrita administrativa exposta. As seções do patrimônio são editadas pelo PATCH do patrimônio, com controle de versão. Seeds, importadores e scripts de manutenção fora da API **não** são auditados automaticamente (alguns gravam vínculos próprios, como `INITIAL_LOAD_BINDING` e `D1C_EDITORIAL_IMPORT`; ver [Curadoria](CURADORIA.md)).

## Transações e valores

- `registrarAuditoria(tx, evento)` exige o cliente da transação de negócio e não abre transações independentes. Se a gravação da auditoria falha, o erro é registrado e relançado e a escrita de negócio **reverte**.
- Constantes em `src/utils/auditoria.js`, com listas positivas por entidade. Criação usa `newValues`, exclusão usa `oldValues`, edição usa apenas as diferenças. Ficam de fora: timestamps técnicos, sessões, senhas, *hashes*, *tokens*, cookies, cabeçalhos, binários e caminhos internos. Datas são ISO; `Decimal` e `BigInt` viram *strings*.
- URLs são filtradas na gravação e na leitura (removem credenciais, *query* e fragmento; omitem protocolos e caminhos internos não permitidos).
- Imagem principal: o evento identifica as principais substituídas (`principaisSubstituidas`) ou a mudança do conjunto `principais`. Reordenação editorial gera um evento com pares ID/ordem anteriores e novos, com o patrimônio em `entityId`.
- Mídias e itens editoriais usam o próprio UUID como `entityId`; `registro.patrimonioId` é resolvido no detalhe.

## Consulta (somente `ADMIN`)

- `GET /api/admin/auditoria`: `pagina=1`, `limite=20` (máximo 100), página máxima 1.000.000; filtros exatos `userId`, `action`, `entity`, `entityId`, `inicio`, `fim` (ISO 8601 com `Z` ou *offset*, extremos inclusivos, `inicio <= fim`). Ordenação `createdAt DESC, id DESC` em *snapshot* `RepeatableRead`; não retorna os JSONs de valores; sem resultados devolve `itens: []`.
- `GET /api/admin/auditoria/:id`: inclui `oldValues`, `newValues` e `registro`; 404 se inexistente, 400 para UUID inválido. `user` pode ser `null` em eventos antigos.
- As respostas, inclusive rejeições, usam `Cache-Control: private, no-store`. O contrato completo está no Swagger (`/api/docs`).

Interface: página `/admin/auditoria` ("Histórico de alterações"), exclusiva de `ADMIN` ([Arquitetura do frontend](../../frontend/docs/ARQUITETURA.md)).

## Logs operacionais

Logs JSON: `info` em stdout; `warn`/`error` em stderr, independentes da transação de negócio. Cada requisição recebe um UUID gerado no backend (`X-Request-Id`), propagado por `AsyncLocalStorage`; identificadores enviados pelo cliente **não** são usados.

| Código | Quando |
| --- | --- |
| `LOGIN_SUCCEEDED`, `LOGIN_REJECTED` | Login confirmado / credenciais inválidas ou conta indisponível (resposta continua genérica) |
| `LOGIN_RATE_LIMITED`, `AUTH_RATE_LIMITED` | Limite de login ou renovação excedido |
| `AUTHENTICATION_DENIED`, `AUTHORIZATION_DENIED` | Recusa de autenticação / permissão |
| `REFRESH_TOKEN_REUSED` | Reutilização de *refresh* consumido (depois do *commit* da revogação) |
| `LOGOUT_SESSION_REVOKED`, `SESSIONS_REVOKED` | Logout efetivo / revogação por troca de senha |
| `AUDIT_WRITE_FAILED` | Falha na gravação da auditoria |
| `DATABASE_OPERATION_FAILED`, `INTERNAL_ERROR` | Falhas inesperadas |
| `UPLOAD_CLEANUP_FAILED`, `FILE_RECOVERY_PENDING` | Falha de limpeza/quarentena ou pendência de recuperação |
| `SERVER_STARTED`, `SERVER_START_FAILED` | Inicialização |
| `LOGIN_ACCESS_RECORD_FAILED`, `LOGIN_LOCATION_FAILED`, `LOGIN_ALERT_DELIVERY_FAILED`, `LOGIN_ACCESS_WORKER_FAILED` | Histórico de acessos ([Autenticação](AUTENTICACAO.md)) |

Não há log de cada acesso público nem de cada renovação normal. O logger usa lista positiva: não serializa `message`, `stack`, SQL, `meta`, *connection strings*, e-mails digitados ou IPs; rotas são *templates* do Express, sem *query*. Falhas do próprio *sink* são isoladas: um destino indisponível pode **perder registros** (não é garantia de entrega). Conexão encerrada antes dos cabeçalhos usa status 499.

Exemplo (IDs fictícios):

```json
{"timestamp":"2026-10-26T12:00:00.000Z","level":"warn","event":"AUTHORIZATION_DENIED","requestId":"b4859d14-f6ed-4ae2-b3ce-650a380d96e1","method":"GET","route":"/api/admin/auditoria","status":403,"userId":"8f37eeba-0624-4cf2-9cf5-5c9739cbdaaa","reason":"authorization","errorType":"Error"}
```

## Coleta e retenção

Stdout/stderr isolados não garantem persistência. Configure o *runtime* para coletar **ambos** os fluxos em JSON por linha, com rotação, limite de disco, acesso restrito e cópia persistente quando necessário. Em Docker, o *driver* `local` com `max-size: "10m"` e `max-file: "5"` é um exemplo de orientação (limite por volume, não por dias; recriar o contêiner pode remover logs) e **não foi aplicado** ao Compose. Defina o prazo de retenção e teste a busca por `requestId`. `AuditLog` é persistente no PostgreSQL e precisa de backup e política próprios; o backup dos uploads deve ser coordenado com o do banco. Não exponha esses arquivos por HTTP.

## Limites

- Ações anteriores à implementação não são reconstruídas.
- Administradores com acesso direto ao banco ainda podem alterar registros: a API somente de leitura não torna a tabela inviolável. A política de privilégios de `audit_log` está descrita em [Segurança](SEGURANCA.md#privilégios-de-audit_log) e aguarda aplicação autorizada.
- Auditoria e logs não substituem backups, controle de acesso ao banco ou coleta confiável pela hospedagem.
