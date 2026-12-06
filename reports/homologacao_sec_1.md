# SEC-1 — Implementação e evidências de proteção contra abuso

Portal do Patrimônio Cultural de Guarulhos · 05/12/2026.

**Situação:** implementação entregue no checkout, com validação local e homologação de infraestrutura pendente. Não declarar SEC-1 homologada em PostgreSQL ou pronta para ativação em produção.

**Base:** `development/backend`, `50410fce8728812398658f1827a929867c2c2b06`, igual à referência local `origin/development/backend`, sem fetch. O único arquivo inicialmente não versionado era `reports/diagnostico_sec_0_consolidado.md`; seu conteúdo foi preservado e lido integralmente. Não houve commit, push ou deploy.

**Autorização de banco:** o solicitante respondeu: “Não; registrar a homologação PostgreSQL como pendente”. Não houve conexão ao banco habitual, criação de banco, aplicação de migration, grants ou retenção. Nenhuma configuração privada foi lida. Os testes usaram ambiente sintético, dotenv apontado para caminho inexistente e variáveis de integração não fornecidas. Executável: `.cache/d4_final/node24/node.exe`, versão **24.22.1**. Evidências e temporários desta execução estão em `.cache/sec_1/`, ignorada pelo Git.

## 1. Matriz de operações

Todas as rotas abaixo mantêm autenticação e autorização de perfil existentes. A quota vem depois delas e antes do controller; verificações de objeto e locks de negócio continuam nos serviços. O inventário automatizado recusa rotas de escrita sem classe ou exceção explícita.

| Operação / caminho relativo a `/api` | Proteções acrescentadas |
|---|---|
| `POST /admin/patrimonios`, `PATCH /admin/patrimonios/:id` | Classe conteúdo; inclui detalhes, acordeões, região, categorias, visitação e raio de proteção. Recibo na criação quando enviada chave. |
| `POST/PATCH /admin/regioes[/:id]` | Conteúdo, depois da autorização ADMIN; cobre ativação/inativação no PATCH. Recibo na criação com chave. |
| `POST /admin/patrimonios/:id/fatos` e `/ligacoes`; `PATCH .../:itemId` e `.../ordem` | Conteúdo, incluindo reordenação. Recibo nas criações com chave. |
| `DELETE .../fatos/:itemId` e `.../ligacoes/:itemId` | Exclusão, inclusive quando o EDITOR já tem permissão sobre rascunho. |
| `POST/PATCH /admin/exposicoes[/:id]`, `/admin/novidades[/:id]` | Conteúdo; upload adicional quando multipart; publicação adicional para PUBLICADO/ARQUIVADO e alterações explícitas de status em PATCH. Criar rascunho não consome publicação. Notícias e eventos usam o mesmo recurso de novidades. |
| `PATCH .../:id/publicar` e `.../:id/arquivar`, nos três recursos editoriais | Publicação, depois de ADMIN. |
| `DELETE /admin/exposicoes/:id`, `/admin/novidades/:id` | Exclusão, depois de ADMIN; quarentena existente preservada. |
| `POST /admin/patrimonios/:id/imagens` | Conteúdo + upload. Abrange montagem principal, alias do router legado, campos `imagem` e `arquivo`. Recibo com hash dos bytes/metadados quando há chave. |
| `PATCH/DELETE /admin/patrimonios/:id/imagens/:imagemId` e `/admin/patrimonios/imagens/:imagemId` | Conteúdo/exclusão; cobre metadados e imagem principal. |
| `POST /admin/patrimonios/:id/documentos`, `/referencias` | Conteúdo + upload se multipart; referências JSON com link consomem conteúdo. Recibo quando há chave. |
| `PATCH/DELETE .../:id/documentos/:documentoId`, `.../:id/referencias/:referenciaId` | Conteúdo/exclusão, preservando políticas existentes de objeto. |
| `POST /admins`, `PATCH /admins/:id`, `PATCH /admins/:id/status` | Contas; recibo na criação com chave. Proteção do último ADMIN e revogações existentes preservadas. |
| `PATCH /auth/senha` | Quota de admissão antes de bcrypt + contador persistente de falhas por usuário e sessão + espera progressiva. |
| `POST /auth/login`, `/auth/refresh` | Exceções à quota administrativa: mantidos os limitadores existentes, inclusive bloqueio global persistente de login por conta. |
| `POST /auth/logout` | Exceção: zona de rede própria, sem compartilhar o orçamento de escrita. |
| Feedback público | Controles de origem, transporte, tamanho, quotas e idempotência existentes preservados. Nenhum descarte por texto igual. |
| Métricas públicas | Controles existentes preservados; DELETE de retirada do cookie excluído das chaves de ingestão/conexões no Nginx. |
| Leituras, mídia, catálogo, mapa, galerias e paginação | Sem quota administrativa de escrita. Nginx mantém orçamento geral e recebe limites específicos de mídia e feedback administrativo. |
| CLI, importadores, seeds, recuperação, retenção e SQL de DBA | Exceções operacionais: não são requisições de usuário à API. Continuam sujeitos à autorização e aos procedimentos próprios; não foram executados ou alterados para introduzir bypass HTTP. |

