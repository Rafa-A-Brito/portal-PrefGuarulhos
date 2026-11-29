# FB-INT-5 — Feedback no ambiente habitual de desenvolvimento

Execução iniciada em 28/11/2026; encerramento documental em 29/11/2026, America/Sao_Paulo. HEAD de referência `7042df4db65d26664181335dafa4176e6e0e6edc`. Node **24.22.1**, cmd.exe. Sem commit, push, deploy ou ativação pública.

**Integração local configurada e envio real comprovado com `npm run dev`.** A validação visual autenticada da Dashboard e da página administrativa ficou para o usuário, por sua escolha explícita. Não foi criada conta de teste nem alterada senha existente.

## Autorização, destino e backup

Conferidos `git status`, diff e o diagnóstico da [FB-INT-4](feedback_integracao_fb_int_4.md). Preservadas as alterações manuais de `Feedback.jsx`/CSS, inclusive spinner de 0,9 s, e o relatório anterior ainda não rastreado.

Consultas iniciais READ ONLY confirmaram `localhost:5432/patrimonio_guarulhos`, cluster **7691813685054358780**, PostgreSQL **18.6**, 16 migrations concluídas, sem pendência ou divergência de checksum. O servidor escuta em todas as interfaces; ausência de outras conexões naquele instante não foi tomada como prova de exclusividade. **O usuário confirmou expressamente a exclusividade e autorizou backup, criação de papéis, concessões, configuração privada e um envio sintético** antes da intervenção.

Antes de alterar o banco, foram guardados em `.secrets/fb_int_5`, ignorado e não rastreado:

- `antes.dump`: backup custom do banco habitual.
- `papeis_antes.sql`: inventário dos papéis, sem hashes de senha.
- `backend_antes.env` e `frontend_antes.env`: cópias privadas das configurações anteriores.

Não houve restauração, reset, exclusão, transferência dos feedbacks isolados ou execução de migrations. Backup/recuperação não foram reensaiados, conforme o escopo.

## Papéis e preservação dos módulos

Os quatro papéis abaixo foram criados sem superusuário, CREATEDB, CREATEROLE, REPLICATION, BYPASSRLS ou memberships. As concessões foram aplicadas em transação, com limites de espera/execução, sem alterar contas existentes ou conceder poderes administrativos à API.

| Papel | Escopo preparado |
| --- | --- |
| `portal_api` | Conexão da aplicação. SELECT/INSERT em Feedback, recibos e auditoria; **sem UPDATE/DELETE/TRUNCATE nessas tabelas**. Sem CREATE no schema nem acesso a `_prisma_migrations`. CRUD nas tabelas operacionais do acervo/autenticação; métricas mantêm os privilégios específicos previstos nos scripts existentes. |
| `portal_migrator` | Proprietário das **29 tabelas e sete enums** antes pertencentes a `postgres`; USAGE/CREATE no schema, separado da API. Nenhuma migration executada. |
| `portal_feedback_operador` | DELETE e SELECT somente das colunas de identificação/expiração necessárias ao descarte. Sem leitura de mensagem ou de usuários. |
| `portal_metricas_operador` | Papel operacional separado para os grants de métricas já existentes; não lê Feedback. Nenhuma operação ou agendamento de métricas foi iniciado. |

A transferência de propriedade permite futuras migrations pelo migrator sem conceder ownership à API. O proprietário do banco/schema e os papéis preexistentes não foram trocados; não houve revogação ampla de acessos da equipe, alteração de memberships ou concessões genéricas para objetos futuros. Após futuras migrations, os grants específicos devem ser revisados pelo responsável.

As verificações dos privilégios efetivos foram feitas em READ ONLY com cada conexão. Os mecanismos PostgreSQL 17 de retenção permanecem intactos: criar o papel não autoriza executá-los em PostgreSQL 18. [Privilégios](../.cache/fb_int_5/privilegios.json), [diagnóstico inicial](../.cache/fb_int_5/diagnostico.json).

## Configurações privadas realizadas

