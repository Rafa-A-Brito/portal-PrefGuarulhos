# Métricas e Dashboard

Dois conjuntos independentes: o **Dashboard administrativo** (indicadores do acervo, sempre disponível a `ADMIN`/`EDITOR`) e as **métricas de visualizações qualificadas**, cuja coleta e consulta são **desligadas por padrão** e dependem de autorização própria.

## Configuração e estado operacional

- **Padrão versionado:** coleta, consulta e cliente público ficam desligados pelos valores padrão de `METRICAS_COLETA_ATIVA`, `METRICAS_CONSULTA_ATIVA` e `VITE_METRICAS_ATIVAS`. Esses valores não descrevem necessariamente a configuração privada de um ambiente.
- **Integração anteriormente validada:** os registros documentam coleta, consulta, retenção, sonda e proxy exercitados em ambiente descartável, conforme [Evidências de métricas](../../reports/HISTORICO-FEEDBACK.md). São resultados históricos, sem equivalência automática com homologação de produção.
- **Estado atual não verificado:** a configuração efetiva e o funcionamento das métricas nos ambientes atuais não foram consultados nesta revisão. Não se afirma que estejam ligados ou desligados atualmente, nem que exista ativação de produção comprovada.

Estado de evolução: [Planejamento](../../docs/PLANEJAMENTO.md#funcionalidades-em-validação). Favoritos locais e a navegação não dependem da coleta.

## Dashboard administrativo

`GET /api/admin/dashboard` (`ADMIN` ou `EDITOR` ativos). Sem token, token inválido/expirado ou conta inativa: 401. A rota anterior `/api/dashboard` foi removida e retorna 404.

- Resposta `{ success: true, data }`. As contagens consideram **todos os status** (`RASCUNHO`, `PUBLICADO`, `ARQUIVADO`); as consultas públicas continuam restritas a publicados. Publicar ou arquivar altera a visibilidade, não o total do dashboard.
- Campos de `data` no código atual: `total`, `RASCUNHO`, `PUBLICADO`, `ARQUIVADO`, `porCategoria`, `porBairro`, `porSituacao`, `porRegiao`, `semRegiao`, `legados` (`total`, `arquivados`, `itens` com identidade canônica) e `meta` (`baseContagem: "TODOS_OS_STATUS"`, `categoria: "PRINCIPAL"`, `publicados`).
- `porCategoria` usa a **categoria principal** (a secundária informa vínculos adicionais sem somar ao total); inclui categorias com zero. Percentuais, quando exibidos, usam o total como denominador.
- `porBairro`: agrupamento após *trim*, ordenado por nome (`pt-BR`); bairro vazio ou patrimônio sem localização entram uma única vez em "Não informado".
- `porRegiao` usa `regiaoId` (inclusive regiões inativas vinculadas); `semRegiao` é separado e nunca uma região fictícia.
- Todas as consultas rodam em transação `RepeatableRead` somente leitura: indicadores não misturam *snapshots* diferentes durante escritas concorrentes.


Interface: página `/admin` ([Arquitetura do frontend](../../frontend/docs/ARQUITETURA.md)). Gráficos com Recharts.

## Métricas de visualizações

### Qualificação no cliente

O cliente exige participação aceita, ficha elegível com UUID válido e dois segundos acumulados com a página visível. Tempo em segundo plano não conta. A virada do dia exige nova qualificação; eventos do dia anterior não são reenviados. O sinal de privacidade GPC desativa a participação. A preferência é local ao navegador e pode permanecer somente em memória quando o armazenamento está bloqueado. Esses controles não identificam pessoas nem comprovam atenção humana; a API deduplica por credencial, patrimônio e dia.

### Configuração

| Variável | Padrão | Observação |
| --- | --- | --- |
| `METRICAS_COLETA_ATIVA` | `false` | Aceita somente `true`/`false` |
| `METRICAS_CONSULTA_ATIVA` | `false` | Independente da coleta |
| `METRICAS_ORIGEM` | — | Origem exata, sem caminho/credenciais; obrigatória com coleta ativa |
| `METRICAS_COOKIE_MODO` | — | `https` (cookie `__Host-portal_metricas`, `Secure`) ou `http-local` (somente *loopback* e fora de produção; cookie `portal_metricas_local`) |
| `METRICAS_CHAVES_JSON` | — | Array de 1–4 objetos `{id, desde, segredo}` (`desde` = dia de São Paulo; `segredo` hexadecimal de 32 bytes); não reutilizar `JWT_SECRET` |
| `VITE_METRICAS_ATIVAS` | `false` | Habilita o cliente público; somente em homologação autorizada |

Com a coleta desligada, a configuração não exige nem interpreta segredos de métricas. Nunca coloque segredos em `VITE_*`, no Git ou em URLs.

### Contratos HTTP

- `POST /api/metricas/visualizacoes/sessao` (emite o cookie diário), `DELETE /api/metricas/visualizacoes/sessao` (expira o cookie, inclusive com coleta desligada; não remove agregados) e `POST /api/metricas/visualizacoes` (registra uma visualização; 204 somente após *commit*; novo e repetido são indistinguíveis).
- Exigem `Origin` exata, `Host` coerente e o cabeçalho `X-Portal-Metricas: 1`. Não usam JWT. O cookie é `HttpOnly`, `SameSite=Lax`, com expiração na virada do dia de São Paulo. A deduplicação é por credencial/UUID/dia (**não por pessoa**). O servidor não aceita data, quantidade, região ou status vindos do cliente. Parser de 2 KB, antes do parser JSON geral.
- `GET /api/admin/dashboard/metricas` (`ADMIN`/`EDITOR`): com a consulta desligada devolve `{ disponivel: false, motivo: "DESATIVADA" }`. Ligada: período inclusivo de até 366 dias, sem datas futuras (`inicio`, `fim`), filtros `regiaoId` ou `semRegiao` (exclusivos entre si), `pagina` e `limite` (até 100); totais, ranking, série diária e regiões na região **atual** do cadastro.
- Contagens são *strings* decimais (BigInt serializado). `meta.cobertura` admite `NAO_INSTRUMENTADA` e `SONDAGEM_5_MIN`; `meta.observacao` traz `inicioObservacao`, `inicioColeta` (nulo), `inicioDisponivel`, `ultimaRetencaoEm`, `resumo` e `porDia`. **Antes da instrumentação ou fora da retenção, não infira zero visitas.**

### Papéis do banco

| Papel | Privilégios relevantes |
| --- | --- |
| `portal_migrator` | Proprietário das tabelas; CREATE no schema e no banco (a migration inicial de métricas contém `CREATE SCHEMA`) |
| `portal_api` | Recibos SELECT/INSERT; totais SELECT/INSERT/UPDATE; sondas e controles somente SELECT; sem DELETE nas métricas |
| `portal_metricas_operador` | Recibos/totais SELECT/DELETE; sondas/checkpoints SELECT/INSERT/UPDATE/DELETE; sem acesso a usuários/conteúdo |

O operador é LOGIN, NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOREPLICATION, NOBYPASSRLS e sem associação ao migrador; recebe CONNECT e EXECUTE em `pg_catalog.pg_control_system()` pelo administrador do cluster, e o proprietário aplica `backend/scripts/sql/permissoes_metricas.sql`. O `10-roles.sh` só roda em volume novo; **não recrie volumes** para aplicar privilégios. Para volume existente, o DBA concede `CREATE ON DATABASE <banco_confirmado> TO portal_migrator` e cria o operador em intervenção autorizada, com backup e conferência de cluster. Migrations: `20261026120000_add_visualizacoes_metricas` e `20261027120000_add_operacao_metricas`.

### Retenção — `node scripts/reter_metricas.js`

Executar dentro de `backend/` (ou `/app` no contêiner), com destino confirmado por `METRICAS_OPERACAO_URL`, `METRICAS_OPERACAO_HOST`, `_PORTA`, `_BANCO` e `_CLUSTER` e conexão do papel `portal_metricas_operador` (sem *fallback* para `DATABASE_URL`; parâmetros extras de URL são recusados). Não executa importações nem seeds.

- **Recibos:** excluir dias anteriores a *hoje em São Paulo menos 7 dias* (preserva sete dias encerrados e o dia corrente). **Agregados e sondas:** dias anteriores a hoje menos 13 meses (ajustado ao último dia válido do mês).
- Uma conexão dedicada mantém *advisory lock* `21400,1`; outra execução retorna `EM_EXECUCAO`. Coleta usa lock compartilhado por dia (`21401,YYYYMMDD`), manutenção usa exclusivo, e há barreira curta `21402,1`. *Timeout* de lock 200 ms; *statement timeout* de 3 s.
- Antes de excluir um dia, compara recibos por patrimônio com os totais. **Divergência causa *rollback* e erro: não corrija o agregado nem continue a purga**; abra investigação. Selo durável em `dias_metricas_conferidos`; lotes de até 1.000 por transação; máximo de 200 transações por execução (`PENDENTE` exige nova execução). Nunca edite recibos, totais ou selos manualmente.
- Saída: exit 0 = normal (inclui `DESATIVADA` e `EM_EXECUCAO`); exit 2 = `PENDENTE`/falha observada; exit 1 = falha operacional. Monitore o estado do JSON, não só o código de saída.
- As garantias dependem de **todas** as réplicas usarem o protocolo novo; não misture versões.

### Sonda — `node scripts/observar_metricas.js`

A cada cinco minutos, com `METRICAS_HEALTH_URL` terminando exatamente em `/api/health` (sem credenciais, *query* ou fragmento), passando pelo *proxy* efetivo (por exemplo, `http://frontend/api/health` na rede Compose; isso **não** certifica o TLS externo). Valida configuração, faz `GET` de saúde (*timeout* 2 s, sem redirecionamentos) e confere privilégios de `portal_api`. Grava uma linha por janela UTC de cinco minutos (precedência `FALHA` > `DESATIVADA` > `DISPONIVEL`). Health é *liveness*, não prova de ingestão completa. Janelas sem registro são `DESCONHECIDA`; não preencha sondas atrasadas. `inicio_observacao` não é o início da coleta nem da audiência.

### Agendamento (proposto, **não instalado**)

Exemplos revisáveis em `infra/systemd/`: `portal-metricas-sonda.service/.timer` e `portal-metricas-retencao.service/.timer`. Dois serviços *oneshot* usam `docker exec --env-file` no contêiner backend **já em execução** (nunca `docker compose up`, que poderia iniciar o `migrate`); a sonda roda em `*:0/5` com `Persistent=false`, a retenção diariamente às 03:15 `America/Sao_Paulo` com `Persistent=true`; o `timeout` interno (20 s e 840 s +10 s) evita processos remotos órfãos. `LoadCredential` lê um arquivo 0600 fora do repositório; senhas não entram no `argv`. O acesso ao socket Docker equivale a privilégio elevado no host. Defina dono, canal de alerta e prazo de resposta antes de habilitar; alerte após duas janelas encerradas ausentes ou `FALHA` persistente e se `ultima_retencao_em` estiver ausente ou atrasada mais de 24 h.

### Proxy e limites

`infra/nginx.conf` e `frontend/nginx.conf` têm as mesmas regras: `/api/metricas/` com corpo máximo de 2 KB, leitura do corpo em 5 s, conexão *upstream* em 2 s; `/api/` conserva 12 MB (inclui uploads). O Nginx sobrescreve XFF/`X-Real-IP` pelo *peer* efetivo e remove `Forwarded`. O Express confia **somente** em `172.30.87.2`. A coleta exige `Host` igual ao da origem configurada e `req.secure` coerente com o modo; HTTPS configurado sobre HTTP sem proxy confiável retorna 403. O desenvolvimento HTTP usa `http-local`, com *proxy* do Vite com `changeOrigin:false`; **não** altere o CORS global nem os interceptadores JWT para contornar erro de origem/host.

| Camada | Política inicial |
| --- | --- |
| API, nova emissão de credencial | 120/hora e 60/min por IPv4 ou prefixo IPv6 /64 |
| API, credencial validada | 30 chamadas/min (eventos e sessões reutilizadas) |
| API, rede | 600 chamadas/min; capacidade de 10 mil *buckets*, falha fechada |
| Nginx, *peer* | 10 req/s, *burst* 60 sem espera, 20 conexões |
| Nginx, instância | 100 req/s, *burst* 120 |

Recusas e *retries* também consomem quota. Os limites são proteções operacionais, não contadores de audiência. O `Map` da API é local ao processo (perde estado no reinício); zonas do Nginx são compartilhadas entre *workers* da mesma instância, não entre *hosts*. A terminação HTTPS final **ainda não está definida**.

### Backup e restauração

Mantenha coleta e consulta desligadas durante a restauração; confira destino e cluster, execute a trilha de migrations autorizada, reaplique os *grants* e execute a retenção até `CONCLUIDA`. Recibos e *checkpoints* devem vir do **mesmo backup consistente**; não restaure só agregados/selos de datas diferentes. Não regenere sondas do intervalo de indisponibilidade. Rotação de chaves e expurgo de backups exigem política própria.

### Homologação isolada

`backend/scripts/homologar_metricas.js` (exige `HOMOLOGACAO_METRICAS_EXCLUSIVA=1`) usa exclusivamente o projeto `portal_v214c_test`, porta *loopback* 5438 e `.cache/v214c/`, recusando preparação se já houver estado/volume; fases `preparar`, `validar`, `fixtures`, `iniciar`, `linux`, `navegador`, `navegador-bloqueado`, `falhas`, `operacao`, `banco-indisponivel`, `rebuild` e `encerrar`. `compose.metricas.test.yml` e `infra/postgres/20-metricas-role.sh` existem apenas para o ensaio. O diretório `.cache/v214c/` contém credenciais, perfis e chaves temporárias: **não publique nem use como contexto de *build***. Resultados históricos: [HISTORICO-FEEDBACK](../../reports/HISTORICO-FEEDBACK.md).

## Favoritos

Os favoritos disponíveis ao visitante são **locais** (navegador). Favoritos globais são apenas uma proposta ([Planejamento](../../docs/PLANEJAMENTO.md#propostas-em-avaliação)).