Não foram inventadas rotas de exclusão de patrimônio/região/usuário nem moderação de Feedback.

## 2. Quotas e configuração

`quotaAdministrativaService.js` mantém estado em `quotas_administrativas`. Transações curtas, locks advisory ordenados e `clock_timestamp()` serializam admissões; as transações são independentes das escritas de negócio e dos recibos. Não há fallback ilimitado em memória quando o PostgreSQL falha: a API retorna **503 QUOTA_UNAVAILABLE**, marcando a recusa anterior à escrita. Recusas de quota retornam **429 ADMIN_RATE_LIMITED**, `Retry-After` positivo e envelope habitual. Cabeçalhos `X-Operation-Class` e `X-Execution-State` auxiliam a UX e são expostos pelo CORS.

As janelas são iniciadas na primeira admissão, não constituem algoritmo de janela móvel. Há possível concentração de admissões na fronteira entre janelas. Uma recusa não prolonga automaticamente a janela. Contas não compartilham contadores de usuário, mas continuam sujeitas à proteção da rede e ao orçamento global de uploads.

| Variável | Default de homologação |
|---|---:|
| `SEC_CONTEUDO_MINUTO`, `SEC_CONTEUDO_HORA` | 60 / 600 |
| `SEC_PUBLICACAO_MINUTO`, `SEC_PUBLICACAO_HORA` | 30 / 120 |
| `SEC_EXCLUSAO_MINUTO`, `SEC_EXCLUSAO_DIA` | 20 / 100 |
| `SEC_CONTAS_MINUTO`, `SEC_CONTAS_HORA` | 10 / 30 |
| `SEC_SENHA_MINUTO`, `SEC_SENHA_HORA` | 5 / 30 |
| `SEC_SENHA_FALHAS` | 5 |
| `SEC_SENHA_ESPERA`, `SEC_SENHA_ESPERA_MAX` | 30 / 900 segundos |
| `SEC_UPLOAD_MINUTO`, `SEC_UPLOAD_HORA` | 10 / 100 |
| `SEC_UPLOAD_BYTES_HORA` | 209715200 bytes (200 MiB) |
| `SEC_UPLOAD_GLOBAL_BYTES_HORA` | 2147483648 bytes (2 GiB) |
| `SEC_UPLOAD_CONCORRENCIA`, `SEC_UPLOAD_GLOBAL_CONCORRENCIA` | 2 / 8 |
| `SEC_UPLOAD_DISCO_LIVRE` | 268435456 bytes (256 MiB) |
| `SEC_RECIBO_HORAS` | 24; máximo configurável de 168 |

As variáveis são números inteiros positivos, com tetos e relações validados na inicialização em `limitesAdministrativos.js`. Espera inicial não pode superar a máxima; limites individuais de volume/concorrência não podem superar os globais. Valores de referência vieram da SEC-0C; os tetos adicionais são escolhas conservadoras para ensaio. Não são política definitiva de produção.

Senha: uma verificação por usuário pode ficar em andamento por até 60 segundos de reserva. A quinta falha inicia espera de 30 segundos, depois 60, 120 etc., limitada a 900. Trocar de sessão/rede não contorna a conta. O resultado do bcrypt é contabilizado em transação independente antes de lançar erro ou alterar a senha. Revisões evitam apagar falhas posteriores com sucesso antigo. Estado de falhas expira após 24 horas da admissão; não há desbloqueio por e-mail/IP, MFA ou revogação adicional por erro de senha. O callback de resultado permite futura integração da SEC-2, sem criar eventos/outbox nesta etapa.

Uploads: reserva conservadora do **teto do corpo aceito pelo contrato**, incluindo overhead, antes da leitura. A reserva de volume não é devolvida, mesmo se houver falha; isso limita também tentativas inválidas, ao custo de reduzir o número efetivo de arquivos pequenos por hora. `Content-Length` não determina a reserva. A contagem dos chunks continua a impor o teto real, e SHA-256 é calculado durante a gravação. Há verificação de espaço livre, prazo de recepção de 90 segundos e leases de concorrência de 180 segundos. A liberação ocorre ao concluir resposta/trabalho interrompido; falha na liberação mantém a reserva até expirar. Não houve mudança nos tetos por arquivo: imagem legada 10 MiB; campo `arquivo` de imagem conserva a configuração existente; documentos/referências conservam os respectivos contratos. Quarentena, assinaturas binárias e arquivos privados permanecem. Não há cota total de acervo nem garantia de capacidade física multihost; o limiar de disco complementa, mas não substitui, monitoramento/planejamento institucional.