| Arquivo | Alteração |
| --- | --- |
| `backend/.env` | `DATABASE_URL` passa a usar `portal_api`; `NODE_ENV=development`, `MOCK_DATA=false`; recebimento/consulta habilitados; origem `http://localhost:5173`, transporte `http-local`, aviso `feedback-v1`; chave HMAC aleatória própria, mantida para os recibos desse ambiente. |
| `frontend/.env.local` | Acrescentado `VITE_FEEDBACK_ATIVO=true`. Preservado `VITE_API_BASE_URL=http://localhost:3333/api`. |
| `.secrets/fb_int_5/migrations.env` | Credencial do migrator separada; não é carregada por `npm run dev`. |
| `.secrets/fb_int_5/config.json` | Credenciais privadas dos papéis novos e referência do destino. Não é carregado pelo frontend. |

Preservados `PORT=3333`, `CORS_ORIGIN=http://localhost:5173`, JWT, configuração de autenticação e demais variáveis habituais. O processo da API recebe a URL de aplicação restrita, sem a URL do migrator. Não há segredo em `VITE_*`.

O proxy Vite existente já atende `/api/feedback` em `http://127.0.0.1:3333`, com **`changeOrigin:false`**, preservando Host/Origin do frontend. Nenhuma mudança no proxy foi necessária. `FEEDBACK_PROXY_TARGET` não precisou ser configurada; o cliente administrativo continua usando sua URL habitual. Exemplos e flags versionadas continuam desativados.

O perfil `dev:feedback`, seus arquivos privados e banco `127.0.0.1:5558` não foram alterados nem acessados nesta etapa. Seus 16 feedbacks/recibos não foram copiados para o habitual. O banco isolado não foi iniciado para repetir verificações anteriores.

## Evidências reais em localhost:5173

Os servidores anteriores ocupavam a porta 3333. O usuário escolheu encerrá-los nos próprios terminais; somente após confirmar as portas livres a automação iniciou os comandos **`npm run dev`** originais, com Node 24.22.1 no PATH. Não foi usado o perfil temporário `dev:feedback` para substituir esses comandos.

| Verificação | Resultado |
| --- | --- |
| `localhost:5173/contato` | Formulário disponível; um envio de Sugestão retornou **201** e apresentou confirmação de sucesso. |
| Persistência no habitual | **0 → 1 feedback; 0 → 1 recibo**. Comentário sintético e tipo confrontados com SQL. Nenhum reenvio. |
| `/admin` e `/admin/feedback` sem sessão | Exigem login, como previsto. |
| Lista/resumo/detalhe HTTP sem credencial | **401** nos três endpoints. |
| Lista/resumo/detalhe pelo serviço real | Leituras READ ONLY com a conexão restrita: total **1**, uma sugestão e detalhe correspondente ao SQL. **Não equivale a login ou HTTP autenticado.** |
| APIs públicas habituais | Patrimônios, regiões, exposições e novidades retornaram **200** usando a nova conexão. |
| Navegador | Zero exceções JavaScript no roteiro concluído. Sem repetição da matriz visual ou zoom. |

[Resultado HTTP/navegador](../.cache/fb_int_5/validacao.json), [consulta real do serviço](../.cache/fb_int_5/consultas.json), [captura do sucesso](../.cache/fb_int_5/navegador/contato_sucesso.png), [Vite habitual](../.cache/fb_int_5/frontend_dev.log).

Antes de qualquer login, uma comparação local constatou que a senha ADMIN de bootstrap no `.env` não corresponde ao hash da conta. A primeira pré-conferência parou antes de alterar o banco; não houve tentativa de login falhada nem repetição de escrita falhada. O usuário optou por **validar o login manualmente**. Nenhuma conta foi criada e nenhuma senha foi redefinida. ADMIN/EDITOR continuam cobertos pelos testes existentes com fixtures; não se alega nova homologação HTTP autenticada desses perfis no banco habitual.

Hashes das 29 tabelas foram idênticos antes/depois da preparação dos papéis. Após o ensaio público, **27 tabelas permaneceram idênticas**, incluindo usuários, sessões, Histórico, acervo e migrations; somente Feedback/recibo receberam o registro autorizado. [Integridade final](../.cache/fb_int_5/integridade.json).

## Testes e verificações

