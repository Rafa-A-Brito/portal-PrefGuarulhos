# SEC-0C — Diagnóstico de segurança consolidado

Portal do Patrimônio Cultural de Guarulhos · 05/12/2026 · Diagnóstico e planejamento, sem implementação.

**Base:** branch `development/backend`, commit `50410fce8728812398658f1827a929867c2c2b06`, alinhada à referência local `origin/development/backend`. Árvore limpa antes da elaboração. Não houve fetch; isso não certifica o estado remoto atual.

**Pedido:** texto anexado “Execute a SEC-0C — Verificação e consolidação do diagnóstico de segurança”. O arquivo `diagnostico_sec_0_claude.md` foi lido integralmente como evidência e proposta a revisar, não como autorização para executar suas recomendações.

**Checkpoints informados pelo solicitante:** frontend 1092/1092; backend 673 aprovados, zero falhas e um skip preexistente. Não foram reexecutados nem convertidos em evidência de homologação desta etapa.

## 1. Resultado e ordem de implementação

O projeto tem uma base de segurança aproveitável: autorização no servidor, validação de sessão no banco, rotação de refresh com revogação por reuso, auditoria transacional das principais escritas da API, controles de upload e proteção específica de login, feedback e métricas. Os requisitos de **limitação de toda escrita autenticada**, **e-mail de todos os logins ADMIN/EDITOR** e **notificação de todas as alterações administrativas persistidas** ainda não estão integralmente atendidos.

As prioridades para implementação são:

1. **SEC-1:** limites persistidos por usuário e operação, proteção das tentativas de senha atual, cobertura dos caminhos alternativos de escrita e tratamento uniforme de 429 no frontend.
2. **SEC-2:** eventos duráveis de login, alterações e segurança; outbox integrado à auditoria; entregas por destinatário e worker com papel próprio. A resposta HTTP não pode ser a fronteira de durabilidade do login.
3. **SEC-3:** reautenticação centralizada, revogação em mudança de e-mail/perfil, gestão de sessões e recuperação segura diante de bloqueio; MFA conforme política institucional.
4. **SEC-4:** CSP inicialmente em Report-Only, Swagger restrito, URLs e uploads, preservando os contratos existentes.
5. **SEC-5:** TLS/IP real, grants efetivos, monitoramento, retenção, restauração e privacidade. As decisões de infraestrutura desta etapa começam antes da ativação das anteriores.
6. **SEC-6:** homologação integrada em ambiente isolado, incluindo falhas, concorrência, acessibilidade e desempenho em conjunto com a PERF-1 pendente.

Não é necessário abrir outra rodada de diagnósticos SEC-0. As pendências deste documento são decisões de implantação e critérios de aceitação das implementações.

### Correções que mudam o planejamento do relatório original

