# FB-INT-4 — Homologação funcional simplificada do Feedback

28/11/2026, America/Sao_Paulo. HEAD `7042df4db65d26664181335dafa4176e6e0e6edc`. Node **24.22.1**, cmd.exe. Sem commit, push, deploy ou ativação pública.

## Ajustes locais e preservação

Conferidos `git status` e `git diff` antes de editar. Já estavam modificados `Feedback.jsx` e `Feedback.module.css`. **Nenhum fonte, teste ou configuração versionada foi alterado nesta etapa**; somente este relatório foi acrescentado. Os roteiros e evidências locais ficaram em `.cache/fb_int_4`, ignorado pelo Git.

A comparação do AST do JSX, desconsiderando formatação e espaços de apresentação, não encontrou alteração da lógica. O CSS conserva o ajuste manual do spinner de **0,8 s para 0,9 s por rotação**, além do ajuste de margem do título e reformatação. Esse valor não impõe duração mínima ao envio: o loading continua acompanhando a promessa do cliente. Permanecem os timers do toast de seis segundos e saída de 220 ms, cancelamento por AbortController, trava contra duplicidade, confirmação validada e tratamento de StrictMode.

Os testes existentes pertinentes passaram, incluindo envio/reenvio, duplicidade, desmontagem/cancelamento, confirmação inválida, resultado incerto, timers, pausas, cleanup e StrictMode. Nenhuma regressão da aplicação foi identificada; não foram necessárias correções de produto. Não foi repetida a matriz visual, zoom, contraste ou matriz de permissões já comprovada na [FB-INT-3.2](feedback_integracao_fb_int_3_2.md) e etapas anteriores.

Conferência SHA-256 de **982 arquivos rastreados preexistentes**: nenhum mudou durante esta execução. Preservados os ajustes manuais, testes, perfil `dev:feedback`, comandos `dev`, Home/+25, Histórico, dependências, migrations e flags versionadas falsas. Arquivos de ambiente privados, configuração, segredo sintético e dump desta etapa foram conferidos como ignorados e não rastreados. [Integridade](../.cache/fb_int_4/integridade.json), [comparação dos ajustes](../.cache/fb_int_4/revisao.json).

## Banco existente — somente leitura

O cluster exclusivo `7712578530882550764`, PostgreSQL **18.6**, `127.0.0.1:5558/portal_test`, foi iniciado pelo comando permanente do perfil, com Node 24.22.1. A primeira conferência encontrou **16 feedbacks e 16 recibos**, não os sete da referência anterior. Não se atribui a origem desse acréscimo a esta etapa: nenhum envio foi feito nesse destino.

Os 16 registros de cada tabela foram preservados integralmente. Snapshots em transações READ ONLY, ordenados por chave, produziram os mesmos hashes antes/depois:

- Feedback: `9150ca462fbc6c558d5b14d9fadb8d5c0bae4f783507e0c36317b657bc2b0916`.
- Recibos: `c37526cceaaa386c226805038e6cffea31382a93b81c473c47222f2e13651214`.

As 16 migrations estão concluídas, sem divergência de checksum. A credencial administrativa do perfil serviu apenas à inspeção READ ONLY; o iniciador confirmou separadamente o papel restrito da API, com SELECT/INSERT e sem UPDATE/DELETE nas tabelas de Feedback. Não houve login, descarte, restauração, seed ou migration nesse banco. [Antes e diagnóstico habitual](../.cache/fb_int_4/inspecao_antes.json), [depois](../.cache/fb_int_4/inspecao_depois.json).

## Envio e recuperação reais em outro cluster

Criado um cluster novo, exclusivamente sintético e descartável, após conferir porta livre e diretório inexistente:

| Item | Destino |
| --- | --- |
| PostgreSQL | 18.6; `127.0.0.1:5564` |
| Identificador | `7713356221619086816` |
| Diretório | `.cache/fb_int_4/pgdata` |
| Banco de ensaio / restauração | `portal_test` / `portal_restore` |
| API / frontend temporários | `127.0.0.1:3364` / `http://127.0.0.1:5244` |

Backup inicial antes da preparação; as **16 migrations existentes foram aplicadas uma única vez ao banco novo**, pelo migrator, sem modificar SQL histórico. Aplicados os grants existentes de Feedback, com papel de API restrito. Backup custom antes dos usuários sintéticos e do envio. Credenciais independentes ficaram somente no armazenamento local ignorado. Os roteiros recusam repetir preparação, fixtures, envio e recuperação por marcadores exclusivos.

O perfil permanente continua vinculado ao banco preservado; seus destinos e guardas não foram alterados. O ensaio usou a mesma aplicação, configuração de Feedback e proxy Vite, em processos temporários com variáveis explícitas para o novo cluster. Não carregou o `.env` habitual, não habilitou mocks e bloqueou serviços externos no navegador.