| Verificação | Resultado |
| --- | --- |
| Direcionados frontend: Feedback, Notificação, Contato e cliente público | **110/110**, cinco arquivos, 33,13 s; exit 0. |
| Backend pertinente | **16 aprovados**, zero falhas, **1 skip** da integração PostgreSQL 17; 7,79 s; exit 0. |
| Lint frontend/backend | Ambos exit 0, sem mensagens. |
| Build após habilitação privada | Exit 0, 3,11 s; mantidos avisos de chunk >500 kB e importação estática/dinâmica de `PatrimonioEditor`. |
| `git diff --check` | Exit 0; somente avisos Git de normalização futura LF/CRLF. |

Logs: [direcionados](../.cache/fb_int_5/direcionados_final.log), [backend](../.cache/fb_int_5/backend_final.log), [lint frontend](../.cache/fb_int_5/lint_frontend_final.log), [lint backend](../.cache/fb_int_5/lint_backend_final.log), [build](../.cache/fb_int_5/build_configurado.log), [diff](../.cache/fb_int_5/diff.log).

Os testes automatizados usam fixtures e não comprovam persistência; a prova real está descrita separadamente. **A suíte completa não foi repetida:** não houve alteração de código ou configuração versionada. Os **947 testes existentes foram preservados integralmente**; 947/947 permanece o checkpoint integral da FB-INT-4, não uma nova execução desta etapa. Nenhum teste foi modificado.

A conferência de 988 arquivos preexistentes encontrou somente `backend/.env` e `frontend/.env.local` alterados por esta execução. Todos os fontes, configurações versionadas, Home/+25, Histórico, perfil isolado e ajustes manuais ficaram intactos. Somente este relatório é acrescentado à entrega versionável; roteiros e evidências ficam em `.cache/fb_int_5` e não acompanham um clone.

## Comandos definitivos e conferência manual

Em dois terminais **cmd.exe**, partindo da raiz do repositório. Para usar o Node 24.22.1 já disponível nesta máquina, ajuste o PATH em cada terminal antes de entrar na pasta:

Backend:

```bat
set "PATH=%CD%\.cache\d4_final\node24;%PATH%"
cd backend
npm run dev
```

Frontend:

```bat
set "PATH=%CD%\.cache\d4_final\node24;%PATH%"
cd frontend
npm run dev
```

Com Node 24.22.1 já no PATH, basta `npm run dev` em cada pasta. Não é necessário instalar dependências, iniciar o banco isolado, executar migrations ou usar scripts temporários. O serviço PostgreSQL habitual deve estar disponível na porta 5432.

Abrir **http://localhost:5173/contato**. Usar `localhost`, pois `127.0.0.1:5173` é outra origem. Confirmar que Vite abriu exatamente em 5173: se a porta estiver ocupada, liberar o servidor anterior em vez de usar a porta alternativa automática. Reiniciar os processos após alterações de `.env`.

Para concluir a validação manual escolhida pelo usuário: entrar em `/admin/login` com sua conta ADMIN válida, acessar `/admin` e `/admin/feedback`, conferir a sugestão sintética no recorte que inclui 28/11/2026 e abrir seu detalhe. Não usar a senha de bootstrap desatualizada como referência nem copiá-la para mensagens. Os servidores de validação foram encerrados; o PostgreSQL habitual permaneceu disponível.

## Reversão e pendências

Para suspender Feedback localmente, mudar `VITE_FEEDBACK_ATIVO=false` em `frontend/.env.local` e `FEEDBACK_RECEBIMENTO_ATIVO=false` em `backend/.env`, reiniciando ambos. Desligar `FEEDBACK_CONSULTA_ATIVA` também, se a consulta deva parar. **Conservar origem, chaves e a conexão restrita**: recibos válidos podem ser confirmados durante a janela de idempotência. Não apagar registros nem regenerar/remover a chave durante essa janela.

As cópias anteriores dos ambientes permitem comparar/restaurar valores específicos, mas não devem ser copiadas indiscriminadamente sobre alterações posteriores. Em particular, não voltar a usar a conexão superusuária como configuração definitiva da aplicação. A reversão de ownership/grants, se necessária, é intervenção separada com backup atualizado e destino conferido; não executar DROP ROLE, REASSIGN OWNED, restauração ou exclusão automática. Os backups e papéis novos permanecem preservados.