## 3. Recibos e resultado incerto

Clientes passam `Idempotency-Key` no formato `<timestamp Unix em milissegundos>.<UUID>`. O frontend gera e mantém a chave; o backend aceita clientes legados sem ela, **sem prometer idempotência nesses envios**. Cobertura: POST administrativo e PATCH que inclui arquivo. PATCH comum, DELETE, senha e autenticação não recebem promessa de idempotência nova.

O recibo vincula usuário, método, operação canônica, corpo validado e hash/identidade do arquivo. Corpo é canonicalizado, inclusive datas. Caminhos são normalizados para aliases, caixa e barra final. Mesmo escopo/chave com conteúdo diferente recebe 409. A chave só é admitida dentro do prazo configurado e tolerância de até 60 segundos à frente do relógio do banco. Expirar/apagar o recibo não torna a chave antiga reutilizável.

`reciboAdministrativoService.js` envolve negócio, auditoria e resposta no mesmo commit. `transacaoRecibo.js` direciona o cliente Prisma ao contexto da requisição e mantém savepoints para retries de unicidade já existentes. A resposta HTTP só é enviada após confirmação. Recibo confirmado retorna a resposta original sem repetir o controller. Arquivo recebido em replay é descartado; limpeza da imagem antiga em substituição espera o commit. Se a confirmação do commit falhar, o upload novo é preservado para não apagar arquivo potencialmente referenciado; eventual órfão exige reconciliação operacional. Banco e filesystem não se tornam atomicamente transacionais.

O HMAC do conteúdo utiliza o segredo de segurança já existente; senhas/tokens/corpos não são guardados no storage do navegador. Recibos no banco contêm a resposta administrativa, potencialmente com dados pessoais/conteúdo privado, e precisam da retenção/acesso aprovados. Rotacionar o segredo durante a vida dos recibos pode produzir conflitos de hash; não é bypass para repetir a escrita.

## 4. Frontend e Nginx

`escritaAdministrativa.js` centraliza trava de envio por sessão/operação, recibos, tratamento de 429 e classificação de resultado incerto. Não reenvia escritas automaticamente. A renovação existente continua podendo repetir exclusivamente a requisição rejeitada por token expirado antes do negócio; 401 e 403 mantêm os tratamentos anteriores.

Há espera por classe, mensagens acessíveis, botões de operação bloqueados e liberação por timer com cleanup. Campos e cancelamento continuam disponíveis quando a requisição terminou. PatrimonioEditor, AdminPatrimonios e OrganizacaoEditorial ganharam refs síncronas; AdminSenha e os editores recentes mantêm suas travas. Após incerteza, o reenvio manual do mesmo conteúdo conserva a chave. Dados diferentes, ou conflito de recibo informado pelo servidor, exigem confirmação explícita de que o usuário conferiu o resultado antes de iniciar outro envio. Essa confirmação inicia uma nova operação; não estende a garantia do recibo anterior. Storage indisponível impede preparação segura de criação/upload.

Nginx: escrita recebe 120 requisições/minuto por IP, burst 30, só para métodos de escrita; mídia usa 60/s, burst 300; feedback administrativo usa 10/s, burst 60; logout tem zona própria de 10/s, burst 100. Valores são configuração versionada de homologação. Locations `^~` de `/uploads/`, `/api/uploads/` e feedback administrativo são explícitas. Orçamentos anteriores de Feedback, login e métricas foram conservados; somente opt-out é excluído de ingestão. As zonas de métricas têm sufixo `_sec1`, pois reutilizar uma zona com expressão de chave diferente pode impedir reload. O primeiro carregamento cria contadores novos; isso não confere persistência nem compartilhamento entre proxies independentes. Não houve alteração de proxies confiáveis, CSP ou HSTS.

Medidas passivas no Feedback foram avaliadas: não se adicionou honeypot ou tempo mínimo de preenchimento sem evidência de spam e ensaio de autofill/leitores de tela. Textos iguais podem ser legítimos. Permanecem as proteções atuais; nenhum CAPTCHA ou serviço externo foi introduzido.

## 5. Migration, privilégios e manutenção

