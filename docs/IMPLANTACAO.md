# Implantação e operação

Procedimentos para executar a pilha com Docker Compose e conferências necessárias antes de qualquer publicação. Este guia **não autoriza** nenhuma operação sobre bancos ou volumes existentes: cada etapa exige confirmação do destino e backup.

Documentos relacionados: [Segurança](../backend/docs/SEGURANCA.md), [Banco de dados](../backend/docs/BANCO-DADOS.md), [Métricas](../backend/docs/METRICAS.md), [Feedback](../backend/docs/FEEDBACK.md).

## Pilha Docker Compose

O arquivo `docker-compose.yml` define:

| Serviço | Função |
| --- | --- |
| `db` | PostgreSQL 17 (`postgres:17-alpine`), com volume `pg_data` |
| `migrate` | Job que aplica as migrations da **trilha padrão** com a conta `portal_migrator` e termina |
| `backend` | API Express, que só inicia depois que o banco está saudável e o job `migrate` termina com sucesso |
| `frontend` | Nginx com o *build* React e *proxy* para `/api/` e `/uploads/` |
| `db_test` (profile `test`) | Banco descartável opcional; para a validação completa prefira o `compose.test.yml` autônomo |

Características relevantes:

- O boot da API **não executa seeds**.
- Portas publicadas apenas em `127.0.0.1` (banco em `POSTGRES_PORT`, padrão 5433; site em `FRONTEND_PORT`, padrão 8090). A porta da API **não** é publicada.
- Rede `proxy` com sub-rede `/29` (`172.30.87.0/29`): o Nginx usa `172.30.87.2` e a API `172.30.87.3`. O Express confia somente no IP do Nginx (`TRUST_PROXY_IPS`). Se alterar a rede, ajuste os três valores em conjunto, incluindo `infra/nginx.conf`.
- Volumes nomeados `pg_data` e `uploads_data` preservam banco e mídias. A API roda como usuário `node` (UID/GID 1000), com sistema de arquivos somente leitura, `/app/uploads` gravável e `/tmp` efêmero.
- Para uso fora do ambiente local é necessária configuração própria de HTTPS, proxy reverso, DNS, firewall e origem permitida (CORS). A terminação HTTPS **não está definida** no repositório; o Nginx versionado atende em HTTP/80.

## Primeira subida (banco novo)

1. Copie `.env.example` para `.env` **na raiz** e substitua todos os *placeholders* por segredos únicos: `POSTGRES_PASSWORD`, `API_DB_PASSWORD`, `MIGRATION_DB_PASSWORD`, `JWT_SECRET` e `AUTH_SECURITY_SECRET`. Cada senha de banco é distinta das demais.
2. Valide, inicialize e confira:

```bash
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

3. O site fica em `http://localhost:8090` e o Nginx encaminha `/api/` e `/uploads/` à API. O acesso direto à API a partir do host não é publicado.
4. Crie o primeiro administrador (ver [Desenvolvimento](DESENVOLVIMENTO.md#primeiro-administrador)):

```bash
docker compose run --rm -e ADMIN_NAME -e ADMIN_EMAIL -e ADMIN_PASSWORD backend npm run admin:create
```

5. Só então considere a carga opcional, seguindo o *dry-run* e o hash revisado descritos em [Curadoria e cargas](../backend/docs/CURADORIA.md).

## Atualização de instalação existente

1. **Backup** do PostgreSQL e dos uploads, com gravações administrativas suspensas, e teste de `pg_restore` em banco descartável (ver [Backup e recuperação](#backup-e-recuperação)).
2. Confirmar o banco de destino e a trilha de migrations realmente aplicada (`_prisma_migrations`). **O job `migrate` aplica automaticamente todas as migrations pendentes da trilha padrão** quando a pilha sobe.
3. Reconstruir imagens e subir somente o necessário, preservando volumes:

```bash
docker compose build backend migrate
docker compose up -d db
docker compose run --rm migrate
docker compose up -d --no-deps backend
```

4. Nunca use `docker compose down -v` no projeto persistente: `-v` remove volumes. Para encerrar mantendo dados, use `docker compose down`.
5. Migrations que alteram o *schema* exigem Prisma Client atualizado (o *build* da imagem o gera) e, no caso das sessões, **novo login de todos os usuários**.

### Transição de papéis em volume existente

O script `infra/postgres/10-roles.sh` só roda em **volume novo**. Para instalações existentes, a criação e a revisão dos papéis `portal_api` e `portal_migrator` (e, quando aplicável, dos papéis operacionais) é um procedimento de DBA descrito em [Segurança](../backend/docs/SEGURANCA.md#instalações-existentes-transição-de-papéis). Não recrie volumes para forçar a execução do script.

## Backup e recuperação

Antes de migration, importação ou carga em ambiente real:

1. Gerar dump em formato custom, informando a conexão por variáveis temporárias (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`):

```bash
pg_dump --format=custom --file=portal.dump
```

2. Copiar também o diretório de uploads (`UPLOAD_ROOT`/volume `uploads_data`) **e a pasta privada de quarentena** (`.quarentena`). O dump não contém arquivos.
3. Fazer a cópia com gravações administrativas suspensas, para manter banco e imagens consistentes.
4. Testar `pg_restore` em banco descartável antes de considerar o backup utilizável. Um dump só é válido para a decisão de deploy depois dessa verificação.
5. Guardar dumps fora do Git e com acesso restrito; `*.dump` e `backups/` já são ignorados pelo `.gitignore`.

## Checklist de pré-implantação

- [ ] Confirmar a versão do código e revisar o *diff* integrado.
- [ ] Confirmar `DATABASE_URL` e o histórico de migrations do destino; gerar e **testar a restauração** do backup do banco e dos uploads.
- [ ] Segredos exclusivos por ambiente, permissões mínimas, HTTPS com proxy e CORS corretos.
- [ ] Restringir a chave do Google Maps por origem e API; usar *Map ID* de produção.
- [ ] Executar lint, build, testes, integrações e testes de autenticação em ambiente isolado ([Qualidade](QUALIDADE.md)).
- [ ] Verificar login, renovação, logout, troca de senha, acesso por perfil, upload, filtros, categorias secundárias e relacionamentos.
- [ ] Confirmar persistência dos volumes e a recuperação operacional.
- [ ] Rever limitadores: parte deles é **em memória, por processo** (múltiplas réplicas exigem proteção compartilhada); limites persistentes dependem do PostgreSQL.
- [ ] Política global de CSP e inspeção de malware em uploads ainda requerem análise específica (ver [Segurança](../backend/docs/SEGURANCA.md#limitações-conhecidas)).
- [ ] Monitoramento, coleta de logs (stdout/stderr em JSON), alertas e plano de reversão definidos.

## Nginx e infraestrutura de apoio

- `infra/nginx.conf` é montado pelo Compose em `/etc/nginx/conf.d/default.conf`; `frontend/nginx.conf` é copiado pela imagem do frontend. Os dois devem permanecer equivalentes.
- Zonas de limitação por rede para login, renovação, API geral, escrita administrativa, mídia, Feedback e métricas; valores e justificativas em [Segurança](../backend/docs/SEGURANCA.md).
- `infra/systemd/` contém **exemplos** de serviços e *timers* para a sonda e a retenção das métricas; não estão instalados nem autorizados ([Métricas](../backend/docs/METRICAS.md)).
- `infra/postgres/` contém os scripts de papéis para volume novo.

## Estado de homologação

A implantação em ambiente real, a terminação HTTPS e a execução dos agendamentos no host final **não são comprovadas** pelos registros disponíveis. O estado de cada funcionalidade está em [Planejamento](PLANEJAMENTO.md); o histórico de homologações isoladas, em [reports/](../reports/README.md).