Pendências: validação visual autenticada pelo usuário; PostgreSQL 17 e operação de retenção no ambiente adequado; aprovações institucionais de aviso, retenção e responsabilidades. Não houve flexibilização das travas de PostgreSQL 17, agendamento de descarte, auditoria geral, alteração de design ou ativação pública. A aplicação funciona localmente com as flags privadas; os padrões versionados seguem desligados.

## Complemento — simplificação da página administrativa Feedback

29/11/2026. Após a validação manual informada pelo usuário, removida a redundância visual entre a página de Feedback e a Dashboard. Checkout inicialmente limpo, HEAD `1f8189378ec6425d318c9d089e327d9668520759`. Sem commit, push ou deploy.

- `AdminFeedback.jsx` usa os componentes compartilhados com `exibirGraficos={false}` e `exibirGranularidade={false}`. Permanecem os quatro indicadores, filtros de data/tipo, validações, atualização, cancelamento, listagem, paginação e modal. A lista é o painel imediatamente seguinte ao resumo; notas de retenção e horários de consulta foram mantidos.
- `FeedbackDashboard.jsx` permite omitir as duas séries, suas tabelas de valores exatos e a nota específica dos períodos dos gráficos. O padrão continua habilitado: a Dashboard preserva indicadores, gráficos, tabelas e atualização, sem mudança em `AdminDashboard.jsx`, `SecaoFeedback.jsx` ou `FeedbackGraficos.jsx`.
- `FiltrosFeedback.jsx` permite omitir somente o seletor de granularidade e ajusta a legenda para “Tipo”. O estado/contrato continua com `granularidade: "dia"`, inclusive ao aplicar, atualizar e limpar filtros. Serviços e validadores não foram modificados.
- `AdminFeedback.module.css` acrescenta apenas duas classes locais: período ocupa duas frações e tipo uma; o seletor de tipo ocupa toda sua coluna. Os breakpoints existentes continuam empilhando os blocos/campos. Nenhum estilo global foi alterado.
- Somente `AdminFeedback.test.jsx` foi adaptado: as asserções antes ligadas às linhas das tabelas gráficas agora verificam os valores dos quatro indicadores, inclusive BigInt, filtro aplicado, atualização e limpeza. Verifica também ausência de gráficos/tabelas no resumo, ausência do seletor e ordem dos painéis. Nenhum caso de teste foi excluído; a cobertura mensal do contrato permanece nos testes dos validadores.

Validação com Node **24.22.1**, sem acesso a banco ou nova homologação de infraestrutura/acessibilidade:

| Verificação | Resultado |
| --- | --- |
| Direcionados: AdminFeedback, SecaoFeedback, AdminDashboard e feedbackDashboard | **69/69**, quatro arquivos; 39,89 s; exit 0. Incluem preservação dos gráficos/tabelas e atualização da Dashboard. |
| Suíte frontend completa | **947/947**, **54/54 arquivos**, 227,25 s, exit 0; checkpoint integralmente preservado. |
| Lint frontend | Exit 0, sem mensagens. |
| Build frontend | Exit 0; 1.480 módulos; 5,23 s. Avisos preexistentes de chunk >500 kB e importação estática/dinâmica mantidos. |
| `git diff --check` | Exit 0; avisos de normalização futura LF/CRLF, sem erro de whitespace. |

Logs locais: [direcionados](../.cache/fb_int_5_simplificacao/direcionados.log), [suíte](../.cache/fb_int_5_simplificacao/suite.log), [lint](../.cache/fb_int_5_simplificacao/lint.log), [build](../.cache/fb_int_5_simplificacao/build.log). Executados Vitest `run --maxWorkers=2` (direcionados e completo), ESLint `.` e Vite `build`, com os executáveis já instalados em `frontend/node_modules`.

Backend, APIs, banco, migrations, permissões, ambientes privados, formulário público, spinner e toast permanecem fora desta alteração. Os testes utilizam fixtures; não foi repetido envio real, login ou consulta de banco. Não foi realizado novo ensaio visual em navegador. Este complemento registra a simplificação, sem substituir as evidências e pendências da integração local acima.