Migration exclusivamente aditiva: `backend/prisma/migrations/20261205120000_sec_1_quotas_recibos/migration.sql`. Cria `quotas_administrativas` e `recibos_administrativos`, PKs e índices de expiração. Os modelos foram acrescentados ao schema Prisma; migrations históricas não foram alteradas.

| Papel | Acesso nos novos objetos |
|---|---|
| `portal_api` | SELECT/INSERT/UPDATE em quotas; SELECT/INSERT em recibos. Sem DELETE, TRUNCATE, DDL ou UPDATE de recibos. |
| PUBLIC | Nenhum grant nos dois objetos. |
| Manutenção autorizada | SELECT/DELETE somente nos dois objetos, se for provisionado papel dedicado; não usar credenciais da API para retenção. |
| Migrador/DBA | DDL e aplicação conferida dos privilégios. |

A migration revoga os grants herdados dos default privileges diretamente nos novos objetos, se `portal_api` já existir. `backend/scripts/sql/permissoes_sec_1.sql` permite reaplicar os grants estreitos e recusa privilégios excessivos efetivos, ownership/membership e UPDATE de recibos por coluna. Memberships ou privilégios provenientes de outros papéis exigem revisão; revogar apenas o grant direto não os elimina. Não houve ampliação genérica de `portal_api`.

`backend/scripts/sql/retencao_sec_1.sql` remove até 500 quotas e 500 recibos expirados por execução, com timeouts e `SKIP LOCKED`. Estado de quota tem expiração física de dois dias após atividade; janelas, falhas e leases vencem logicamente antes disso. Nenhum agendamento foi ativado. Antes de qualquer execução: autorização, identidade/destino/exclusividade, backup/procedimento de recuperação e privilégios conferidos. Primeiro schema/grants, depois código; código sem tabelas deve recusar escrita. Rollback de aplicação preserva novas tabelas e recibos.

## 6. Testes e checkpoints

Foi executada **uma única suíte completa por camada**, após direcionados. Falhas encontradas foram corrigidas com reexecuções direcionadas, sem nova suíte completa.

| Verificação | Resultado observado |
|---|---|
| Backend direcionado inicial | 141 aprovados, zero falhas. Inclui controles públicos, senha, conteúdo, upload e novos serviços. |
| Frontend direcionado inicial | 123 aprovados, zero falhas. |
| Backend completo | 588 testes: 554 aprovados, 1 falha, 33 skips condicionais de integração. A falha era a lista explícita de migrations em R1, que ainda não incluía a adição SEC-1. |
| Correção R1 e regressões de conteúdo/rotas | 18 aprovados, zero falhas; lista passou a incluir só a nova migration, preservando hash C2 e demais verificações. |
| Upload chunked adicional + rotas | 3 aprovados, zero falhas; teste de upload acrescentado depois do início da suíte completa. |
| Frontend completo (`maxWorkers=2`) | 1097 testes: 1096 aprovados, 1 falha. O teste de criação de usuário precisava disponibilizar SubtleCrypto real no jsdom e aguardar o novo preparo assíncrono. |
| Correção frontend: força de senha, autenticação e escrita administrativa | 42 aprovados, zero falhas; expectativas de conteúdo e permissões preservadas. |
| Lint backend/frontend | Aprovados; conferência final registrada nos logs. |
| Build frontend | Aprovado, saída em `.cache/sec_1/dist/`; aviso de chunks maiores que 500 kB. Não houve otimização PERF-1. |
| Prisma validate / generate | Aprovados. Nenhuma migration aplicada ou consulta ao banco. |
| `git diff --check` | Aprovado. |
| PostgreSQL 17 / grants / persistência multiprocesso | **Não executados**, conforme resposta do solicitante. |
| Nginx isolado (`nginx -t` e HTTP/reload) | **Não executado**: Nginx/Docker não disponíveis no PATH. Houve somente leitura e teste estático da configuração. |

Checkpoint consolidado local: **frontend 1097 casos cobertos com a falha retestada e corrigida; backend 556 casos aprovados ao combinar execução completa, correção R1 e o caso adicional de upload, com 33 skips pendentes**. Isso não representa uma nova execução integral verde. Os 673 aprovados/um skip informados anteriormente não são diretamente comparáveis a esta execução sem banco: testes de integração condicionais deixam de expandir seus cenários. Não foram removidos testes para reduzir o total nem tratados skips como aprovação.