- `login_accesses` **tenta** registrar cada sucesso, mas `authController.js:34` agenda o trabalho no evento `finish` da resposta; `scheduleAccess` usa `setImmediate`. Uma queda nesse intervalo ou falha posterior pode deixar uma sessão válida sem registro de acesso.
- Há importadores com `auditLog.create` direto e ações fora de `AUDIT_ACTIONS`. Alterar somente `registrarAuditoria` não cobre todos os caminhos operacionais.
- O catálogo tem 38 constantes, mas nem todas correspondem a operações disponíveis: `USER_DELETE`, `PATRIMONIO_DELETE` e `REGIAO_DELETE` são exemplos sem rota correspondente. Cobertura deve ser por operação real e efeitos persistidos, não pelo número 38.
- `/api/admin/feedback` tem `location` própria **sem `limit_req`**; `/api/uploads/*` cai no limite genérico de `/api/`, enquanto `/uploads/*` tem `location` sem limite. Não agrupá-las como se tivessem a mesma proteção.
- Referências aceitam PDF, DOC, DOCX, ODT, TXT e MD. A assinatura ZIP aceita para DOCX/ODT não comprova a estrutura interna nem ausência de malware.
- Uma mudança de configuração do Nginx não equivale necessariamente a reinício: zonas compatíveis podem ser reutilizadas em reload. Isso não as torna persistentes nem compartilhadas entre contêineres independentes. [Guia de desenvolvimento do Nginx](https://nginx.org/en/docs/dev/development_guide.html#shared_memory).
- HSTS não tem modo Report-Only. Esse modo se aplica à CSP. SMTP não oferece entrega exatamente uma vez apenas por usar `Message-ID` estável.
- Não há evidência estática de XSS armazenado nos textos examinados: as telas usam interpolação React. A falta de sanitizador HTML, sozinha, não demonstra vulnerabilidade.

## 2. Matriz de confirmação dos achados do Claude

As referências `arquivo:linha` apontam para o checkout acima. Caminhos de backend originalmente abreviados foram resolvidos com o prefixo `backend/`.

**Classificação:** confirmado = evidência concordante no código; parcialmente confirmado = núcleo correto com ressalva relevante; divergente = conclusão/proposta precisa de correção; já corrigido = resolução demonstrada no checkout; dependente de homologação = estado efetivo externo não demonstrável nesta leitura. Nenhum achado foi marcado como já corrigido sem evidência suficiente. “Confirmado” para um controle existente não significa certificação de produção.

### 2.1 Abuso e limitação

| ID | Classificação | Evidência concreta e conclusão | Encaminhamento |
|---|---|---|---|
| P1-01 | Confirmado | `backend/src/routes/adminRoute.js:21`, `adminPatrimonioRoute.js:41`, `adminExposicaoRoute.js:25`, `adminNovidadeRoute.js:25`, `patrimonioEditorialRoute.js:17`, `regiaoRoute.js:16`: autenticação/autorização sem limitador de escrita. `infra/nginx.conf:221`: orçamento genérico por IP. | Alta, SEC-1. Conta e classe de operação; não substituir autorização. |
| P1-02 | Parcialmente confirmado | `loginLimiter.js`, `limiteFeedback.js:35`, `limiteMetricas.js`: contadores em memória; `loginAccountService.js:22`: conta persistida. Reinício e múltiplas instâncias continuam relevantes; afirmação de perda obrigatória no reload do Nginx é imprecisa. | SEC-1/5: explicitar topologia e testar reinício real versus reload. |
| P1-03 | Confirmado | `loginAccountLimiter.js:12` consulta bloqueio antes da senha. `loginAccountService.js:31` cria estado até para e-mail inexistente; `:59` aplica espera crescente. Requisição durante bloqueio não prolonga automaticamente o prazo, mas novas falhas após a liberação podem voltar a bloquear. | Alta para disponibilidade administrativa. Não trocar proteção global por conta+rede sem compensação contra ataque distribuído. |
| P1-04 | Confirmado | `authRoute.js:29` e `authService.js:156`: senha atual incorreta gera 400, sem contador específico. Bcrypt também consome CPU. | Alta, SEC-1: admissão antes do bcrypt e contabilização durável de falhas. |
| P1-05 | Parcialmente confirmado | `feedbackRoute.js`, `limiteFeedback.js:50`, `feedbackService.js`: origem/transporte/corpo, quotas e idempotência existentes. Quota global é consumida antes da quota de rede. Não há honeypot ou desafio temporal; isso não prova spam real. | Preservar controles; medidas passivas proporcionais, sem CAPTCHA obrigatório nem descarte indiscriminado de textos iguais. |
| P1-06 | Confirmado | `uploadImage.js:10,23,42`, `uploadReferencia.js:45`, `config/storage.js`, `infra/nginx.conf:226`: limites por arquivo distintos, sem cota por conta/volume. Quarentena/limpeza de falhas existem em `utils/arquivos.js`. | SEC-1/4/5: orçamento de bytes e concorrência, contratos compatíveis, reconciliação segura de órfãos. |
| P1-07 | Parcialmente confirmado | `infra/nginx.conf:106,157,221`: feedback administrativo e `/uploads/` não recebem `limit_req`; `/api/uploads/` recebe o genérico. Consultas autenticadas pesadas não têm quota por conta. | SEC-1/PERF-1: limites diferenciados sem inviabilizar galerias/mapa ou paginação. |
| P1-08 | Parcialmente confirmado | `app.js:34`, `loginAccountLimiter.js:4`, `limiteFeedback.js:46` e respostas nomeadas do Nginx já fornecem/expoem `Retry-After`. Nginx pode produzir 429 em escrita administrativa, mas não há quota por operação. Frontend administrativo não usa espera comum. | SEC-1: padronizar envelope, cabeçalho e UX; preservar 401/403 e não reenviar escrita automaticamente. |

### 2.2 Acesso e sessões

| ID | Classificação | Evidência concreta e conclusão | Encaminhamento |
|---|---|---|---|
| AC-01 | Confirmado | `authRoute.js` não tem desafio de reautenticação/MFA; `schema.prisma:81` não tem fator nem troca inicial obrigatória. Escritas críticas dependem da sessão Bearer. | SEC-3: desafio central com validade curta e limites próprios; MFA e recuperação institucionalmente definidos. |
| AC-02 | Confirmado | `adminService.js:138` altera e-mail/perfil sem incrementar versão/revogar. `accessService.js:3` relê papel e sessão por requisição: rebaixamento já altera a autorização na próxima verificação. Status (`:183`) e senha (`authService.js:167`) já revogam. | Revogar apenas quando e-mail/perfil realmente mudar; não revogar por edição idêntica ou só de nome. Avisos sem valores sensíveis. |
| AC-03 | Confirmado | `AuthSession`/`RefreshToken` existem em `schema.prisma:140`; `authRoute.js` não expõe listagem ou encerramento de outras sessões. | SEC-3: sessões próprias, encerramento e ação ADMIN auditada; quantidade máxima não é requisito obrigatório. |
| AC-04 | Parcialmente confirmado | `patrimonioEditorialService.js:70` verifica origem/destino e rascunho; `midiaService.js:140` filtra a mídia pelo patrimônio. Não há segregação por autor/região. | Manter autorização por objeto existente. Segregação adicional é decisão de negócio, não BOLA comprovada. |

### 2.3 Notificações de acesso e eventos de segurança

| ID | Classificação | Evidência concreta e conclusão | Encaminhamento |
|---|---|---|---|
| P2-01 | Parcialmente confirmado | `loginAccessService.js:154` só enfileira acesso suspeito com alertas habilitados; `:195` envia ao titular. Ausência de notificação de todos os logins confirmada. Porém o registro de todos os sucessos não é garantido: `authController.js:34` e `loginAccessService.js:249`. | Alta, SEC-2: sessão + evento durável antes da resposta; todos os ADMIN e EDITOR, inclusive primeiro acesso e acesso conhecido. |
| P2-02 | Parcialmente confirmado | Reuso/falhas/logout são logs em `authService.js:37,115,148`. Troca de senha e alteração de perfil **já têm auditoria durável** em `authService.js:184` e `adminService.js:166`; não têm alerta correspondente. | SEC-2: eventos críticos, agregação de falhas, sem duplicar senha/perfil entre duas fontes de notificação. |
| P2-03 | Confirmado | `loginAccessService.js:8` gera HMAC de navegador/SO/rede; `:51` pode enviar IP bruto ao serviço de localização; `:105` guarda HMAC de região. Esses hashes não permitem recuperar rótulos para o e-mail. | Capturar rótulos mínimos no evento; localização opcional e aproximada; não reverter hashes nem afirmar identidade do dispositivo. |
| P2-04 | Confirmado | `loginAccessService.js:175,218` usa lease, três tentativas e `failed`; destino vem do usuário no momento da entrega. `config/authSecurity.js:14` desabilita alertas por padrão. Não há cadastro institucional nem alarme independente de falha final. | SEC-2/5: destinatários autorizados, fila por entrega, monitoramento e reprocessamento. Configuração efetiva não verificada. |
| P2-05 | Parcialmente confirmado | Transporte HTTPS com timeout, redirect recusado e chave de idempotência em `loginAccessService.js:68`. Não há adaptador SMTP no código/dependências diretas examinados. Viabilidade do relay é externa. | Preservar interface HTTPS e prever adaptador SMTP institucional; nenhum provedor escolhido e nenhum Firebase. |

### 2.4 Auditoria e alterações

| ID | Classificação | Evidência concreta e conclusão | Encaminhamento |
|---|---|---|---|
| P3-01 | Confirmado | `utils/auditoria.js:319` persiste somente `audit_log`; `schema.prisma` não contém outbox de alterações. | Alta, SEC-2: evento na mesma transação de negócio e auditoria. |
| P3-02 | Parcialmente confirmado | Helper manual, mas já há testes de operações, no-op, diffs, rollback e privilégios: `backend/test/auditoria.test.js`, `auditoriaOperacoes.test.js`, `auditoria.integration.test.js`, `auditoria_privilegios.integration.test.js`. Não comprovam automaticamente a cobertura de qualquer nova escrita. | Estender testes existentes por contrato/efeito, incluindo callbacks e scripts. Busca textual isolada não prova atomicidade. |
| P3-03 | Parcialmente confirmado | Sessão criada em `authService.js:42`, logout em `:141`, reuso em `:88` sem evento de segurança transacional. Senha/status têm auditoria e revogação na mesma transação; sucesso tem registro posterior best-effort. | SEC-2: trilha de segurança complementar; não repetir auditoria de conta já existente. |
| P3-04 | Parcialmente confirmado | `prisma/create-admin.js:56` não audita. Já `import-patrimonios.js:848`, `carga-inicial.js:226`, `sync-patrimonios.js:178` e `import-editorial-curado.js:149` escrevem diretamente em `audit_log`. Scripts e DBA não formam uma ausência uniforme de auditoria. | Adaptar produtores diretos e bootstrap; preservar ações, snapshots, hashes e vínculos usados em recuperação. SQL externo depende de procedimento operacional. |
| P3-05 | Dependente de homologação | `backend/scripts/sql/permissoes_auditoria.sql:1,38,51` restringe API a SELECT/INSERT e verifica grants por coluna/membership. `infra/postgres/10-roles.sh:18` concede DML por padrão. Script não roda automaticamente. FK do ator pode nulificá-lo na exclusão do usuário. | Bloqueador de ativação: verificar grants efetivos, ownership, memberships e efeitos de FK; definir retenção. Não chamar o log de imutável contra DBA. |
| P3-06 | Divergente | É proposta, não controle implementado. O requisito de todas as 38 ações ignora constantes sem operação; `Message-ID`/lease não elimina duplicidade externa após aceite sem confirmação local. | Substituir por critérios da seção 8: atomicidade, deduplicação interna e entrega pelo menos uma vez com falhas finais observáveis. |

### 2.5 Segurança geral

| ID | Classificação | Evidência concreta e conclusão | Encaminhamento |
|---|---|---|---|
| SG-01 | Parcialmente confirmado | `securityHeaders.js:1` define cabeçalhos básicos da API; `infra/nginx.conf` não define CSP/HSTS/Permissions-Policy para SPA. Tokens em `sessionStorage` confirmados em `AuthContext.jsx:144`. Cabeçalhos da borda externa não foram consultados. | SEC-4: CSP no documento HTML e rotas relevantes; SEC-5: HSTS só após HTTPS. CSP reduz risco, não torna XSS impossível. |
| SG-02 | Parcialmente confirmado | Busca de sinks HTML em `frontend/src` não encontrou `dangerouslySetInnerHTML`, `innerHTML`, `srcDoc`, `document.write` ou execução dinâmica. `ConhecaMaisDetalhes.jsx:184`, `PatrimonioDetalhe.jsx:389` e acordeões renderizam texto React. | Lacuna do recorte fechada estaticamente: XSS armazenado não demonstrado. Manter texto puro e testes de renderização; não remover marcação por regex como substituto de escaping. |
| SG-03 | Confirmado | `app.js:83` monta `/api/docs.json` e `/api/docs` sem condição; `infra/nginx.conf:221` encaminha `/api/`. Swagger usa `persistAuthorization: false`, proteção útil que deve permanecer. | SEC-4: desligar por padrão em produção e permitir ambiente interno explicitamente. Não tratar ocultação como autorização da API. |
| SG-04 | Confirmado | `app.js:34` usa origem CORS configurada, auth por Bearer; feedback valida origem própria. `cookieMetricasService.js:53`: HttpOnly, SameSite=Lax e Secure conforme configuração. | Preservar. CORS não impede bots fora do navegador. Migração para cookie de autenticação exigiria novo desenho CSRF. |
| SG-05 | Parcialmente confirmado | Limites/assinaturas/quarentena e entrega por descritor confirmados em `multipart.js`, `arquivos.js`, `midiaPublicaController.js:38`. Referências têm mais formatos (`uploadReferencia.js:8`). `/arquivos/patrimonios` é estático no Express (`app.js:74`), mas o Nginx atual não o encaminha explicitamente à API. | SEC-4: formatos compostos, EXIF, antimalware e inventário de ativos públicos. Não foi demonstrado vazamento de rascunho pela rota estática. |
| SG-06 | Confirmado | Prisma parametrizado, `pg` com parâmetros; fragmentos de `feedbackService.js:22` são constantes. `$executeRawUnsafe` encontrado com literais de READ ONLY e timeouts, inclusive em métricas. | Preservar; conclusão estática, sem prova universal de ausência de injeção. Validar filtros em testes isolados futuros. |
| SG-07 | Confirmado | `errorHandler.js:35` converte erro inesperado em genérico; `logger.js:41` usa lista positiva; `app.js:25` remove `x-powered-by`. | Manter em novos eventos e transporte. Não despejar corpo de e-mail, headers ou respostas do provedor nos logs. |
| SG-08 | Confirmado | `adminService.js:112`, `patrimonioEditorialService.js:66`, `authService.js:105`, `loginAccountService.js:46`: locks ordenados e operações condicionais. | Não remover ao adicionar outbox/limites. Concorrência real será homologada sem assumir resultado de fixtures. |
| SG-09 | Parcialmente confirmado | Locks de dependências e `npm audit` em `.github/workflows/predeploy.yml:88,118`; actions por SHA. `backend/Dockerfile:1,8` usa tag e instala dependências de desenvolvimento. | SEC-5: atualização/scan e separação de imagem de execução/migração se adotada. Nenhum audit atual executado; não afirmar ausência de CVEs. |
| SG-10 | Dependente de homologação | `infra/nginx.conf:1,11,35`, `docker-compose.yml:44,99`: proxy de confiança específico, HTTP interno e porta local. Borda externa não configurada no arquivo. | SEC-5/6: IP real, HTTPS, origem, headers forjados e isolamento da API; bloqueia implantação pública segura. |
| SG-11 | Confirmado | `app.js:36,41`, `midiaPublicaController.js:13` e Nginx mantêm no-store em áreas sensíveis. A mídia gerenciada revalida publicação a cada acesso. | Preservar também nos erros do proxy, notificações e sessões; PERF-1 não deve tornar rascunhos cacheáveis publicamente. |

### 2.6 Infraestrutura e privacidade

| ID | Classificação | Evidência concreta e conclusão | Encaminhamento |
|---|---|---|---|
| INF-01 | Dependente de homologação | `infra/postgres/10-roles.sh:11`, `docker-compose.yml:26,37`, scripts `permissoes_*.sql` e migrations de sessões/acessos. Desenho de papéis existe; não há restrição dedicada equivalente para sessões/acessos. Grants reais desconhecidos. | SEC-5 e antes de SEC-2 ativa: inventário de privilégios efetivos para todas as tabelas sensíveis e novo worker. |
| INF-02 | Parcialmente confirmado | `authSecurity.js:37` permite fallback para segredo JWT; Compose exige segredo de segurança separado por variável, mas não prova diferença entre valores. Configurações privadas não foram lidas. | SEC-3/5: rejeitar ausência/igualdade em produção e documentar rotação de HMAC/JWT sem perder defesa/recibos inadvertidamente. |
| INF-03 | Parcialmente confirmado | `backend/scripts/feedback_local.cjs:86` tem backup local; `recuperacao-editorial.js:46` cria dump e valida listagem; há documentação/evidências históricas de recuperação. Isso corrige a lacuna do ZIP, mas não homologa backup de produção. | SEC-5/6: RPO/RTO, cópia externa cifrada e ensaio isolado, banco + arquivos + descartes. |
| INF-04 | Parcialmente confirmado | Feedback 180 dias/recibo 24 h em `backend/docs/operacao_feedback.md:48`; acessos/contas limpos no worker; métricas em `operacaoMetricasService.js:3` têm cortes de 7 dias e 13 meses. Timer é exemplo não habilitado. Auditoria/sessões/refresh não têm política de limpeza identificada nesses fluxos. | Política institucional; retenção por classe e limpeza de credenciais expiradas preservando detecção de reuso enquanto a sessão puder ser usada. |
| INF-05 | Parcialmente confirmado | Nginx omite rota/IP e descarta erros (`nginx.conf:20,42`); API já registra requestId/método/rota normalizada (`logger.js:59`). Não há monitor externo demonstrado. | SEC-5: correlação mínima e alarmes. Não ligar `error_log warn` bruto sem tratar potencial exposição de URI/referrer/IP. |
| INF-06 | Parcialmente confirmado | API endurecida (`docker-compose.yml:63`, Dockerfile USER node); sem quotas explícitas de CPU/memória/PIDs no Compose. Retenção usa root/socket Docker (`portal-metricas-retencao.service:7`). `testar_proxy_metricas.js` existe no repositório. | SEC-5: privilégios e orçamento de recursos. Usuário no grupo Docker continua poderoso; só trocar `User=root` não resolve. |
| INF-07 | Dependente de homologação | Dados em `User`, `AuditLog`, Feedback e sinais de acesso; geolocalização opcional transmite IP. HMAC é pseudonimização, não anonimização garantida. | Prefeitura/encarregado: finalidades, destinatários, retenção, operadores e avisos. Sem parecer jurídico ou declaração de conformidade. |

## 3. Cobertura real da auditoria e das escritas

### 3.1 Operações da API já auditadas

| Domínio | Operações/efeitos cobertos | Evidência |
|---|---|---|
| Contas | Criação, edição, ativação/desativação e troca de senha; versão/sessões acompanham senha/status | `adminService.js:55,140,184`; `authService.js:167` |
| Patrimônios | Criação, edição, região, numeração, localização, categorias adicionais, detalhes, visitação, raio de proteção, publicação/arquivamento | `patrimonioService.js:430,486,570`; lista positiva e tratamento de detalhes em `auditoria.js:59,204` |
| Fatos/ligações | Criar, editar, excluir e reordenar; vínculo e lista de ordens | `patrimonioEditorialService.js:70`; auditoria antes do commit |
| Imagens/documentos/referências | Criar, metadados, excluir, principal e substituição das principais anteriores; caminhos legados e novos | `midiaService.js:103,140,206,237,285`; `imageService.js:61,122,149`; `referenciaService.js:41,78,104` |
| Exposições/novidades | Criar, editar, publicar, arquivar e excluir, inclusive alteração de imagem | `conteudoService.js:88,125,190` |
| Regiões | Criar/editar, inclusive atributo ativo; sem rota de exclusão | `regiaoService.js:59` |

O evento representa a operação lógica e seus efeitos, não cada UPDATE interno. Uma troca de imagem principal pode alterar várias linhas e ser representada em um evento com as identidades afetadas. Mudança só de timestamp/`updatedBy`, leitura, abertura de formulário e edição sem mudança de domínio não devem gerar aviso de alteração. Alteração apenas em parâmetros removidos da URL **continua sendo ocorrência**, pois `auditSnapshot` compara antes de sanitizar (`auditoria.js:250`). Senha registra ocorrência sem senha/hash (`authService.js:184`).

Os testes existentes já exercitam vários desses casos. A leitura não substitui homologação de rollback em PostgreSQL. Ausência de um helper em determinado arquivo também não prova falta de auditoria: wrappers/callbacks e escritas derivadas precisam ser considerados.

### 3.2 Lacunas que a integração deve fechar

1. **Produtores diretos:** os importadores citados em P3-04 não passam por `registrarAuditoria`. `INITIAL_LOAD_BINDING` é inclusive consumido como vínculo de carga/recuperação. Não renomear ação, mudar o payload legado nem tentar forçá-la ao enum comum sem adaptar leitores. Adicionar publicação de evento no mesmo `tx` através de um adaptador compatível. Importações devem ter identidade operacional real, origem e correlação do lote.
2. **Primeiro ADMIN:** `create-admin.js` não tem ator autenticado existente. A string sugerida `system:cli` não cabe na FK UUID de `AuditLog.userId`. Modelar origem operacional/snapshot do responsável no evento de segurança ou identidade técnica válida; não inventar um usuário humano. Registrar bootstrap e integrar alterações posteriores do script.
3. **SQL/DBA/restauração:** outbox da aplicação não observa SQL arbitrário. Operações autorizadas fora dos produtores suportados precisam de manifesto mínimo de execução e evento de conclusão; controles do DBA em SEC-5. Restauração não deve disparar novamente todos os e-mails históricos.
4. **Retenção e telemetria:** não são edições administrativas de conteúdo. Registrar execução operacional e contagens, sem e-mail por linha apagada/coletada. Feedback administrativo atual só lê; não inventar moderação/status ou rota de escrita para justificar evento.
5. **Sessões e ataques:** usar eventos de segurança próprios para login, logout/revogação, reuso, bloqueio e falhas agregadas. Correlacionar senha/perfil/status à auditoria já existente para não gerar duas notificações da mesma mudança ao mesmo destinatário.

**Gatilhos:** não adotar gatilho genérico de detecção nesta primeira implementação. Um trigger por linha pode executar antes de o serviço inserir a auditoria; triggers diferidos exigem correlação transação/ator/entidades e tratamento de cascatas, lotes e scripts. Além disso, uma gravação de “divergência” na mesma transação some no rollback. A cobertura inicial será assegurada por inventário de operações, testes de efeito/atomicidade e privilégios. Gatilho de proteção append-only ou trilha de DBA é opção posterior explícita, sem duplicar os eventos da aplicação.

## 4. Diagnóstico complementar do frontend

### 4.1 Credenciais, autorização e erros

| Tema | Situação observada | Decisão para implementação |
|---|---|---|
| Access/refresh | Ambos persistidos em `sessionStorage` com usuário e expiração (`AuthContext.jsx:144`; `api.js:9`). Preferências/favoritos usam `localStorage`, não os tokens. | Preservar o contrato nesta sequência. XSS executado na origem pode ler ambas as credenciais; sessão curta não resolve sozinho. Cookie HttpOnly seria migração separada, com CSRF, CORS, rotação e múltiplas abas. |
| Renovação | `api.js:39` compartilha promessa por sessão, limita repetição e protege contra resposta de sessão antiga; só refaz operação após `ACCESS_TOKEN_EXPIRED`, rejeitado antes do negócio. | Preservar. Não ampliar repetição para timeout, 429 ou 5xx de escrita. |
| Refresh incerto | `api.js:83` encerra em 400/401/403; outros erros marcam `renewalUncertain`. Isso inclui 429 mesmo que tenha ocorrido antes da rotação. | Diferenciar futuramente rejeição 429 comprovadamente anterior ao consumo de falha de rede/resultado incerto. Respeitar espera sem reenviar refresh cuja rotação possa ter ocorrido. |
| 401 | Interceptor encerra/renova conforme código; decodifica erro JSON em Blob de mídia. | Manter isolamento entre sessão antiga e nova e a expiração absoluta. |
| 403 | Mensagem de permissão em `utils/erros.js:39` e clientes específicos; não há logout global por 403. | Correto: não apagar sessão válida por falta de permissão. Reautenticação futura terá código próprio e fluxo explícito. |
| 429 | Login usa `prazoRetryAfter` (segundos ou data HTTP), prazo e bloqueio em `AuthContext.jsx:164`/`LoginAdmin.jsx`. Feedback lê data/segundos e conserva espera (`feedbackPublicoApi.js:54`, `Feedback.jsx:514`). Métricas respeitam espera em `coletaMetricas.js:134,197`. | Lacuna administrativa: `api.js` só intercepta 401; mensagens de 429 não implementam espera. Serviço/hook comum deve devolver prazo, manter dados e desabilitar a ação correspondente, sem retry automático. |
| Rotas/perfis | `RotaProtegida.jsx:20` controla UX com dados locais; `App.jsx` configura perfis e os componentes escondem ações. `AuthContext.verificarSessao` valida formato/prazo local, não consulta o servidor. | Não confundir “Acesso verificado” visual com nova validação remota. Alterar storage não concede acesso ao backend; sessão/papel continuam conferidos em cada chamada. Atualizar UX após mudança de perfil, sem confiar nela como autorização. |
| Credenciais em requisições | Interceptor adiciona Bearer ao cliente API; URLs externas usuais são links/imagens e CEP usa `fetch` separado. `ImagemAdmin.jsx:6` restringe origem/caminho antes de baixar Blob autenticado. | Manter esses limites; tornar a validação de destino do cliente autenticado central como defesa adicional. Não foi encontrado envio atual de token a URL arbitrária nos consumidores examinados. |

Não foi identificado formulário público de criação de conta. O login administrativo é público quanto à entrada, mas contas são criadas por ADMIN/CLI. Contato apresenta encaminhamentos externos; favoritos/preferências são locais; métricas têm cliente público separado e cookie de telemetria. O formulário público que grava texto neste portal é Feedback.

### 4.2 Envios duplicados e resultado incerto

| Fluxo | Proteção encontrada | Lacuna/ação |
|---|---|---|
| Login | `loginPendente`/`pendenteRef`, botões bloqueados, espera 429 | Preservar. |
| Feedback | `ocupado.current` antes do await, chave/corpo estáveis, confirmação estrita e reenvio manual (`Feedback.jsx:481`, `feedbackPublicoApi.js:42,118`) | Preservar idempotência e mensagem de resultado incerto; deduplicação não é detecção de campanha de spam. |
| Usuário, região, exposição/novidade | `envioRef` em `UsuarioEditor`, `RegiaoEditor`, `ConteudoEditor`; `statusRef` em `AdminUsuarios`; `acaoRef` em `AdminConteudo` | Acrescentar espera por classe sem substituir as travas existentes. |
| Senha e ligações | `pendente` em `AdminSenha.jsx:18`; ref de operação em `AdminLigacoes` | Acrescentar contador no servidor/UX de espera. |
| Patrimônio, imagens/referências e publicação na listagem | Guardas baseadas em estado `ocupado`/`salvando` (`PatrimonioEditor.jsx:470,716,835`; `AdminPatrimonios.jsx:166`) | Não há trava síncrona equivalente por todos esses handlers; padronizar ref de admissão. É lacuna de robustez estática, não duplicação reproduzida nesta etapa. |
| Cadastro de região dentro do patrimônio | `OrganizacaoEditorial.jsx:102` usa `salvando` | Incluir trava síncrona e espera, além do editor separado já protegido. |

`disabled`, `inert` e refs evitam cliques repetidos na interface, mas não scripts, múltiplas abas ou chamadas diretas. Limite também não garante idempotência. Para criação/upload com resultado incerto, planejar chave idempotente por usuário + operação + hash do corpo, recibo transacional e 409 para reutilização com conteúdo diferente. Não usar o ID do outbox como substituto da chave da requisição. Priorizar criações/uploads e ações críticas; PATCH idêntico já pode ser no-op de auditoria, mas não significa que todo endpoint seja idempotente.

### 4.3 Textos, HTML, URLs e previews

- **Textos:** títulos, descrições, história, bio, fatos, feedback e valores da auditoria são interpolados como texto nas telas examinadas. `formatarAuditoria.js` usa lista positiva, sem fallback de JSON bruto. Não foi encontrado editor rico nem sink de HTML arbitrário. Manter texto puro, incluindo caracteres `<`/`>` legítimos, sem alteração destrutiva dos dados.
- **DOM dinâmico:** `AdvancedMarker.jsx:14` cria imagem com SVG de estrutura fixa e cor de tabela local; título vai para propriedade DOM. Isso não é HTML proveniente do cadastro. Bibliotecas Maps/Recharts ainda precisam de homologação de CSP.
- **Links:** referências públicas filtram HTTP(S)/caminho local e usam `noopener noreferrer` (`PatrimonioDetalhe.jsx:418`). CTAs/fontes de novidades usam URLs diretamente no href (`ConhecaMaisDetalhes.jsx:187,203`), apoiadas em `urlHttp` do backend. Padronizar validação de apresentação também na saída para dados legados/importados, protocolos, barras invertidas e URLs com credenciais. Não buscar URLs cadastradas no servidor como parte desta melhoria.
- **Imagens externas:** `normalizarUrlImagem` aceita HTTP(S), Blob e data:image; algumas telas usam `src` diretamente. Não se demonstrou execução por esses caminhos, mas imagens externas podem transmitir metadados de navegação e ampliar CSP. Não permitir arbitrariamente qualquer origem de script por haver imagem externa.
- **Uploads/previews:** `ConteudoEditor.jsx:136,218` cria e revoga Object URL; `ImagemAdmin.jsx:39` cancela download e revoga Blob ao desmontar. Referências validam extensão/tamanho no frontend, com lista compatível com o endpoint legado. Validação real permanece no servidor. Preview não deve virar iframe/HTML de documento não confiável.
- **Documentos:** `/uploads/referencias` usa attachment (`midiaPublicaController.js:123`); a rota de documentos gerenciados usa inline (`:112`). Decidir política por tipo sem quebrar download/preview legítimo. Assinatura PDF/ZIP/OLE não elimina conteúdo ativo ou arquivo malicioso.

### 4.4 CSP e dependências efetivas

`frontend/src/main.jsx:4` importa `styles/global.css`, que carrega **Poppins** de `fonts.googleapis.com`; os binários vêm de `fonts.gstatic.com`. `index.css` contém outras famílias, mas não foi encontrado import desse arquivo no fluxo atual. Não incluí-las como dependência ativa sem evidência. `preventGoogleFontsLoading: true` no loader não remove o import próprio de Poppins.

| Recurso | Necessidade de política/homologação |
|---|---|
| SPA/API e chunks | `default-src 'self'`, `base-uri 'self'`, `object-src 'none'` e `form-action 'self'` como base proposta; conectar à origem real da API se separada. A CSP deve estar na resposta HTML, inclusive rotas SPA diretas. |
| Google Maps JS, marker e geocoder | `useGoogleMaps.js:39` usa loader externo, sem nonce configurado no hook atual. Mapas exigem scripts, conexões, imagens, estilos e eventualmente workers/frame próprios. Não basta acrescentar domínio em `img-src`. |
| Poppins | `style-src`/`style-src-elem` para `fonts.googleapis.com` e `font-src` para `fonts.gstatic.com`, ou hospedagem local em mudança própria, com licença preservada. |
| ViaCEP | `connect-src` para `https://viacep.com.br` se a consulta continuar habilitada. Cliente não envia Bearer (`cepApi.js`). |
| Previews e marcador local | `img-src` precisa considerar `blob:` e `data:`; não estender esses esquemas a scripts sem necessidade comprovada. |
| Estilos dinâmicos | React, mapa, gráficos e previews usam estilos inline/dinâmicos. Separar tratamento de atributos de estilo e elementos style; nonce não resolve automaticamente todo atributo. |
| Relatórios CSP | Endpoint interno com limite de corpo/taxa, sem cookies/segredos e sem armazenar URL completa com query. Não criar novo vetor de spam nem envio automático a operador externo. |

A documentação do Google recomenda CSP estrita com nonces em script/style; o exemplo também contempla workers Blob e permissões que não devem ser copiadas indiscriminadamente. A integração deve ser validada com a versão e recursos utilizados. Não prometer ausência de `unsafe-eval` antes desse ensaio; não liberar `unsafe-inline` de script ou curingas gerais só para silenciar relatos. [Guia oficial de CSP do Maps](https://developers.google.com/maps/documentation/javascript/content-security-policy).

Começar em **Report-Only**, com coleta íntegra e cenários executados. “Sete dias sem violações” sozinho não comprova cobertura se o mapa, upload ou relatório nunca foi usado. Aplicar `frame-ancestors` e cabeçalhos de enquadramento de forma coerente com a decisão sobre incorporação do portal. HSTS só na borda HTTPS confirmada; `includeSubDomains`/preload não são defaults desta etapa.

## 5. Arquitetura recomendada das notificações

### 5.1 Fluxo e fronteira de durabilidade

```mermaid
flowchart LR
    A[Operação administrativa] --> T[Transação PostgreSQL]
    L[Login validado] --> S[Sessão e evento na transação]
    T --> B[Negócio e auditoria]
    B --> O[Outbox durável]
    S --> O
    O --> C[Commit antes da resposta]
    C --> W[Worker com papel próprio]
    W --> D[Entrega por destinatário]
    D --> E[Adaptador HTTPS ou SMTP institucional]
    D --> R[Retry, lease e falha final monitorada]
```

**Alteração administrativa:** `registrarAuditoria(tx, ...)` continua sem abrir transação própria. Se retornar uma ocorrência, cria o evento de outbox com o mesmo `tx`. Erro de inserção do evento deve propagar e desfazer negócio + auditoria + outbox. No-op não cria evento. Publicação, exclusão e importação em lote respeitam a transação externa e `dryRun`. Notificar commit, nunca abertura, tentativa inválida ou rollback.

**Login ADMIN/EDITOR:** refatorar `authService.login` para receber contexto mínimo confiável e gravar sessão, registro mínimo de acesso/evento e outbox antes de liberar credenciais. Reutilizar o lock de usuário, a classificação de acesso incomum, o cooldown e HMACs; não remover o aviso ao titular. Não basta mover `scheduleAccess` para antes de `res.json` se continuar desacoplado da transação da sessão. `authController` não deve manter uma segunda inserção no `finish`.

Preparar rótulos de navegador/SO antes da transação. Geolocalização é opcional: preferir fonte local autorizada; se o adaptador HTTPS existente for mantido, consulta com prazo curto fora dos locks, falha tratada como indisponível. Não persistir IP bruto para “enriquecer depois”. Ausência de localização não bloqueia login nem e-mail. Guardar hora do fato em UTC e apresentar em America/Sao_Paulo; sucesso significa autenticação/sessão persistida, não prova de que o navegador recebeu a resposta.

**Eventos críticos:** reuso de refresh, bloqueio, recuperação/desbloqueio, revogação e mudanças de credenciais/perfil devem ter tipo, ator quando conhecido, alvo, resultado, horário e correlação. Em falha de credenciais não atribuir o solicitante ao usuário alegado como se estivesse autenticado. Contar falhas em janelas, com um evento agregado por chave/tipo/janela e alertas por transição/escalada; e-mails individuais de cada senha errada permitiriam spam.

Preservar a revogação protetiva do reuso de refresh: hoje ela confirma antes de lançar 401 (`authService.js:88`). A evolução não pode desfazer essa revogação por uma falha exclusiva do mecanismo de notificação. Recomenda-se que a própria sessão mantenha motivo/correlação duráveis da revogação, permitindo reconciliar o evento/outbox caso sua criação falhe. Esse caminho excepcional precisa de alerta operacional e teste próprio; nunca apenas capturar erro e perder silenciosamente o evento. Escritas administrativas comuns continuam exigindo atomicidade integral com auditoria/outbox.

### 5.2 Modelo lógico proposto

Nomes abaixo são proposta para novas tabelas, sem migration nesta etapa. Modelos Prisma seguem PascalCase; serviços seguem camelCase; scripts/dados novos usam snake_case. Não renomear tabelas/ações existentes.

| Objeto | Conteúdo e invariantes |
|---|---|
| `evento_seguranca` | UUID, tipo, ator/alvo opcionais, hora, severidade, resultado, referência à sessão/acesso e metadados mínimos versionados. Sem senha, token ou UA/IP bruto. Unicidade da origem do evento. |
| `notificacao_outbox` | Evento imutável com UUID, tipo/versão, instante, origem (`audit_id` ou `security_event_id`), ator/perfil no instante, entidade/ID e payload mínimo. Chave única de origem e regra que impede duas origens incompatíveis. |
| `notificacao_destinatario` | Identidade institucional, endereço verificado, categorias autorizadas, ativo, validade e versão de política. Gestão ADMIN auditada, com reautenticação. Bootstrap autorizado, sem aceitar destino no corpo do login ou da mutação. |
| `notificacao_entrega` | Uma linha por evento + destinatário canônico, UNIQUE nessa combinação. Snapshot autorizado do destino/política, estado, tentativas, próxima tentativa, lease/expiração, identificador de mensagem e código de erro permitido. Estado de envio pertence à entrega; não manter dois estados contraditórios no evento e na entrega. |

Registrar a seleção de destinatários vigente no momento do fato, por criação transacional das entregas ou referência imutável de política com expansão recuperável. A recomendação inicial é criação transacional para o conjunto institucional pequeno. Deduplicar também o endereço verificado quando uma pessoa for simultaneamente titular e destinatário institucional. A deduplicação da entrega não elimina a distinção entre evento de login comum e alerta de acesso suspeito.

Antes de enviar, verificar se o destino ainda está autorizado. Revogação impede envio pendente, registrando motivo; não redirecionar silenciosamente evento antigo ao novo e-mail do cadastro. Mudança de e-mail pode gerar aviso mínimo ao endereço anterior quando a política institucional autorizar, sem conceder acesso ao portal. Lista vazia não significa “notificado”: registrar pendência de roteamento e alertar operação. Ativação exige ao menos um destinatário institucional válido por categoria obrigatória.

### 5.3 Worker, retries e recuperação

- Processo próprio, com conexão/pool e credenciais de banco próprios; reaproveitar as ideias de `loginAccessService` (`SKIP LOCKED`, lease UUID, relógio do banco), sem reutilizar a identidade ampla `portal_api`.
- Reservar lote pequeno em transação curta. Enviar **fora** da transação; atualizar apenas se lease/token ainda coincidir. Lease deve superar o timeout máximo do transporte; renovar se necessário. Worker antigo não pode sobrescrever a conclusão de outro.
- Estados por entrega: pendente, enviando, aguardando retry, aceita pelo transporte, falha final e cancelada por política. “Aceita” não comprova entrega na caixa postal; bounce deve ser tratado se o transporte fornecer retorno autenticável.
- Backoff exponencial com jitter, limite de concorrência e respeito à indisponibilidade do relay. Quantidade de tentativas, horizonte e limiar de alarme devem ser configuráveis; oito tentativas/24 h do Claude são ponto de partida, não garantia de recuperação de qualquer pane.
- Reinício recupera leases expirados. Esgotamento gera falha final visível e alerta por monitor independente do mesmo e-mail. Reprocessamento autorizado reabre a entrega existente, auditado, sem refazer o negócio nem criar destinatários arbitrários.
- Métricas internas: quantidade por estado/categoria, idade do evento mais antigo ainda pendente, tempo até primeira tentativa, falhas/recusas, leases recuperados, heartbeat e destinos sem rota. Limites de cardinalidade; nada de e-mail/token como label de métrica.
- Alertas de suspeita usam cooldown/agregação; todos os logins e todas as alterações continuam registrados e elegíveis à notificação. Limitar throughput deve atrasar de forma observável, nunca descartar. Digest só como opção institucional que enumere todos os eventos; baseline desta implementação é aviso individual de cada login ADMIN/EDITOR e alteração confirmada.
- Migração do worker legado: drenar ou importar pendências com chave estável, marcar a origem migrada e escolher um único remetente responsável por cada entrega. Não executar dois consumidores independentes enviando o mesmo aviso. Não reenviar histórico já concluído.

### 5.4 Garantias e falhas

| Situação | Comportamento exigido |
|---|---|
| Falha ao inserir auditoria/outbox de alteração | Rollback e erro da operação; nenhuma notificação de sucesso. Arquivos seguem limpeza/quarentena/compensação existentes. |
| Falha ao persistir evento obrigatório de novo login | Não emitir credenciais; reverter criação da sessão. A falta do transporte de e-mail não é esse caso. |
| Commit confirmado, e-mail indisponível | A operação permanece bem-sucedida; entrega fica pendente/retry. Não retornar erro de negócio por falha do transporte. |
| Commit com resposta HTTP perdida | Estado do cliente é incerto; resolver por leitura/recibo idempotente. Outbox não impede repetição da mutação pelo cliente. |
| Relay aceitou, worker caiu antes de gravar aceite | Retry pode duplicar e-mail. Manter o mesmo identificador e registrar ambiguidade; não prometer exatamente uma vez. |
| Uma entrega falhou entre vários destinatários | Repetir apenas entregas pendentes/falhas; preservar as confirmadas. |
| Restore/reprocessamento | Manter IDs, recibos e política de replay. Restauração antiga pode perder recibos de entregas recentes: suspender envio até reconciliação autorizada, sem resetar tudo para pendente. |

A deduplicação **interna** é garantida por constraints de evento e evento/destinatário. No HTTPS, `Idempotency-Key` só proporciona deduplicação remota se o adaptador cumprir contrato e retenção adequados. No SMTP, `Message-ID` estável auxilia correlação, mas timeout após aceite pode produzir duplicatas. A estratégia é processamento/entrega pelo menos uma vez, com retries limitados e falha final observável, não promessa de recebimento universal. [RFC 5321, seção 6.1](https://www.rfc-editor.org/rfc/rfc5321.html#section-6.1).

Notificações são informativas. Não há aprovação prévia, clique de liberação ou espera pelo e-mail para publicar uma alteração.

### 5.5 Privilégios, conteúdo e privacidade

| Identidade | Privilégio recomendado |
|---|---|
| API | Mantém SELECT/INSERT de auditoria; INSERT de evento/outbox/entrega e leitura mínima de roteamento. Sem poder genérico de alterar payload, apagar evidência ou marcar entrega como aceita. Gestão de destinatários e reprocessamento passam por operações estreitas, autorizadas e auditadas. |
| Worker de notificação | SELECT de evento/payload mínimo e destinos autorizados; UPDATE apenas de colunas operacionais de entrega. Sem UPDATE/DELETE em usuários, patrimônio, auditoria ou eventos; sem acesso a hashes de senha/refresh; sem DDL/ownership/membership de migrador. |
| Operador de retenção | Permissões específicas de expiração/remoção por classe; não recebe automaticamente poderes do worker ou API. |
| Migrador/DBA | DDL/grants sob procedimento autorizado. Conferir defaults, grants de tabela e coluna, PUBLIC, memberships, ownership, funções e efeitos de cascata. |

O worker de notificação não deve herdar a limpeza ampla de acessos/contas do worker atual. Se a limpeza for extraída, terá papel operacional próprio. As permissões de novos objetos precisam ser aplicadas antes de habilitar os produtores, pois os default privileges atuais dão DML amplo à API.

**Conteúdo mínimo do e-mail:** identificador do evento, ação/resultado, responsável (nome/identificador e perfil no instante), alvo/entidade, data/hora com fuso, navegador/SO/dispositivo apenas como classificação aproximada, região aproximada quando disponível e legitimamente autorizada, e link fixo da aplicação para consulta autenticada. Para EDITOR sem acesso à auditoria ADMIN, usar destino compatível, sem conceder nova permissão por causa do e-mail.

Não incluir senha/hash/token, cabeçalhos, ID de sessão utilizável, IP/UA brutos, dump de before/after, texto livre de feedback, documentos ou título de rascunho por padrão. A lista positiva de auditoria contém textos/e-mails legítimos para consulta interna; portanto **não é automaticamente uma lista segura para e-mail**. Criar DTO mínimo próprio, com limites de tamanho e escaping; assunto/cabeçalhos não aceitam CR/LF do cadastro. Link usa origem canônica configurada, nunca Host recebido ou URL livre do conteúdo.

Retenção separada para auditoria, eventos de acesso, payload, entregas/recibos, agregados e backups. Não apagar item pendente silenciosamente ao expirar: registrar falha/expiração e alarme sem manter dados pessoais indefinidamente. Aprovação de prazos e acesso às caixas pertence à Prefeitura. E-mail gera cópia fora do banco: expirar a outbox não apaga a caixa do destinatário. Sem localização, apresentar “não disponível”; não inferir cidade pelo prefixo de rede e não chamar HMAC de anonimização.

## 6. Revisão crítica e decisões técnicas

### 6.1 Limites e classes de operação

A escolha recomendada é armazenamento PostgreSQL para quotas administrativas, usando relógio do banco, operação atômica e chave de usuário/classe. Reaproveitar padrões de locks/expiração de `loginAccountService`, não seu algoritmo inteiro de bloqueio de senha para todo tipo de escrita. Contador de admissão deve sobreviver ao rollback da operação; caso contrário, erros repetidos não consumiriam quota. Não adicionar Redis ou serviço externo por antecipação.

| Classe | Avaliação da proposta do Claude | Decisão de implementação |
|---|---|---|
| Conteúdo | 60/min e 600/h são hipóteses, não medidas de uso | Perfil inicial parametrizado para homologação; operações de região, detalhes, fatos, ligações e reordenação explicitamente mapeadas. |
| Upload | 10/min, 100/h, 200 MB/h não limitam sozinhos disco, CPU de scanner ou uploads simultâneos | Combinar requisições, bytes recebidos/reservados, concorrência e cota de armazenamento. Reserva expira e é reconciliável; não confiar só no Content-Length. |
| Publicação/arquivamento | 30/min pode permitir grande impacto com uma conta comprometida | Orçamento próprio, teto longo e sinal de atividade em massa. Cobrir mudança de status via PATCH/POST de exposição/novidade, não só `/publicar`. |
| Exclusão | 20/min e 100/dia podem interromper trabalho legítimo ou permitir dano excessivo | Configurável por classe e custo; fatos/ligações excluídos por EDITOR também contam. Operação de lote autorizada não deve bypassar limite silenciosamente. |
| Contas | 10/min e 30/h não substituem reautenticação | Perfil próprio, eventos críticos e proteção do último ADMIN preservada. |
| Senha atual/reautenticação | Cinco falhas é ponto de partida razoável para ensaio, mas revogar automaticamente em todo limiar amplia DoS | Limite persistido por usuário e sessão, quota de admissão antes do bcrypt, espera limitada e alerta agregado. Revogação por política de risco, sem transformar erro comum em bloqueio de toda a conta. |
| Logout/retirada de métricas | Ausência de limitador de aplicação em logout; DELETE do cookie precede limitador (`metricasRoute.js:53`) | Teto de rede/concorrência proporcional; manter encerramento/opt-out acessíveis mesmo quando o orçamento de coleta/escrita acabar. Nunca compartilhar o bucket de opt-out com ingestão. |
| Leituras caras | Quota genérica por IP pode afetar todos atrás de NAT | Teto por conta para auditoria/dashboard/feedback e proteção de rede para busca/mídia, calibrados com PERF-1. |

Não fixar os números do Claude como requisito de produção. A implementação deve ter configuração validada, valores iniciais explícitos no futuro change e testes parametrizados de N/N+1; SEC-6 congela o perfil de implantação a partir do fluxo editorial representativo. Isso é calibração de aceitação, não nova investigação de arquitetura.

No Express, aplicar admissão de escrita após autenticação/autorização e antes de trabalho caro/upload; manter a conferência do objeto na transação para evitar corrida. O orçamento de upload deve incidir mesmo se os metadados posteriores forem inválidos. Classificação é por semântica e aliases reais da rota: nome da URL sozinho não cobre publicação dentro de criação/edição. No Nginx, mapear método para chave vazia nos métodos não limitados e testar precedência das locations; location não seleciona método HTTP por si só.

Falha do armazenamento de quota administrativa deve negar escrita antes do efeito, com erro de indisponibilidade, sem fallback ilimitado em memória. Na resposta 429, usar prazo real do estado persistido; o prazo fixo do proxy é uma orientação, não garantia de sucesso após esperar. Contas diferentes no mesmo IP devem ter quotas de aplicação independentes **quando o teto de proteção de rede não foi esgotado**.

### 6.2 Bloqueio de conta, bots e disponibilidade

Não adotar a substituição direta “bloqueio duro só conta+rede; só-conta apenas alerta”: múltiplas redes contornariam a defesa persistida contra força bruta distribuída. Em SEC-1, manter o controle global, tornar a pressão observável, limitar cardinalidade/TTL e preparar recuperação auditada. Em SEC-3, disponibilizar recuperação/desbloqueio por outro ADMIN reautenticado e procedimento institucional para indisponibilidade de todos os ADMINs; MFA/código de recuperação pode sustentar um caminho de recuperação independente, com quota própria. Conhecer o e-mail, mudar de IP ou apresentar UA conhecido não é prova de identidade para contornar bloqueio.

Não exigir como teste universal que qualquer senha correta da origem B sempre passe durante ataque da origem A; isso ignora o orçamento global. Exigir que um atacante não prolongue prazo só enviando requisições já recusadas, que limites distribuídos permaneçam eficazes e que o procedimento de recuperação legitimamente autenticado funcione com trilha durável.

Criar linha só na primeira falha não elimina amplificação: e-mails inexistentes também falham. Aplicar limites de rede antes do acesso ao banco, limpeza limitada e capacidade monitorada, sem consulta de existência que produza enumeração. Honeypot/tempo de preenchimento podem apoiar Feedback, com acessibilidade e avaliação de falsos positivos; texto repetido não deve ser apagado automaticamente só por coincidir com mensagem legítima. CAPTCHA não integra o baseline e só será considerado mediante decisão específica.

### 6.3 Reautenticação, sessões e MFA

Criar desafio central ligado à sessão/usuário, finalidade e prazo curto, com limite próprio. Após validação, emitir comprovação curta ou registrar elevação recente; não enviar `senhaAtual` em cada formulário/header de gestão nem logá-la. Operações críticas incluem gestão de contas/destinatários, revogação de terceiros, publicação/arquivamento e exclusões definidas pelo risco.

Troca de e-mail/perfil deve incrementar versão e revogar sessões na mesma transação da alteração e auditoria; considerar a troca do próprio e-mail no frontend para sair após confirmação. O backend já relê perfil, portanto isto reforça segurança sem alegar que hoje existe privilégio antigo até o JWT expirar. Reautenticação não substitui a autorização corrente.

Planejar MFA para ADMIN com inscrição, confirmação, recuperação, perda de dispositivo, desativação reautenticada e eventos próprios. Método e obrigatoriedade são institucionais; TOTP não deve ser ativado sem recuperação e proteção do segredo. Não impor troca periódica de senha, limite arbitrário de sessões ou segregação por região apenas porque apareceram como sugestões. Manter acesso de 5 min e sessão absoluta de 8 h como defaults existentes até decisão justificada.

### 6.4 Uploads, infraestrutura e privacidade

- Padronizar a **fonte da configuração** de limites sem alterar silenciosamente os contratos: hoje campo `imagem` aceita até 10 MB e `arquivo` usa configuração distinta. Eventual mudança numérica exige ajustar mensagens/frontend/OpenAPI e ensaiar os dois caminhos.
- Decodificação/reencodificação de imagem e remoção de EXIF podem alterar hashes, animação GIF, orientação e arquivos usados em recuperação. Aplicar inicialmente a novos uploads, com limites de pixels/memória; preservar originais operacionais quando autorizado. Não reescrever acervo, snapshots ou hashes históricos automaticamente.
- Antimalware de documentos exige infraestrutura/política de indisponibilidade e validação estrutural de DOCX/ODT; nem assinatura nem scanner prometem rejeitar todo polyglot. Quarentena e bloqueio de acesso até aprovação técnica, se implementados, precisam de estado explícito e não constituem aprovação humana de alterações.
- Rota estática `/arquivos/patrimonios` contém imagens versionadas do acervo e é usada em `carga-inicial.js:64`. Não é o destino dos uploads administrativos atuais. Confirmar classificação pública desses ativos e compatibilidade de roteamento em SEC-6; não remover a rota ou arquivos como “correção” automática.
- HSTS só após comprovar cadeia HTTPS, redirects, certificados e domínios. IP real só de proxies conhecidos que sobrescrevem cabeçalhos. Não ampliar `trust proxy` para qualquer origem.
- Não adotar logs Nginx brutos indiscriminadamente. Preservar privacidade do Feedback, correlacionar requestId gerado/validado e rota normalizada, e sanear coleta de falhas antes de armazenamento. IP truncado ainda é dado potencialmente identificável, sujeito à política.
- SBOM, scans, atualização de dependências e imagem por digest precisam de processo de atualização. Pin sem atualização também envelhece. Separar migrador da imagem runtime pode reduzir superfície, mas não é motivo para quebrar `migrate-deploy.js` ou os trilhos de recuperação.

## 7. Plano priorizado e dependências

### 7.1 Entregas SEC-1 a SEC-6

| Etapa | Escopo e arquivos afetados previstos | Migrations/impacto | Dependências e saída objetiva |
|---|---|---|---|
| **SEC-1 — Proteção contra abuso** | Novos serviço/middleware de limites em `backend/src/services/` e `middlewares/`; rotas administrativas, `authRoute.js`, `authService.js`, limites públicos, `infra/nginx.conf`; `frontend/src/services/api.js`, `utils/retryAfter.js`, editores/listagens/senha e clientes específicos. | Tabela de quotas/janelas e contador de falhas autenticadas; recibos idempotentes para criações/uploads/ações críticas que precisem de replay seguro. Índices/TTL e grants. Sem nova dependência externa obrigatória. | Implementável antes do transporte. Deve cobrir todas as escritas reais e seus aliases; N+1, concorrência, reinício e duas instâncias; mesmo IP/contas diferentes; espera acessível e preservação do formulário. Eventos agregados serão ligados ao esquema de SEC-2. |
| **SEC-2 — Notificações administrativas** | `utils/auditoria.js`, `authService.js`, `authController.js`, `loginAccessService.js`, `server.js`, produtores diretos de `backend/prisma/`, novos serviços/worker/transporte; `backend/scripts/sql/`; frontend de consulta de estado/reprocessamento e destinatários. | Outbox, eventos de segurança, entregas e destinatários; vínculo durável de login/sessão e motivo de revogação; índices de pendência/lease/retencão, unicidades e papel próprio. Configuração pública documentada; SMTP só após escolha institucional. | Depende da contenção SEC-1 para evitar tempestade e dos grants/roteamento mínimos SEC-5. Todos os logins e alterações cobertos; rollback, pane do transporte, leases, duplicidade interna, destinos e alerta independente homologados. |
| **SEC-3 — Acesso e sessões** | Serviços/rotas/schemas de auth/admin; `authenticate.js`, `accessService.js`, `AuthContext.jsx`, telas de login/senha/sessões e fluxo central de reautenticação. | Desafios/reautenticação e, se aprovado, fatores/recuperação MFA; reaproveitar versão e sessões. Novo material sensível com grants e retenção próprios. | Usa limites SEC-1 e eventos SEC-2. Revogação de e-mail/perfil, recuperação contra bloqueio, sessão própria/terceira autorizada e MFA escolhido passam em testes; nunca bypass por IP/UA. |
| **SEC-4 — Segurança geral** | `app.js`, `securityHeaders.js`, `infra/nginx.conf`, loaders/fontes/URLs/preview, middlewares e utilitários de uploads, OpenAPI/mensagens. | CSP/Swagger não exigem migration. Estado de inspeção de arquivo e metadados podem exigir migration se scanner/quarentena assíncrona forem adotados. | Pode avançar com SEC-1/2; aplicação de CSP depende de ensaio Maps/Poppins/ViaCEP. Cabeçalhos, texto inerte, links, mídia privada e contratos de upload preservados. |
| **SEC-5 — Infraestrutura e privacidade** | `docker-compose.yml`, Dockerfiles, `infra/postgres/`, `infra/systemd/`, scripts de privilégios/retencão/recuperação, guias operacionais e workflow em futura entrega autorizada. | Grants próprios e eventuais índices/expiração; não reescrever migrations históricas ou linhagens. Segredos provisionados fora do versionamento. | Prefeitura define destinos/relay, TLS, topologia, RPO/RTO, retenção, suporte e acesso aos dados. Verificação read-only de privilégios efetivos; ensaio de restore isolado; alarmes funcionando. |
| **SEC-6 — Homologação integrada** | Testes em `backend/test/` e `frontend/test/`, harnesses existentes e evidências mínimas em `reports/`; documentação de operação atualizada conforme resultados. | Nenhuma migration de “teste” na base habitual. Usar PostgreSQL isolado e infraestrutura de ensaio identificada. | Depende de SEC-1–5 e critérios abaixo. Sem falhas não aceitas, sem perda de evento em falhas cobertas e sem regressão funcional/autorização. PERF-1 fornece perfil de carga e orçamento de recursos. |

Ordem de ativação: schema aditivo e grants → código compatível/produtores → worker sem envio externo para conferência do roteamento → habilitação de envio autorizado → homologação e ativação operacional. A migração de pendências legadas tem marco de corte explícito. Rollback de aplicação deve preservar tabelas/pendências; não apagar eventos para desfazer implantação. Toda execução futura de migration/grant/importação depende de autorização, destino conferido e backup adequado.

O frontend demonstrativo e mocks devem acompanhar os novos contratos sem gerar e-mails reais. Implementação não pode marcar demo como evidência de persistência. Scripts atuais localizados em `backend/scripts/` e `backend/prisma/` permanecem onde seus consumidores os esperam; esta etapa não propõe reorganização.

### 7.2 Decisões da Prefeitura e defaults técnicos propostos

| Decisão | Responsável | Proposta técnica e ponto de bloqueio |
|---|---|---|
| Quem recebe cada categoria, titular e instituição; substituições e caixas compartilhadas | Gestão/Prefeitura e encarregado | Lista verificada com política por categoria; bloquear ativação de envio obrigatório sem destinatário autorizado. Desenvolvimento com destinos sintéticos pode continuar. |
| Relay HTTPS existente ou SMTP institucional, remetente e suporte | TI institucional | Interface de transporte preservada; timeout/TLS/credenciais mínimos, domínio e entregabilidade operados pela TI. Nenhum provedor externo selecionado. |
| Dados de acesso/localização e tratamento por operadores | Prefeitura/encarregado | Rótulos mínimos, localização opcional; default “não disponível” se não houver fonte autorizada. Não bloqueia o núcleo de eventos. |
| Prazos, backups, atendimento a titulares e acesso a e-mails/evidências | Prefeitura/encarregado/DBA | Retenções separadas e política de restauração com descartes. Prazos técnicos atuais não equivalem à aprovação institucional. |
| MFA, reautenticação crítica e recuperação de todos os ADMINs | Gestão e TI | Reautenticação central recomendada; MFA ADMIN com recuperação. Política aprovada antes de obrigatoriedade. |
| Topologia, TLS, proxies e subdomínios | Infraestrutura | Quotas administrativas persistidas desde início; validar limites em memória da camada pública conforme topologia. Bloqueia ativação pública e HSTS. |
| Volume editorial/importações, limites e indisponibilidade aceitável | Operação do portal e TI | Calibrar perfil parametrizado de SEC-1 em SEC-6/PERF-1; exceções de lote explícitas e auditadas, não bypass geral. |
| Antimalware, armazenamento, RPO/RTO e alertas | Infraestrutura/gestão | Orçamento de disco/CPU, destino externo cifrado de backups e monitor independente do e-mail. Bloqueia garantia operacional, não escrita do código base. |
| Segregação por região/autor e incorporação do portal por outros sites | Gestão | Não alterar regra de autoria/região ou framing por inferência. Manter política vigente até decisão explícita. |

Decisões técnicas já recomendadas neste diagnóstico: outbox local transacional, consumidor separado, deduplicação por evento/destinatário, preservação dos alertas existentes, DTO mínimo próprio para e-mail, quotas por semântica, não repetição automática de escrita incerta, CSP gradual e nenhum Firebase. Notificações não passam a aprovar alterações.

### 7.3 Relação com a PERF-1 pendente

A pendência PERF-1 foi informada no pedido; não foi localizado um plano com esse identificador nos guias/relatórios consultados. Não se presume seu escopo concluído nem se usam resultados históricos como benchmark atual.

- Quotas persistidas adicionam viagens/locks no banco; outbox adiciona inserts e índices. Medir p95/p99, espera de lock, pool e custo por escrita, com carga sintética e sem consultas ao banco habitual.
- Autenticação já consulta o banco a cada requisição. Não substituir por cache de papel/sessão que adie revogação para “ganhar desempenho”.
- Worker deve ter pool/concorrência limitados e orçamento separado, para uma pane de e-mail não esgotar conexões da API. Lotes/índices precisam atender fila e retenção sem scans repetidos de toda a tabela.
- Listagens públicas podem buscar várias páginas (`patrimoniosApi.js:24`), e galeria/mapa disparam vários downloads. Limite por IP excessivamente baixo pode quebrar carregamento legítimo atrás de NAT.
- `Cache-Control: private, no-store` da mídia evita exposição após arquivamento. Melhorar armazenamento/consulta sem removê-lo por conveniência.
- Bcrypt, inspeção/reencodificação e antimalware precisam de limites de CPU/concorrência. A medição define o teto seguro; limitar só requisições não basta.
- Retenção de recibos/eventos reduz volume, mas não pode eliminar evidência pendente nem permitir replay de duplicatas. Otimizar junto do prazo aprovado.
- Carregamento do Maps, fontes e chunks relaciona CSP, privacidade, custo e desempenho. Não introduzir script de desafio externo ou fonte nova sem necessidade.

## 8. Critérios objetivos de homologação

Os cenários abaixo são **futuros**, a executar somente no escopo autorizado de cada entrega, em ambiente isolado. Não foram executados nesta SEC-0C.

| Código | Critério de aceitação |
|---|---|
| H-01 | Inventário de cada método de escrita e produtor operacional aponta quota, autorização, evento esperado ou exceção justificada. Inclui aliases de mídia, reordenação, status em POST/PATCH, senha, logout e retirada de cookie. Nova rota sem classificação é recusada pela verificação de cobertura. |
| H-02 | Por classe configurada, N admissões e N+1 recusada antes do efeito, 429 com `Retry-After` positivo/envelope válido; concorrência e duas APIs respeitam o mesmo orçamento, inclusive após reinício. Conta B no mesmo IP permanece independente enquanto a quota de rede permite. |
| H-03 | Senha atual errada é contabilizada mesmo se a operação for abortada; quota limita bcrypt; senha correta segue política de espera documentada. Ataque de múltiplas redes não elimina defesa de conta. Recuperação autorizada funciona e gera evento, sem bypass por e-mail/IP/UA. |
| H-04 | Login, feedback e toda escrita administrativa impedem duplo disparo síncrono no frontend; 429 preserva campos/foco, informa prazo e bloqueia somente o necessário. Reenvio após incerteza não duplica criações/uploads com recibo idempotente; chave com corpo diferente recebe conflito. |
| H-05 | Cada login ADMIN e EDITOR cria sessão + evento durável antes de resposta, inclusive primeiro/conhecido/suspeito. Matar processo após commit não perde evento. Forçar falha do evento impede nova sessão/credenciais; falha do transporte não impede login. Nenhum acesso comum elimina aviso suspeito devido. |
| H-06 | Cada operação administrativa real, inclusive scripts suportados, produz auditoria/evento/entregas coerentes. No-op, validação falha, dryRun e rollback não notificam sucesso. Testar alteração só em query de URL, senha sem valores, principal anterior, reordenação, lote e arquivo em quarentena. |
| H-07 | Reuso de refresh continua revogando sessão; evento tem durabilidade/reconciliação, inclusive falha exclusiva da outbox. Mudança real de e-mail/perfil/status/senha invalida sessões conforme política; no-op não. EDITOR continua impedido de gerir usuários e publicar, mesmo com storage adulterado. |
| H-08 | Dois workers não reservam simultaneamente a mesma entrega válida; lease expirado é recuperado e worker antigo não sobrescreve resultado novo. Falha entre aceite externo e confirmação local não cria segunda linha interna; potencial duplicata SMTP é registrada como limitação, não reprovação de uma garantia inexistente. |
| H-09 | Pane de transporte por duas horas mantém operações funcionando e entregas recuperáveis; retomada processa backlog sem repetir negócio. Destinatário parcialmente falho é o único reprocessado. Falha final/heartbeat/idade de fila acionam monitor independente e podem ser reprocessados com trilha. |
| H-10 | E-mails incluem ator/perfil/hora e contexto mínimo; localização ausente não é inventada. Nenhum segredo, IP/UA bruto, before/after integral, feedback ou título privado aparece. Dados maliciosos não injetam HTML/cabeçalho/link. Destino revogado não recebe e-mail, destino novo não herda evento antigo silenciosamente. |
| H-11 | Papel API não UPDATE/DELETE/TRUNCATE auditoria/evento nem altera resultado de entrega; worker não lê senha/refresh nem altera negócio. Verificar grants por tabela/coluna, PUBLIC, memberships, ownership e funções; testes negativos somente no banco isolado. Inventário externo futuro usa transação READ ONLY autorizada. |
| H-12 | CSP Report-Only recebe relatos de teste conhecidos e cobre navegação direta, login/refresh, modal, gráficos, mapa/marcadores/geocoder, Poppins, CEP e preview/download. Antes de impor, nenhuma violação legítima pendente nos cenários aprovados e nenhum afrouxamento geral para mascará-las. Swagger público retorna 404 quando desligado. |
| H-13 | Texto cadastrado com marcação maliciosa permanece inerte; links bloqueiam esquemas perigosos. Uploads exercitam teto em cada campo/rota, bytes falsos, arquivo composto inválido, metadados GPS, traversal/symlink, falha de disco e limpeza. Documento suspeito segue política técnica; mídia rascunho/arquivada não fica pública/cacheada. |
| H-14 | Borda de homologação comprova HTTPS/redirect/certificado, IP real e `req.secure`; headers forjados não mudam origem confiável. API não é acessível diretamente ao público. Verificar cabeçalhos também nos erros/locations especiais; HSTS apenas após esses checks. |
| H-15 | Restore ensaiado com dados sintéticos, banco e arquivos, checksums, reaplicação de privilégios e descartes, sem replay indiscriminado de e-mail. Tempo/perda atendem RPO/RTO aprovados. Retenção usa papel próprio, lotes limitados e evidência de execução sem conteúdo sensível. |
| H-16 | Perfil de carga aprovado com PERF-1 registra p95/p99, locks, filas, CPU/memória/disco e ausência de saturação no volume editorial/público combinado. Congelar valores de quota, timeout, concorrência e alarmes antes da ativação; não declarar aprovação apenas por baixa latência em mock. |

Testes futuros devem estender os existentes, concentrados nos contratos alterados. A homologação integrada final deve ter autorização própria para a abrangência necessária; esta etapa não repete as suítes completas dos checkpoints. A existência de teste de integração com skip condicional não prova execução contra PostgreSQL nem identifica automaticamente qual foi o skip informado pelo solicitante.

## 9. Verificações realizadas e limitações

Foram realizadas leituras estáticas com `cmd.exe`, busca de referências/consumidores e conferência de Git; leitura integral do diagnóstico original; confirmação dirigida de rotas, autenticação, quotas, auditoria, transporte, schema/migrations relevantes, SQL de privilégios, Nginx/Compose e scripts ausentes do ZIP; análise complementar dos fluxos e consumidores frontend. Testes existentes foram apenas lidos como evidência de intenção/cobertura. Consultas documentais aos sites oficiais do Nginx, Google Maps e RFC Editor esclareceram semântica de reload, CSP e SMTP; não envolveram a infraestrutura do portal nem envio de dados do projeto.

Não houve acesso ao banco habitual ou descartável, leitura de configurações privadas, execução de código da aplicação, migrations, seeds, retenção, instalação, audit de dependências, testes, lint, build, Vite, Docker, teste ativo contra infraestrutura pública, commit, push ou deploy. A única entrega criada é este relatório. Não foram alterados código, dependências, workflow ou CSS, inclusive `frontend/src/pages/Feedback/Feedback.module.css`.

Limites que permanecem explícitos: estado real de grants e papéis; infraestrutura TLS/proxy; capacidade e comportamento do relay; configuração de geolocalização; conteúdo e restauração dos backups reais; estado do acervo em produção; exploração dinâmica de XSS/arquivos; desempenho e concorrência efetivos. O relatório não declara ausência universal de vulnerabilidades ou conformidade normativa. Essas comprovações estão incorporadas à SEC-6 e às decisões de implantação, sem exigir nova subdivisão do diagnóstico.
