# Segurança e limites administrativos

Controles de segurança do backend e da infraestrutura: limitação de requisições, cadeia de proxies, cabeçalhos, segredos, uploads, papéis do PostgreSQL e limites de escrita administrativa. Autenticação e sessões estão em [Autenticação](AUTENTICACAO.md).

> Nenhuma validação descrita aqui substitui homologação real. O estado de cada item está em [Planejamento](../../docs/PLANEJAMENTO.md). A configuração efetiva depende das migrations e dos privilégios aplicados no destino.

## Limitação de requisições e proxies

- Limites de login por IP (em memória, por processo) e por conta (PostgreSQL): ver [Autenticação](AUTENTICACAO.md#proteção-do-login). O armazenamento em memória tem teto de 10.000 chaves por mapa, recusa temporária de novas chaves quando cheio e agrupa IPv6 por /64.
- **`TRUST_PROXY_IPS`** vazio ignora `X-Forwarded-For`. Aceita apenas IPs/CIDRs explícitos; **não** use `true`, número de saltos ou sub-redes Docker inteiras. O Compose reserva `172.30.87.2` para o Nginx e `172.30.87.3` para a API (rede `/29`). Se mudar a rede, ajuste os três valores juntos. O acesso direto à API não é proxy confiável.
- `infra/nginx.conf` sobrescreve `X-Forwarded-For`, `X-Real-IP`, `X-Forwarded-Proto`, `X-Forwarded-Host` e remove `Forwarded`. Os prefixos `/api/` e `/uploads/` usam `^~` para que a regra de extensões estáticas não intercepte mídia da API nem aplique cache público a mídia restrita.
- O Compose **não publica** a porta da API (nem em *loopback*); isso não protege contra host Docker comprometido.

### Zonas do Nginx (valores versionados de homologação)

| Grupo | Taxa por origem | Observação |
| --- | --- | --- |
| `POST` de login | 30/min, *burst* 29 | `Retry-After` 2 s |
| `POST` de renovação | 10/s, *burst* 100 | `Retry-After` 1 s |
| API geral | 30/s, *burst* 150 | `Retry-After` 1 s |
| Leitura administrativa | 10/s, *burst* 60 | Zona `admin_leitura` |
| Escrita administrativa | 120/min por IP, *burst* 30 | Apenas métodos de escrita |
| Mídia | 60/s, *burst* 300 | |
| Feedback público | 5/min por rede e 60/min total | Bursts 4/10, conexões 5, `Retry-After` 60 |
| Métricas públicas | 10/s por rede e 100/s total | Bursts 60/120, conexões 20, `Retry-After` 1 |
| Logout | 10/s, *burst* 100 | Zona própria, sem dividir o orçamento de escrita |

Respostas 429 do proxy usam JSON compatível e `Cache-Control: no-store`. Os registros de acesso guardam apenas horário, status e duração, sem URI, IP, UA ou credenciais.

### Terminador HTTPS externo

A terminação HTTPS **não está definida** no repositório. Se houver um salto externo, não presuma seu endereço: identifique o IP/CIDR que o Nginx realmente enxerga, configure `set_real_ip_from IP_EXATO/32;` e o mesmo endereço no bloco `geo $realip_remote_addr $trusted_edge` **nos dois arquivos** (`infra/nginx.conf` e `frontend/nginx.conf`), sobrescreva XFF e XFP no salto externo e restrinja por firewall o acesso ao listener. Nunca use confiança global `0.0.0.0/0`, número genérico de saltos ou endereços de toda a rede Docker.

## Cabeçalhos

`securityHeaders` aplica `nosniff`, `SAMEORIGIN`, `no-referrer`, DNS *prefetch* desligado, `permitted cross-domain policies: none` e remove `X-Powered-By`. **CSP e CORP não são aplicados globalmente.** HSTS deve ser configurado na terminação HTTPS real.

## Segredos

`JWT_SECRET` exige 32+ caracteres e rejeita *placeholders*; o erro informa o nome da variável, nunca o valor. Gere cada segredo separadamente por ambiente:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Não versione a saída. Senhas em URLs PostgreSQL precisam de *percent-encoding* (hexadecimal evita isso). Os exemplos não contêm credenciais utilizáveis. Chaves de Feedback e de métricas são distintas entre si e de `JWT_SECRET`.

## Uploads e mídia

O *parser* é Busboy; arquivos são gravados por *chunks*, com contrapressão, em descritor criado com `wx` e modo 0600, sem `Buffer.concat` do arquivo. Diretórios reais são validados para recusar *symlinks*/*junctions*. Em erro, *multipart* incompleto ou aborto, remove-se somente o caminho criado pela tentativa.

| Contrato | Campos | Bytes/campo | Partes | Corpo máximo |
| --- | ---: | ---: | ---: | --- |
| Imagem/editorial | 24 | 262144 | 25 | maior limite de arquivo + 1 MiB |
| Arquivo de mídia | 12 | 16384 | 13 | limite configurado + 256 KiB |
| Referência | 2 | 16384 | 3 | 10 MiB + 64 KiB |

Um arquivo por requisição; nomes de campo até 100 caracteres; campos duplicados são recusados. O campo `imagem` aceita JPEG/PNG/WebP/GIF até 10 MiB; o campo `arquivo` de imagem aceita JPEG/PNG/WebP até `UPLOAD_MAX_IMAGE_BYTES` (padrão 5 MiB); documentos de mídia, PDF até `UPLOAD_MAX_DOCUMENT_BYTES` (padrão 10 MiB); referências, PDF/DOC/DOCX/ODT/TXT/MD até 10 MiB. TXT/MD são validados como UTF-8 sem NUL.

As assinaturas verificam apenas marcadores iniciais (ZIP para DOCX/ODT sem inspecionar o pacote; OLE para DOC sem verificar macros). **Assinatura válida não comprova ausência de malware**; não há antivírus nem transformação de arquivos. Exclusão, quarentena e recuperação: [Mídias](MIDIAS.md).

## Contas de banco e Docker

- `portal_api`: login sem SUPERUSER/CREATEDB/CREATEROLE/REPLICATION; USAGE no schema; CRUD em tabelas; USAGE/SELECT em sequências criadas pelo migrador.
- `portal_migrator`: login sem os privilégios administrativos acima; CREATE no schema `public` (e, para métricas, CREATE no banco); proprietário dos objetos que suas migrations criam.
- `POSTGRES_USER` é apenas a conta administrativa de inicialização: não é usada na `DATABASE_URL` da API nem como *fallback*.
- `API_DB_PASSWORD` e `MIGRATION_DB_PASSWORD` são obrigatórias e distintas da senha administrativa. O serviço `migrate` recebe **apenas** `MIGRATION_DATABASE_URL`, executa `node scripts/migrate-deploy.js` (Prisma `migrate deploy` com `prisma.migrate.config.js`), revoga os privilégios da API sobre `_prisma_migrations` e termina. A API só inicia após o sucesso e **não executa migrações**.
- O script `infra/postgres/10-roles.sh` cria os dois papéis apenas em **volume novo**.

### Instalações existentes: transição de papéis

Procedimento de DBA; o script de inicialização **não roda** em volumes existentes e **não se deve remover ou recriar volumes** para forçá-lo.

1. Backup e ensaio de restauração em ambiente descartável; identificar a trilha aplicada e os proprietários dos objetos.
2. Criar os dois papéis com senhas exclusivas em canal privado. Revogar CREATE de PUBLIC no schema; conceder USAGE à API e USAGE/CREATE ao migrador.
3. Revisar a transferência de propriedade **apenas dos objetos da aplicação** (incluindo a tabela de histórico Prisma, tabelas, tipos e sequências) para o migrador. Não use `REASSIGN OWNED` indiscriminadamente em banco compartilhado.
4. Conceder SELECT/INSERT/UPDATE/DELETE nas tabelas da aplicação e USAGE/SELECT nas sequências à API; aplicar `ALTER DEFAULT PRIVILEGES` para cada papel que continuará criando objetos. Não torne a API membro do migrador nem dona de banco/schema/tabelas.
5. Validar CRUD e a recusa de DDL em um clone descartável. Atualizar a `DATABASE_URL` da API e fornecer `MIGRATION_DATABASE_URL` somente ao *job* de migração.
6. Conferir a propriedade do volume de uploads; se necessário, o operador ajusta **somente a pasta de dados** para UID/GID 1000 após backup, sem `chmod` amplo do código.

O teste opt-in `test/securityPrivileges.integration.test.js` exige um PostgreSQL descartável com banco terminado em `_test`, os dois papéis, `SECURITY_API_DATABASE_URL`, `SECURITY_MIGRATION_DATABASE_URL` e `SECURITY_TEST_DATABASE_EXCLUSIVE=1`; sem eles é ignorado e **não** é evidência de privilégios validados.

### Privilégios de `audit_log`

`backend/scripts/sql/permissoes_auditoria.sql` define uma política idempotente em que `portal_api` mantém SELECT e INSERT em `public.audit_log`, sem UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ou *grant option*. Foi validada apenas em PostgreSQL descartável e **não está conectada** ao Compose, ao *bootstrap* nem ao *wrapper* de migração; sua aplicação no ambiente real depende de procedimento autorizado.

## Limites de escrita administrativa

**Estado:** implementada no código; homologação em PostgreSQL 17 e Nginx **pendente** (ver [Planejamento](../../docs/PLANEJAMENTO.md#funcionalidades-em-validação)). Evidências e ressalvas no relatório [Evidências de limites administrativos](../../reports/homologacao_sec_1.md), preservado integralmente.

### Quotas

`quotaAdministrativaService.js` mantém estado em `quotas_administrativas`, com transações curtas, locks *advisory* ordenados e `clock_timestamp()`. Não há *fallback* ilimitado em memória: se o PostgreSQL falha, a API retorna **503 `QUOTA_UNAVAILABLE`** (recusa anterior à escrita). Excesso retorna **429 `ADMIN_RATE_...`** com `Retry-After`. As janelas começam na primeira admissão (não são janela móvel). A quota vem depois de autenticação e autorização e antes do *controller*; um inventário automatizado recusa rotas de escrita sem classe ou exceção explícita.

Classes: conteúdo, publicação, exclusão, contas, senha e upload. Exceções: `POST /auth/login` e `/auth/refresh` (limitadores próprios), `POST /auth/logout` (zona de rede própria), Feedback e métricas públicas (controles próprios), leituras, e CLIs/importadores/seeds/SQL de DBA (fora da API).

| Variável | Padrão |
| --- | ---: |
| `SEC_CONTEUDO_MINUTO` / `SEC_CONTEUDO_HORA` | 60 / 600 |
| `SEC_PUBLICACAO_MINUTO` / `SEC_PUBLICACAO_HORA` | 30 / 120 |
| `SEC_EXCLUSAO_MINUTO` / `SEC_EXCLUSAO_DIA` | 20 / 100 |
| `SEC_CONTAS_MINUTO` / `SEC_CONTAS_HORA` | 10 / 30 |
| `SEC_SENHA_MINUTO` / `SEC_SENHA_HORA` | 5 / 30 |
| `SEC_SENHA_FALHAS` | 5 |
| `SEC_SENHA_ESPERA` / `SEC_SENHA_ESPERA_MAX` | 30 / 900 s |
| `SEC_UPLOAD_MINUTO` / `SEC_UPLOAD_HORA` | 10 / 100 |
| `SEC_UPLOAD_BYTES_HORA` / `SEC_UPLOAD_GLOBAL_BYTES_HORA` | 200 MiB / 2 GiB |
| `SEC_UPLOAD_CONCORRENCIA` / `SEC_UPLOAD_GLOBAL_CONCORRENCIA` | 2 / 8 |
| `SEC_UPLOAD_DISCO_LIVRE` | 256 MiB |
| `SEC_RECIBO_HORAS` | 24 (máximo 168) |

São inteiros positivos, validados na inicialização em `config/limitesAdministrativos.js` (a espera inicial não pode superar a máxima; limites individuais não podem superar os globais). Os valores são de homologação, **não** política definitiva de produção.

Senha: a quinta falha inicia espera de 30 s, depois 60, 120... até 900 s; trocar de sessão ou rede não contorna a conta; o estado expira após 24 h. Upload: reserva conservadora do teto do corpo aceito **antes** da leitura, não devolvida mesmo em falha.

### Recibos de idempotência

O cliente envia `Idempotency-Key` no formato `<timestamp Unix em ms>.<UUID>`. Cobertura: `POST` administrativo e `PATCH` com arquivo; `PATCH` comum, `DELETE`, senha e autenticação não ganham idempotência nova. O recibo (`recibos_administrativos`) vincula usuário, método, operação canônica, corpo validado e identidade do arquivo; mesma chave com conteúdo diferente retorna 409. Negócio, auditoria e resposta são confirmados no mesmo *commit*; recibo confirmado devolve a resposta original sem repetir o *controller* (cabeçalho `Idempotency-Replayed`). Clientes legados sem chave continuam aceitos, **sem promessa de idempotência**. Os recibos podem conter dados pessoais e precisam de retenção e acesso aprovados.

### Migration, privilégios e retenção

Migration aditiva `20261205120000_sec_1_quotas_recibos` (tabelas `quotas_administrativas` e `recibos_administrativos`). `portal_api` recebe SELECT/INSERT/UPDATE em quotas e SELECT/INSERT em recibos, sem DELETE, TRUNCATE, DDL ou UPDATE de recibos. `backend/scripts/sql/permissoes_sec_1.sql` reaplica os *grants* estreitos e recusa privilégios excessivos; `backend/scripts/sql/retencao_sec_1.sql` remove até 500 quotas e 500 recibos expirados por execução. **Nenhum agendamento foi ativado**; antes de qualquer execução: autorização, conferência de destino, backup e privilégios.

## Validação

Testes sem banco usam *mocks* e pastas temporárias. Integrações exigem banco exclusivo ([Qualidade](../../docs/QUALIDADE.md)). O `validate-auth-proxy.js` exercita Nginx real em configuração temporária (`nginx -t`, 429, XFF forjado, quotas e `docker compose config` sem porta de API).

## Limitações conhecidas

- Limitadores por processo: múltiplas réplicas exigem armazenamento compartilhado ou limitação no gateway.
- Sem CSP/CORP globais, HSTS no repositório, antivírus ou MFA.
- Banco e sistema de arquivos não são atômicos; falhas de limpeza exigem recuperação operacional ([Mídias](MIDIAS.md)).
- Pendentes de decisão da equipe: cookies HttpOnly, permissões editoriais adicionais, reconciliação das trilhas de migrations e política de retenção de auditoria.
- A proteção administrativa limita abuso nos caminhos descritos; **não** declara proteção universal contra *bots* ou *spam*.