Os testes novos exercitam N/N+1, Retry-After, isolamento de contas/classes, concorrência e recriação de instâncias **simuladas**, rollback, indisponibilidade, falhas de senha, volume/concor­rência/expiração de upload, recibos, conflito, commit incerto, inventário de rotas, 429 preservando formulário, prevenção de duplicidade e timers. `sec1Upload.test.js` envia multipart chunked sem Content-Length, confere hash e limpeza de excesso. O teste de SQL usa simulação transacional: não comprova SQL, locks, grants ou crash recovery reais no PostgreSQL.

Logs principais: `.cache/sec_1/backend_completo.log`, `frontend_completo.log`, `backend_r1_test_js.log`, `backend_sec1Upload_test_js.log`, `frontend_ForcaSenha_test_jsx.log`, `lint_backend.log`, `lint_frontend.log`, `prisma_validate.log`, `prisma_generate.log`, `build_frontend.log` e logs direcionados restantes. Atributos/cabeçalhos de erro novos são exercitados sem infraestrutura pública.

## 7. Arquivos alterados e criados

- Banco/operação: `backend/prisma/schema.prisma`, migration SEC-1, `backend/scripts/sql/permissoes_sec_1.sql`, `retencao_sec_1.sql`.
- Núcleo novo: `backend/src/config/limitesAdministrativos.js`; serviços `quotaAdministrativaService.js` e `reciboAdministrativoService.js`; middlewares `quotaAdministrativa.js` e `reciboAdministrativo.js`; `routes/routerAdministrativo.js`; `utils/transacaoRecibo.js`.
- Integração backend: `app.js`, `config/prisma.js`, `controllers/authController.js`, `services/authService.js`, `middlewares/authenticate.js`, `authorize.js`, `errorHandler.js`, `multipart.js`, `utils/arquivoUpload.js`; rotas `adminRoute`, `adminPatrimonioRoute`, `adminExposicaoRoute`, `adminNovidadeRoute`, `adminImageRoute`, `adminReferenciaRoute`, `patrimonioEditorialRoute`, `regiaoRoute`, `authRoute`.
- Frontend novo: `services/escritaAdministrativa.js`, `hooks/useLimiteAdministrativo.js`, `features/admin/components/AvisoLimite.jsx`.
- Frontend integrado: `services/api.js`, `adminApi.js`, `regioesApi.js`, `utils/erros.js`; componentes `AdminLayout`, `AdminConteudo`, `AdminLigacoes`, `PatrimonioEditor`, `OrganizacaoEditorial`, `ConteudoEditor`, `RegiaoEditor`, `UsuarioEditor`; páginas `AdminPatrimonios`, `AdminUsuarios`, `AdminSenha`.
- Infraestrutura versionada: `infra/nginx.conf`.
- Testes novos: `backend/test/sec1.test.js`, `sec1Rotas.test.js`, `sec1Upload.test.js`, `quotaAdministrativaFixture.js`; `frontend/test/escritaAdministrativa.test.jsx`.
- Fixtures legadas adaptadas, mantendo asserções: testes backend `admin`, `adminManagement`, `adminPatrimonio`, `authPassword`, `authPassword.origem`, `conteudo`, `d1aMidia`, `logs`, `midiaArquivos`, `patrimonio`, `referencia`, `uploadInfra`. Ajuste da lista em `r1.test.js`; frontend `setup.js` e `ForcaSenha.test.jsx`.
- Entrega: este relatório. CSS, dependências, locks, workflows, assets históricos, Footer, Contato, SobreEquipe, Feedback e lógica pública de métricas/mapa não foram modificados.

## 8. Pendências de homologação e decisão

1. PostgreSQL 17 autorizado e exclusivo: executar migration/grants, ensaiar N/N+1 concorrente em duas APIs/processos, reinício real, falha de armazenamento/commit, isolamento de papéis, retenção concorrente e atomicidade negócio/auditoria/recibo. Não ativar com base nos mocks.
2. Nginx isolado: `nginx -t`, precedência real das locations, NAT, logout/opt-out sob saturação e reload com zonas novas. Confirmar capacidade dos proxies sem modificar a topologia por inferência.
3. Operação institucional: aprovar números, capacidade de disco, monitoramento, frequência/papel da retenção, retenção de respostas pessoais e reconciliação de uploads após commit incerto. Os leases dependem dos prazos de operação descritos; precisam de ensaio sob carga.
4. Navegador real: ensaio de uploads grandes, falhas de conexão, recuperação manual, armazenamento indisponível e tecnologia assistiva. Os testes frontend são jsdom, não ensaio visual ou de leitor de tela real.
5. Recuperação administrativa, notificações/outbox/e-mails, MFA, CSP/HSTS e otimizações gerais permanecem nas etapas posteriores. Não foram antecipadas.

Esta implementação limita abuso nos caminhos descritos; não declara proteção universal contra bots ou spam.