| Verificação real | Resultado |
| --- | --- |
| Um envio de Elogio pelo formulário | **201**, sem Cookie/Authorization no POST; confirmação de sucesso exibida. |
| Persistência SQL | **1 feedback e 1 recibo**, tipo e comentário sintético conferidos. |
| Dashboard com ADMIN sintético | Total **1**. |
| Feedback administrativo | Total **1**, item listado e detalhe com o mesmo comentário do SQL. |
| Retomada de consultas | Nenhum novo POST público; zero exceções JavaScript na execução final. |
| Backup e recuperação | Dump custom restaurado em **portal_restore**, criado vazio; restauração transacional, sem reset ou sobrescrita de base existente. |
| Conferência da recuperação | Hashes de Feedback/recibo e registros de nomes/checksums das **16 migrations** iguais; banco de origem preservado. |

O primeiro roteiro parou após o envio e login porque procurava o antigo parágrafo “Total: 1”; a interface atual usa KPI em `dl`. Corrigido somente o seletor temporário. A retomada executou exclusivamente consultas de Feedback, com novo login sintético, sem repetir o envio já confirmado. Login/logout escrevem sessões apenas no descartável. Não houve falha funcional de persistência.

[Resultado integrado](../.cache/fb_int_4/integrado.json), [log da API](../.cache/fb_int_4/integrado_api.log), [sucesso real](../.cache/fb_int_4/navegador/sucesso_real.png), [Dashboard](../.cache/fb_int_4/navegador/dashboard_real.png), [detalhe](../.cache/fb_int_4/navegador/detalhe_real.png), [recuperação](../.cache/fb_int_4/recuperacao.json). As capturas documentam o fluxo; não representam nova auditoria visual ou de acessibilidade.

## PostgreSQL 17, retenção e limites operacionais

Somente PostgreSQL 18 foi encontrado na instalação local; Docker não conseguiu conectar ao daemon. Não foi instalada infraestrutura adicional. A integração histórica exclusiva **PostgreSQL 17 permaneceu em skip**; o ensaio real PostgreSQL 18 acima não a substitui.

Revisados `backend/docs/operacao_feedback.md`, `backend/scripts/descartar_feedback.js` e os grants existentes. O mecanismo prevê 180 dias para contribuições, 24 horas para recibos, consultas que ignoram vencidos e descarte em lote transacional limitado. A CLI confere identidade, papel dedicado, autorização explícita e backup recente; não instala agendamento. **Seu validador exige PostgreSQL 17**, portanto não foi executado descarte no PostgreSQL 18 nem contornada a proteção.

A recuperação pontual real comprovou o conteúdo do backup sintético em outra base. Não homologa recuperação de produção, reexecução de exclusões após restauração, descarte de vencidos ou política institucional de backups. Esses itens permanecem pendentes do ambiente adequado e das aprovações correspondentes. A indisponibilidade do PostgreSQL 17 não bloqueia o desenvolvimento independente do frontend.

## Validação final

| Verificação | Resultado |
| --- | --- |
| Feedback/Notificação/Contato/cliente público | **110/110**, cinco arquivos; 33,58 s; exit 0. |
| Suíte completa frontend | **947/947**, **54/54 arquivos**; 278,56 s; exit 0. Nenhum teste anterior alterado. |
| Backend pertinente | **16 aprovados**, zero falhas, **1 skip** PostgreSQL 17; 7,37 s; exit 0. |
| Lint frontend e backend | Ambos exit 0, sem mensagens. |
| Build | Exit 0; 1.480 módulos; 5,70 s; principal 768,80 kB, gzip 218,22 kB. |
| `git diff --check` | Exit 0; somente avisos de normalização futura LF/CRLF. |

Os testes automatizados utilizam fixtures/adapters e cenários em memória; não são evidência de persistência real. A persistência foi comprovada separadamente pelo navegador/API/SQL. Mantidos os avisos de build sobre chunk acima de 500 kB, importação estática/dinâmica de `PatrimonioEditor` e tempo de plugins.

Logs: [direcionados](../.cache/fb_int_4/direcionados_final.log), [suíte](../.cache/fb_int_4/suite_final.log), [backend](../.cache/fb_int_4/backend_final.log), [lint frontend](../.cache/fb_int_4/lint_frontend_final.log), [lint backend](../.cache/fb_int_4/lint_backend_final.log), [build](../.cache/fb_int_4/build_final.log).

Comandos executados com `.cache/d4_final/node24/node.exe`; a partir de `frontend`:

```bat
..\.cache\d4_final\node24\node.exe node_modules\vitest\vitest.mjs run test/FeedbackNotificacao.test.jsx test/Feedback.test.jsx test/ContatoFoco.test.jsx test/ContatoGeometria.test.js test/feedbackPublicoApi.test.js --maxWorkers=2
..\.cache\d4_final\node24\node.exe node_modules\vitest\vitest.mjs run --maxWorkers=2
..\.cache\d4_final\node24\node.exe node_modules\eslint\bin\eslint.js .
..\.cache\d4_final\node24\node.exe node_modules\vite\bin\vite.js build
```

