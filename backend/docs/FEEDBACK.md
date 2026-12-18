# Feedback

Formulário público de Feedback, consulta administrativa, retenção e desenvolvimento local. A funcionalidade está implementada no código e é **desativada por padrão**; não há aprovação de produção documentada e depende de itens institucionais descritos abaixo ([Planejamento](../../docs/PLANEJAMENTO.md#funcionalidades-em-validação)).

## Escopo implementado

- Backend: persistência, `POST` idempotente, consultas `ADMIN`, agregações, retenção, privilégios, modo demonstração (migration `20261102120000_add_feedback`).
- Frontend: formulário na página `/contato` (a rota `/feedback` existe e a navegação aponta ao formulário de Contato) com *spinner* e notificação de sucesso; página administrativa `/admin/feedback` e indicadores no Dashboard, apenas para `ADMIN` ([Arquitetura do frontend](../../frontend/docs/ARQUITETURA.md)).
- **Fora do escopo:** nota, contato do autor, estado de tratamento, moderação, `PATCH`/`DELETE` HTTP e novas ações de `AuditLog`. O recibo confirma o *commit*, não a permanência do comentário nem a leitura pela equipe.

## Configuração e suspensão

`FEEDBACK_RECEBIMENTO_ATIVO=false` e `FEEDBACK_CONSULTA_ATIVA=false` são os padrões. Sem configuração de ingestão, a aplicação inicia sem segredos novos, não consulta as tabelas e responde `FEEDBACK_DESATIVADO` ao `POST`. Com a consulta desativada, o `GET` administrativo retorna `disponivel:false, motivo:DESATIVADA` depois da autenticação e da validação.

| Variável | Conteúdo |
| --- | --- |
| `FEEDBACK_ORIGEM` | Origem exata, sem caminho, credenciais ou barra final |
| `FEEDBACK_TRANSPORTE` | `https`; `http-local` somente para *loopback* fora de produção |
| `FEEDBACK_AVISOS_ACEITOS` | Versões do aviso separadas por vírgula (por exemplo, `feedback-v1`); o texto institucional ainda depende de aprovação |
| `FEEDBACK_CHAVE_ATUAL` | ID da versão usada em novos recibos |
| `FEEDBACK_CHAVES_JSON` | Array privado com 1–4 objetos `{id, segredo}`; segredo aleatório de 32 bytes em hexadecimal |
| `VITE_FEEDBACK_ATIVO` | Controla apenas a descoberta visual no frontend (padrão `false`) |

Não reutilize o segredo JWT ou o de métricas (a configuração os recusa). Nunca coloque o segredo em `VITE_*`, Git, URL ou logs. Esta documentação não fornece chave utilizável.

- **Suspender novos envios:** altere apenas `FEEDBACK_RECEBIMENTO_ATIVO=false` e preserve origem, avisos e chaves por 24 h; recibos válidos continuam confirmados por replay. Retirar a configuração inteira desabilita também essa leitura mínima.
- **Rotação:** adicione uma versão com segredo novo, mude `FEEDBACK_CHAVE_ATUAL` e conserve as antigas até expirar o último recibo (24 h após a última escrita da versão). Nunca reutilize um ID para outro segredo. Falta da chave HMAC antiga retorna 503 e nunca autoriza duplicação.
- Com `MOCK_DATA=true`, segredos são efêmeros e as respostas incluem `demonstracao:true` ([Demonstração](DEMONSTRACAO.md)).

## Contratos

`tipo` aceita `ELOGIO`, `SUGESTAO` ou `PROBLEMA`. A mensagem é normalizada em NFC, com CRLF convertido para LF e espaços externos removidos; aceita de 1 a 2000 pontos de código, sem controles inválidos. `avisoVersao` aceita de 1 a 40 caracteres alfanuméricos, hífen ou sublinhado. Campos desconhecidos são recusados.

- `POST /api/feedback`: JSON estrito `{tipo, mensagem, avisoVersao}`; cabeçalhos `Origin`, `X-Portal-Feedback: 1` e `Idempotency-Key` (32 bytes aleatórios em base64url canônica, 43 caracteres). O cliente omite credenciais/cookies, preserva chave e corpo em resultado incerto e não reenvia automaticamente após 24 h. 201 confirma *commit*; 200 confirma *replay*; 409 distingue chave reutilizada, envio expirado e aviso desatualizado; 503 pode representar resultado incerto (repetir somente com a mesma chave e o mesmo corpo na janela). O roteador público precede o CORS/parser geral e controla *preflight*, caminhos, cabeçalhos, JSON UTF-8, compressão e limite de 16 KB.
- `GET /api/admin/feedback`: `inicio`, `fim`, `tipo?`, `pagina=1`, `limite=20`; não retorna a mensagem.
- `GET /api/admin/feedback/resumo`: `inicio`, `fim`, `tipo?`, `granularidade=dia|mes`; contagens como *strings* decimais, três tipos, série e `notas.disponivel=false`.
- `GET /api/admin/feedback/:id`: UUID, sem *query*; a mensagem aparece somente no detalhe `ADMIN`.

Datas civis inclusivas de `America/Sao_Paulo`, até 366 dias, fim não futuro; ordenação por data e UUID decrescentes; *snapshot* `RepeatableRead` somente leitura por consulta. Erros de banco não viram conjuntos vazios. O texto é **dado**: exiba como texto escapado, sem HTML/Markdown executável nem busca automática de links.

Quotas por processo: 5/min e 20/hora por rede e 60/min global (IPv6 em /64; *buckets* por HMAC efêmero, até 10.000 redes por uma hora, sem IP persistido). O reinício zera os limites e réplicas multiplicam a quota; aprove proteção compartilhada ou de borda antes de usar múltiplas réplicas. Origin/Host/cabeçalho próprio **não autenticam humanos**; não há CAPTCHA, Redis nem identificação de visitante.

## Retenção e privilégios

- Prazos técnicos provisórios: Feedback por 180 dias e recibos por 24 h, contados pelo servidor; a consulta ignora vencidos mesmo se a limpeza atrasar. A FK `ON DELETE SET NULL` permite excluir um Feedback e conservar o recibo sem texto.
- A API recebe apenas SELECT/INSERT nas duas tabelas. `backend/scripts/sql/permissoes_feedback.sql` concede ao `portal_feedback_operador` DELETE e leitura apenas das colunas necessárias ao descarte (sem mensagem, aviso, HMAC, usuários ou métricas). Há registro de privilégios restritos aplicados no desenvolvimento habitual; isso não comprova a preparação de outros ambientes.
- Descarte: `node scripts/descartar_feedback.js conferir` (cluster, versão, papel e contagem em `READ ONLY`, sem conteúdo) e `executar` (até 500 recibos e 500 registros vencidos por transação). Exige `FEEDBACK_OPERACAO_URL` com papel dedicado, `FEEDBACK_OPERACAO_HOST/PORTA/BANCO/CLUSTER` conferidos (sem *fallback* para `DATABASE_URL`; o destino `patrimonio_guarulhos` é bloqueado pelo script), backup recente (`FEEDBACK_BACKUP_PATH`, até 24 h; não certifica restauração) e `FEEDBACK_DESCARTE_AUTORIZADO=1` somente no processo autorizado. Não há *loop*, *timer* ou agendamento instalado; uma falha encerra a operação e não deve ser repetida, resetada ou reparada sem autorização.
- Antes de ativar: definir equipe responsável, aviso, fundamento aplicável, exclusões individuais e política de backups (proposta ainda sujeita a aprovação: logs e backups por até 30 dias). Restaurações devem reaplicar o descarte e as exclusões autorizadas antes de reabrir leitura/recebimento. Esta documentação **não** certifica conformidade jurídica.
- Logs usam a lista positiva e não incluem mensagem, chave, IP, cookie, SQL ou objeto de erro bruto.

## Homologação exclusiva e CI

`compose.feedback.test.yml` é autônomo (PostgreSQL 17, publicação só em *loopback*, volume `pg_feedback_test`, papéis restritos além do *bootstrap*) e **não deve ser combinado** com o Compose normal. A base chama-se `portal_test` por compatibilidade, mas pertence a cluster, projeto e volume novos. Antes do `up`, confirme a ausência do contêiner e do volume; forneça cinco senhas efêmeras distintas (`TEST_POSTGRES_PASSWORD`, `TEST_API_PASSWORD`, `TEST_MIGRATION_PASSWORD`, `TEST_METRICAS_PASSWORD`, `TEST_FEEDBACK_PASSWORD`), `TEST_POSTGRES_PORT` e `TEST_COMPOSE_PROJECT=portal_feedback_f2_<identificador_novo>`, mais as URLs exclusivas e `TEST_DATABASE_EXCLUSIVE=1`, `SECURITY_TEST_DATABASE_EXCLUSIVE=1`, `FEEDBACK_TEST_EXCLUSIVE=1`. O `DATABASE_URL` do *runner* aponta a um sentinela inacessível. Em `backend/`: `node scripts/homologar_feedback.js completo`. O *harness* confere Docker, projeto/volume, cluster PostgreSQL 17, papéis e zero tabelas; aplica as migrations duas vezes; restringe *grants*; gera backup sintético privado; executa a suíte e confere integridade e *checksums*. Evidências privadas ficam em `.cache/feedback_f2/` — não as publique. O CI usa esse caminho ([Qualidade](../../docs/QUALIDADE.md#integração-contínua)). Outros validadores: `homologar_feedback_f4.js` e `validar_feedback_f4.js`.

## Desenvolvimento local

### Ambiente habitual

O registro de 28/11/2026 documenta Feedback habilitado no desenvolvimento habitual com PostgreSQL 18.6, API em `http://127.0.0.1:3333` e frontend em `http://localhost:5173`. Use `npm run dev` em cada pasta com os arquivos privados já configurados. Recebimento, consulta e formulário foram habilitados nesse ambiente, mantendo métricas desligadas. O envio sintético e a persistência foram registrados; a conferência visual autenticada pelo responsável permanece pendente. Esse registro não atesta o estado atual de um banco nem autoriza novas gravações.

A configuração privada usa papel de API restrito, origem exata do frontend e transporte `http-local`. Os exemplos versionados continuam desligados. Não substitua uma configuração existente pelos exemplos para iniciar o portal.

### Perfil isolado opcional

Existe um perfil local **específico de uma máquina**, iniciado por `backend/scripts/feedback_local.cjs` (`feedback:banco`, `feedback:conferir`, `feedback:backup`, `feedback:parar`, `dev:feedback` no backend e `dev:feedback` no frontend). Ele depende de arquivos privados ignorados pelo Git (`backend/.env.feedback.local`, `frontend/.env.feedback.local`, `.secrets/feedback_local/`) e de um cluster PostgreSQL exclusivo identificado por diretório, porta e identificador de cluster; **recusa** destinos diferentes, papel administrativo e permissões de UPDATE/DELETE nas tabelas de Feedback. Não cria banco, não aplica migrations, seeds, permissões nem *reset*.

- Use cmd.exe e Node compatível (24). Abra a página de contato em `http://127.0.0.1:<porta>/contato` com `127.0.0.1` (não `localhost`): origem, `Host` e `Origin` precisam coincidir.
- Variáveis do perfil: no Vite, `VITE_FEEDBACK_ATIVO=true`, `VITE_API_BASE_URL`, `FEEDBACK_PROXY_TARGET` e `VITE_METRICAS_ATIVAS=false`; na API, `NODE_ENV=development`, `MOCK_DATA=false`, `CORS_ORIGIN`, `TRUST_PROXY_IPS` vazio, `FEEDBACK_RECEBIMENTO_ATIVO=true`, `FEEDBACK_CONSULTA_ATIVA=true`, `FEEDBACK_ORIGEM`, `FEEDBACK_TRANSPORTE=http-local`, `FEEDBACK_AVISOS_ACEITOS=feedback-v1`, `FEEDBACK_CHAVE_ATUAL` e `FEEDBACK_CHAVES_JSON`. O cliente público usa `/api/feedback`, não `VITE_API_BASE_URL`.
- **Não apague o diretório de dados do cluster local** (no perfil original, `.cache/fb_int_1/pgdata`): ele guarda o banco persistente reutilizado; mover é operação separada. Faça backup antes de novas sessões de gravação; o backup custom fica em `.secrets/feedback_local/backups`. Não regenere chaves a cada início nem remova chaves antigas durante a janela de idempotência.
- Parar: `Ctrl+C` nos dois terminais e `npm run feedback:parar`. Para voltar ao ambiente habitual, use `npm run dev`.
- `EDITOR` não acessa o Feedback administrativo (403); sem autenticação, 401.

O perfil e as validações associadas **não** constituem homologação de produção, de HTTPS nem aprovação institucional.
