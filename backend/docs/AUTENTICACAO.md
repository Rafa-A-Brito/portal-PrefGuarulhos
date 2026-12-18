# Autenticação e sessões

Contrato de autenticação, autorização por perfil e sessões do backend. Cargas estão em [Curadoria](CURADORIA.md); limites de requisição e cabeçalhos, em [Segurança](SEGURANCA.md).

## Perfis e permissões

Existem dois perfis, `ADMIN` e `EDITOR`. Não há cadastro público: o primeiro `ADMIN` é criado por `npm run admin:create` ([Desenvolvimento](../../docs/DESENVOLVIMENTO.md#primeiro-administrador)) e os demais por `POST /api/admins`. O papel usado na autorização vem **do banco**, não de uma *claim* do token.

| Área | Rota (prefixo `/api`) | ADMIN | EDITOR |
| --- | --- | :---: | :---: |
| Sessão | `POST /auth/login`, `/auth/refresh`, `/auth/logout` | público | público |
| Senha própria | `PATCH /auth/senha` | sim | sim |
| Usuários | `POST/GET /admins`, `GET/PATCH /admins/:id`, `PATCH /admins/:id/status` | sim | não |
| Patrimônios (leitura administrativa) | `GET /admin/patrimonios`, `/:id` | sim | sim |
| Patrimônios (criar/editar) | `POST /admin/patrimonios`, `PATCH /:id` | qualquer status | somente rascunhos |
| Publicar/arquivar | `PATCH /admin/patrimonios/:id/publicar` e `/arquivar` | sim | não (403) |
| Imagens, documentos, referências | `POST`/`PATCH` em `/admin/patrimonios/:id/...` | sim | sim (regras de status do serviço) |
| Excluir imagem, documento ou referência | `DELETE` correspondente | sim | não |
| Fatos e ligações | `/admin/patrimonios/:id/fatos`, `/ligacoes` (incl. `PATCH .../ordem`) | sim | sim, em rascunhos |
| Regiões | `GET /admin/regioes` | sim | sim |
| Regiões (criar/editar) | `POST/PATCH /admin/regioes` | sim | não |
| Exposições e novidades | `GET`, `POST`, `PATCH /admin/exposicoes`, `/admin/novidades` | sim | sim |
| Publicar, arquivar, excluir exposição/novidade | `PATCH .../publicar`, `.../arquivar`, `DELETE` | sim | não |
| Dashboard | `GET /admin/dashboard`, `/admin/dashboard/metricas` | sim | sim |
| Auditoria | `GET /admin/auditoria`, `/:id` | sim | não |
| Feedback administrativo | `GET /admin/feedback`, `/resumo`, `/:id` | sim | não |

O frontend apenas esconde o que o perfil não pode usar; **quem impede de fato é o `authorize()` do backend**. Sem autenticação, o retorno é 401; sem permissão, 403. As respostas de `/api/auth`, `/api/admin` e `/api/admins` usam `Cache-Control: no-store`.

## Configuração

| Variável | Padrão | Limites aceitos |
| --- | --- | --- |
| `JWT_SECRET` | — | Mínimo de 32 caracteres; placeholders conhecidos, sequências triviais e repetição de um caractere são rejeitados |
| `JWT_TTL_SECONDS` | `300` (5 min) | 60–1800 s |
| `AUTH_SESSION_TTL_SECONDS` | `28800` (8 h) | 300–86400 s |
| `AUTH_SECURITY_SECRET` | obrigatório no Compose | 32+ caracteres; mesmo valor em todas as instâncias; fora do Compose, ausente deriva de `JWT_SECRET` com separação de domínios |

O limite absoluto da sessão é fixado no login e gravado em `auth_sessions.expires_at`; renovar **nunca** o altera. O JWT termina no menor prazo entre seu TTL e o fim da sessão. Valores explícitos do ambiente prevalecem sobre os padrões. Credenciais nunca trafegam por URL, cookie ou `localStorage`.

## Contratos HTTP

Todos os corpos são JSON e o *token* vai no cabeçalho `Authorization: Bearer`.

### Login — `POST /api/auth/login`

Corpo `{ email, password }` (e-mail normalizado com `trim().toLowerCase()`). Contas inativas e credenciais incorretas devolvem resposta genérica. Sucesso:

```json
{
  "success": true,
  "data": {
    "token": "JWT_DE_ACESSO",
    "user": { "id": "UUID", "name": "Nome", "email": "email", "role": "EDITOR" },
    "refreshToken": "CREDENCIAL_OPACA",
    "sessionExpiresAt": "DATA_ISO_DO_PRAZO_ABSOLUTO"
  }
}
```

O JWT é HS256 e contém `sub`, `sid`, `tokenVersion`, `iat` e `exp`. A cada requisição autenticada o `authenticate` confere assinatura e algoritmo, campos obrigatórios, conta ativa, `tokenVersion` e sessão existente, não revogada e dentro do prazo. Contas inexistentes ou inativas executam `bcrypt` contra um *hash* fictício de custo 12 para reduzir diferença evidente de tempo (sem prometer tempo constante).

### Renovação — `POST /api/auth/refresh`

Corpo `{ "refreshToken": "..." }`; não exige JWT, inclusive com acesso já expirado. Devolve o mesmo envelope do login e o mesmo `sessionExpiresAt`, com novo par de credenciais.

- O *refresh token* tem 32 bytes aleatórios (256 bits) em base64url; somente o SHA-256 é persistido.
- A transação consome o *hash* antigo e insere o novo. Os *hashes* consumidos ficam associados à sessão: **reutilizar um *refresh* já consumido revoga toda a sessão**, inclusive tokens novos. Não há janela de tolerância; dois clientes usando o mesmo *refresh* ao mesmo tempo podem causar essa revogação.
- Limitação por IP independente do login (teto `LOGIN_RATE_IP_MAX` na janela `LOGIN_RATE_WINDOW_MS`), sem alterar os contadores de login.

### Logout — `POST /api/auth/logout`

Corpo `{ "refreshToken": "..." }`, sem exigir JWT válido. Um *refresh* consumido também identifica a sessão para revogá-la. Repetir o logout ou apresentar *token* desconhecido, porém sintaticamente válido, retorna 200 `{ "success": true, "message": "Sessão encerrada." }`. Corpo malformado retorna 400. As respostas que carregam *tokens* usam `Cache-Control: no-store`; valores brutos de JWT, *refresh* e senha não são registrados em log.

### Troca de senha — `PATCH /api/auth/senha`

Para `EDITOR` e `ADMIN`, com `senhaAtual` e `novaSenha` (mínimo de 12 caracteres e máximo de 72 bytes UTF-8). Um único `UPDATE` condicional por *hash* e versão grava a nova senha e incrementa `tokenVersion`; na mesma transação todas as sessões são revogadas. **Todos os JWTs anteriores, inclusive o usado na troca, passam a receber 401** e é necessário novo login. Falha ou conflito não deixa alteração parcial.

## Expiração, concorrência e revogação

- **`ACCESS_TOKEN_EXPIRED`:** HTTP 401 com `error.code=ACCESS_TOKEN_EXPIRED` significa que assinatura, usuário, versão e sessão foram aceitos, mas o acesso expirou. É emitido no `authenticate`, **antes** dos *handlers* de negócio e de *multipart*. Outros 401 não acionam renovação. Erro de banco permanece falha de servidor.
- Login, renovação, logout e troca de senha serializam mutações pelo mesmo bloqueio de linha do usuário. Não há reativação de sessão nem repetição automática de transação.
- **Mudança de status de usuário:** toda transição efetiva de `ADMIN`/`EDITOR` (desativação **e** reativação) incrementa `tokenVersion` e revoga as sessões ainda não revogadas, na mesma transação da mudança e do `AuditLog`. Isso impede reaproveitar credenciais antigas depois de uma reativação. A conta administrativa não pode ficar sem `ADMIN` ativo (proteção do último `ADMIN`).
- JWT sem `sid` ou versão é recusado; após atualizar um ambiente sem esses campos, exija novo login.

## Proteção do login

### Limites por IP (em memória, por processo)

`LOGIN_RATE_WINDOW_MS=900000`, `LOGIN_RATE_IP_MAX=100` e `LOGIN_RATE_ACCOUNT_IP_MAX=10` limitam todas as tentativas na janela, inclusive logins bem-sucedidos e corpos inválidos. Não há bloqueio permanente. O HTTP 429 mantém o envelope, com `error.code=TOO_MANY_REQUESTS`, `Retry-After` (segundos) e `Cache-Control: no-store`. O armazenamento é por processo: o reinício zera a janela e várias réplicas não compartilham contagem.

### Falhas por conta (persistentes, PostgreSQL)

Implementadas em `services/loginAccountService.js`, `middlewares/loginAccountLimiter.js` e `config/authSecurity.js`, com o modelo `LoginAccountLimit` e a migration `20261110120000_login_account_limits`. O controle roda depois da validação do corpo; o e-mail vira HMAC-SHA256 (domínio `login-account`) e **o contador não guarda e-mail, IP, senha ou tokens**. Contas ativas, inativas e inexistentes seguem o mesmo caminho.

| Variável | Padrão | Regra |
| --- | --- | --- |
| `LOGIN_ACCOUNT_FAILURES` | 5 | A quinta falha já retorna 429 |
| `LOGIN_ACCOUNT_WAIT_SECONDS` | 30 | Primeira espera |
| `LOGIN_ACCOUNT_MAX_WAIT_SECONDS` | 900 | Teto; a espera dobra a cada nova falha após a espera |
| `LOGIN_ACCOUNT_TTL_SECONDS` | 86400 | Expiração após a última conclusão admitida |

Locks transacionais e revisões na conclusão evitam corridas entre sucessos, falhas e limpeza; requisições bloqueadas não atualizam contador nem prolongam a espera. O estado é compartilhado por todas as instâncias. **Se o banco estiver indisponível, a autenticação falha**: o controle não libera tentativas silenciosamente. Rotacionar `AUTH_SECURITY_SECRET` invalida contadores e sinais existentes; combine a rotação entre as instâncias.

### Histórico privado de acessos e avisos informativos

Após enviar a resposta de login, a API agenda um registro independente (`services/loginAccessService.js`, modelo `LoginAccess`, migration `20261110130000_login_accesses`). Guarda usuário, horário e HMACs de: família de navegador + sistema operacional (sem versões e sem UA bruto), rede aproximada (IPv4 /24 ou IPv6 /48) e região aproximada, **somente** se houver provedor configurado.

O primeiro registro retido vira referência e nunca alerta. A suspeita exige **navegador/SO novo E (rede nova OU região nova)**. As heurísticas são aproximadas e forjáveis; não bloqueiam login, não substituem MFA e não comprovam comprometimento.

| Configuração | Padrão |
| --- | --- |
| `AUTH_ACCESS_RETENTION_DAYS` | 30 dias |
| `AUTH_ALERT_ENABLED` | `false` (ativação exige URL HTTPS e token do provedor) |
| `AUTH_ALERT_COOLDOWN_SECONDS` | 86400 |
| Worker | a cada 10 s, até 10 entregas por ciclo; lease de 60 s; até 3 tentativas, 15 min entre elas; limpeza a cada minuto |

Provedor opcional de e-mail (`AUTH_ALERT_URL`): `POST` com `Authorization: Bearer AUTH_ALERT_TOKEN`, `Idempotency-Key` (UUID do registro) e `{ "to", "subject", "text" }`; resposta 2xx confirma; *timeout* de 5 s; redirecionamentos recusados. Provedor de localização opcional (`AUTH_LOCATION_URL`): `POST {"ip": ...}` → `{"regionCode":"BR-SP"}`; *timeout* de 2 s; só ele recebe o IP bruto — avalie privacidade antes de ativar. Registros feitos com avisos desligados não são reenviados. O registro é de melhor esforço e existe uma pequena janela de perda se o processo cair entre a resposta e a persistência. Monitore `LOGIN_ACCESS_RECORD_FAILED`, `LOGIN_LOCATION_FAILED`, `LOGIN_ALERT_DELIVERY_FAILED` e `LOGIN_ACCESS_WORKER_FAILED`.

## Aplicação das migrations de autenticação

As migrations `20261020190000_add_user_token_version` (coluna `users.token_version`) e `20261021130000_add_auth_sessions` (tabelas `auth_sessions` e `refresh_tokens`) são **aditivas** e existem nas duas trilhas; devem ser aplicadas **antes** de iniciar o código que as usa. As migrations `20261110120000_login_account_limits` e `20261110130000_login_accesses` existem na trilha padrão do repositório. Procedimento (somente para ambiente cuja atualização esteja autorizada):

1. Fazer backup e conferir a trilha realmente aplicada. Não misturar históricos.
2. Aplicar pela **conta de migração** correspondente: na trilha padrão, `node scripts/migrate-deploy.js` com `MIGRATION_DATABASE_URL` (conta `portal_migrator`); na trilha da equipe, `prisma migrate deploy --config prisma.equipe.config.js` com `EQUIPE_DATABASE_URL`. A exceção de banco local exclusivo está em [Banco de dados](BANCO-DADOS.md#banco-local-com-histórico-da-equipe). **A API nunca recebe a URL de migração e o migrador nunca é usado como conta da API.**
3. Executar `npm run prisma:generate` e implantar API e frontend compatíveis.
4. Exigir novo login de todas as sessões anteriores.

Não use *reset*, `db push` nem seed nessa atualização.

## Comportamento do frontend

(Detalhes em [Integração com a API](../../frontend/docs/INTEGRACAO-API.md).)

- O `sessionStorage` guarda *token*, *refresh*, prazo absoluto, usuário e um identificador local único por login. O prazo absoluto também encerra a sessão por temporizador.
- Ao receber `ACCESS_TOKEN_EXPIRED`, o cliente faz **uma** renovação por contexto e sessão; as requisições aguardam a mesma promessa e repetem o corpo original **no máximo uma vez**. Não há repetição por rede, *timeout* ou erro genérico.
- Rejeição definitiva do *refresh* (400/401/403) limpa a sessão e mostra o aviso no login. Erro de rede, 429 ou 5xx preserva a sessão local, marca `renewalUncertain` e **não reenvia o mesmo *refresh***; para recuperar, saia e entre novamente.
- O logout limpa as credenciais locais antes da chamada remota; se falhar, o usuário continua deslogado localmente e é informado de que o servidor não confirmou.
- Mensagem de HTTP 429 no login (calculada uma vez por resposta): mais de um minuto — "Muitas tentativas de acesso. Tente novamente em aproximadamente X minutos." (arredondando para cima); até um minuto — "Muitas tentativas de acesso. Aguarde um instante e tente novamente."; sem prazo válido — "Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente." Com prazo válido, o botão é liberado ao fim, sem envio automático.

## Limitações

- O `sessionStorage` é legível por scripts da página. Um XSS pode roubar acesso e *refresh*; *hash* em banco e rotação não eliminam essa exposição. Não há cookies HttpOnly.
- O controle de promessa é por contexto JavaScript. Uma aba duplicada pode copiar o `sessionStorage` e apresentar o mesmo *refresh*; a corrida é tratada como reutilização e exige novo login. Não há coordenação entre abas.
- Os *hashes* consumidos são preservados para detecção de reutilização. **Não há *job* automático de retenção**; planeje a limpeza apenas depois do fim das sessões correspondentes.
- Limitadores por IP são locais ao processo; o bloqueio por conta e a *outbox* de avisos são compartilhados pelo banco.
- MFA não está implementado ([Planejamento](../../docs/PLANEJAMENTO.md)).