Backend: ESLint completo e `node --test --test-concurrency=1 test/feedback.test.js test/feedbackSeguranca.test.js test/feedback.integration.test.js`, pelo wrapper isolado `.cache/fb_int_4/executar.cjs backend`, com URL sentinela inacessível, flags falsas e sem leitura do `.env` habitual. `git diff --check` na raiz.

## FB-INT-5 — diagnóstico somente leitura para localhost:5173

O banco habitual `localhost:5432/patrimonio_guarulhos`, cluster `7691813685054358780`, usa **PostgreSQL 18.6**. Foram feitas somente consultas em transações READ ONLY, sem ler mensagens desse banco. Possui as **16 migrations concluídas**, nenhuma pendente ou checksum divergente. As tabelas de Feedback existem: não é necessário presumir nova migration para habilitar a funcionalidade.

**Impedimento atual:** a conexão habitual usa superusuário, com CREATEDB, CREATEROLE e BYPASSRLS e permissões de UPDATE/DELETE. Os papéis `portal_api`, `portal_migrator` e `portal_feedback_operador` não existem nesse cluster. Sua exclusividade permanece não comprovada. Não é adequado simplesmente ligar as flags nessa conexão.

Requisitos a resolver na FB-INT-5, sem implementação nesta entrega:

1. Definir destino local autorizado e política de uso do banco habitual; obter backup antes de alterações autorizadas. Separar papel de API e migrator, aplicar os privilégios mínimos sem comprometer outros módulos. API deve ter SELECT/INSERT e não UPDATE/DELETE nas tabelas de Feedback; operador de retenção separado, com acesso apenas às colunas necessárias. Não conceder permissões ou aplicar migrations automaticamente neste banco.
2. No ambiente privado do Vite: `VITE_FEEDBACK_ATIVO=true`; conservar `VITE_API_BASE_URL=http://localhost:3333/api` para o cliente administrativo. Atualmente a flag está ausente. Reiniciar Vite após mudança e garantir porta **5173**; outra porta muda a origem validada.
3. No ambiente privado da API: `NODE_ENV=development`, `MOCK_DATA=false`, `FEEDBACK_RECEBIMENTO_ATIVO=true`, `FEEDBACK_CONSULTA_ATIVA=true`, `FEEDBACK_ORIGEM=http://localhost:5173`, `FEEDBACK_TRANSPORTE=http-local`, `FEEDBACK_AVISOS_ACEITOS=feedback-v1`, ID de chave e chave HMAC própria de 32 bytes em hexadecimal. Essas configurações de Feedback estão ausentes. `PORT=3333` e `CORS_ORIGIN=http://localhost:5173` já estão presentes; não ampliar confiança de proxy.
4. Configurar `DATABASE_URL` restrita e manter segredos somente no backend. Preservar chaves antigas durante a janela de idempotência; nenhuma chave deve ir para `VITE_*`, relatórios ou Git. Escolha/geração de chaves e alterações de conexão ficam para a etapa autorizada.
5. O POST público continua relativo a `/api/feedback`. O proxy Vite já aponta por padrão a `http://127.0.0.1:3333`, com `changeOrigin:false`, compatível com o backend nessa porta e preservação de Host/Origin `localhost:5173`. Se a API usar outro destino, exportar `FEEDBACK_PROXY_TARGET` no processo; colocá-la apenas no `.env.local` não a disponibiliza ao `process.env` dessa configuração. Não confundir esse destino com `VITE_API_BASE_URL`.
6. PostgreSQL 18 possui evidência funcional, mas a CLI de retenção/suíte histórica exige 17; decidir o ambiente operacional adequado sem retirar guardas. `npm run dev` continua **vite** no frontend e **nodemon src/server.js** no backend. O perfil `dev:feedback` e seus arquivos privados permanecem intactos.

[Diagnóstico de configuração e papéis, sem segredos](../.cache/fb_int_4/diagnostico_5173.json). Nenhuma variável habitual ou flag versionada foi alterada.

## Encerramento

Homologação funcional complementar concluída no ambiente disponível, com **947 testes preservados**, envio e recuperação reais em PostgreSQL 18 e integridade dos **16 feedbacks/16 recibos preexistentes**. PostgreSQL 17 e descarte real permanecem pendentes de infraestrutura; aviso, retenção e responsabilidades definitivas continuam dependentes de aprovação institucional. Docker/Nginx/HTTPS, acessibilidade ampla e auditoria geral não foram reexecutados.

Edge headless e controle de início/parada do PostgreSQL exigiram execução fora do sandbox Windows; aprovações automáticas permitiram as ações. A falha inicial de partida no sandbox foi de token restrito, antes de iniciar o servidor; não houve repetição de escrita de dados falhada. API, frontend, navegador e os dois clusters iniciados nesta etapa foram encerrados. Dados, dumps e credenciais sintéticas permanecem em armazenamento ignorado; nenhuma exclusão foi feita. Não executar novamente os roteiros de preparação ou envio. Evidências locais não acompanham um clone.
