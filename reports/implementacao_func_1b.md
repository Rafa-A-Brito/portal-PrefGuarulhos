# FUNC-1B — Gerenciamento administrativo dos acordeões

29/11/2026, America/Sao_Paulo. Branch `development/backend`, HEAD inicial `f9803d89c7d91dd397f31780b620c8ab993615ae`. O único arquivo local pendente inicialmente era [diagnostico_func_1a.md](diagnostico_func_1a.md), preservado. Sem commit, push ou deploy.

## Resultado e alterações

Implementado o gerenciamento no **PatrimonioEditor compartilhado**, utilizado pelo painel e pelo modal da ficha pública. Reutilizados `PatrimonioDetalhe`, o GET administrativo e o PATCH existente. Não foram criados endpoints, tabelas ou migrations, nem alterados autenticação ou permissões da aplicação.

| Área | Implementação |
| --- | --- |
| Editor | Seção “Conteúdo dos acordeões”, reutilizando os dois textareas principais, com lista separada de seções personalizadas. Adição, edição de título/texto/ícone, confirmação nativa de remoção e botões de ordenação. |
| Ciclo de edição | Coleção integrada ao estado dirty/busy e ao salvamento existente; omitida quando intacta. Campos desabilitados durante operações. IDs e versão recebidos após salvar atualizam a base local. Cadastro novo habilita a coleção depois da criação e recarga por UUID. |
| Leitura administrativa | `buscarPatrimonioAdmin` conserva a coleção persistida, inclusive `[]`, evitando que o fallback público de História/Importância cultural seja interpretado como seções personalizadas para edição. |
| API real | Validação Zod, verificação de pertencimento e ícones, UUIDs novos no servidor, manutenção dos UUIDs existentes e ordem derivada da sequência recebida. Escritas relacionais dentro da transação já existente. |
| Concorrência | Token de conteúdo `detalhesVersao`, comparado após adquirir os locks existentes. Resposta 409 mantém o rascunho local, sem retry automático. |
| Auditoria/Histórico | Evento `PATRIMONIO_UPDATE`, entidade `Patrimonio`, coleção anterior/nova com ID, título, texto, ícone e ordem. Leitura reaplica a mesma lista permitida. Histórico apresenta posição, identidade e conteúdo em texto legível; não usa JSON bruto nem HTML. |
| Mock e Swagger | Mesmo planejamento de IDs/ordem/ícones/conflito no mock; sua alteração só é aplicada depois da auditoria. Schemas OpenAPI ativos documentam coleção, token, limites e limpeza dos textos. |

O público mantém a composição existente: os textos principais precedem as seções personalizadas e a deduplicação considera o conteúdo entre essas origens, não o título. A interface explica a coexistência; não há conversão ou exclusão automática por título. Fatos históricos e patrimônios relacionados continuam em suas estruturas próprias.

Arquivos principais:

- Backend: [patrimonioSchema.js](../backend/src/schemas/patrimonioSchema.js), [patrimonioService.js](../backend/src/services/patrimonioService.js), [detalhesPatrimonio.js](../backend/src/utils/detalhesPatrimonio.js), [auditoria.js](../backend/src/utils/auditoria.js), [catalog.js](../backend/src/mock/catalog.js), [schemas.js](../backend/src/docs/schemas.js).
- Frontend: [ConteudoAcordeoes.jsx](../frontend/src/features/admin/components/ConteudoAcordeoes.jsx), [PatrimonioEditor.jsx](../frontend/src/features/admin/components/PatrimonioEditor.jsx), [PatrimonioEditor.css](../frontend/src/features/admin/components/PatrimonioEditor.css), [adminApi.js](../frontend/src/services/adminApi.js), [formatarAuditoria.js](../frontend/src/features/admin/formatarAuditoria.js).
- Ajuste pontual de lint em [mock/editorial.js](../backend/src/mock/editorial.js): junção de `getRow(id)[tipo]`, antes separado por quebra de linha. A ocorrência já existia no HEAD; não houve alteração da lógica de fatos/ligações.

## Decisões de contrato

`PATCH /api/admin/patrimonios/{id}`:

| Entrada | Semântica |
| --- | --- |
| `detalhes` omitido | Preserva todos os detalhes. |
| `detalhes: []` | Remove somente as seções personalizadas; não limpa História/Importância cultural. Exige token atual. |
| `detalhes: [...]` | Coleção final desejada; registros existentes ausentes são removidos, existentes presentes são atualizados e novos são criados atomicamente. |
| Item com `id` | UUID distinto, já pertencente a este patrimônio. ID inexistente ou de outra ficha é recusado. |
| Item sem `id` | UUID gerado pelo servidor. |
| `ordem` no item de entrada | Não aceita; o servidor deriva `0, 1, 2…` da sequência. A leitura devolve a ordem persistida. |
| `icone` | Opcional/nullable, 1–64 caracteres quando string. Novas chaves devem estar no mapa público; chave desconhecida existente pode ser mantida no mesmo ID, incluindo `localizacao`. `null`/omissão usa o livro padrão. |
| `titulo` / `texto` | Obrigatórios e não vazios após trim; limites de 200 / 20.000 caracteres. Texto literal, sem HTML rico. |
| Limites da coleção | Até 40 itens e 80.000 bytes UTF-8 de JSON serializado. Mantido o limite HTTP geral de 100 KB; conteúdo adicional do formulário também conta nesse limite geral. |
| `historia: null` / `importanciaCultural: null` | Limpa explicitamente o campo no PATCH. Omissão preserva; string vazia continua inválida. POST mantém seu contrato anterior. |

O token é um SHA-256 determinístico dos textos principais e da coleção ordenada, incluindo IDs, conteúdo, ícones e ordens. Não depende de timestamp, nova coluna ou relógio do navegador. É devolvido nas leituras de detalhe e nas respostas de atualização, e não é persistido nem auditado como conteúdo editorial.

Ao enviar `detalhes`, inclusive `[]`, `detalhesVersao` é obrigatório. A versão isolada é recusada. Ela também pode acompanhar os textos principais. O editor a envia quando salva esse conteúdo; a comparação ocorre **dentro da transação, após os locks**, antes de qualquer escrita. Se o conteúdo mudou, retorna `409 / DETALHES_CONFLICT`, orientando a reabrir e conferir a versão atual. Não há mesclagem silenciosa ou envio automático com versão renovada.

A proteção cobre os acordeões gerenciados por esse fluxo. Para compatibilidade, clientes antigos que atualizam apenas campos escalares ainda podem omitir a versão; não se apresenta este mecanismo como controle universal de concorrência de todos os campos e de scripts operacionais. Alterações sem mudança de conteúdo não invalidam o token. Mudanças seguidas de restauração ao conteúdo idêntico produzem o mesmo token, sem perda de conteúdo nessa situação.

ADMIN continua autorizado em qualquer status; EDITOR somente em `RASCUNHO`. O botão público continua exclusivo de ADMIN. Auditoria e dados são gravados na mesma transação; operações sem diferenças auditáveis não geram eventos adicionais.

## Integração PostgreSQL isolada

Utilizado PostgreSQL **18.6** já instalado, com cluster novo em `.cache/func_1b/pgdata`, escuta em **127.0.0.1:5571**, banco **func_1b_test**. Nenhuma conexão ou escrita no banco habitual. Sua configuração foi lida apenas para conferir a separação da porta. Nenhuma instalação de ferramenta.

- Bootstrap restrito à preparação do cluster exclusivo; a aplicação e os testes conectaram como **func_api**, conferido com `rolsuper = false`.
- `func_migrator`, também sem superprivilégios, aplicou as **16 migrations históricas** no banco vazio. Nenhuma migration foi criada ou modificada.
- Backup do cluster inicial e backup do banco antes dos testes ficaram em `.cache/func_1b`. Preparação confere o diretório/identidade do cluster e usa marcadores que impedem repetição acidental.
- Sem seeds, importadores ou sincronizadores. Fixtures sintéticas criadas para os ensaios foram removidas por seus próprios IDs. API, Vite, perfil de navegador e cluster temporários foram encerrados; backups/diretório de teste foram preservados.

[detalhesPatrimonio.integration.test.js](../backend/test/detalhesPatrimonio.integration.test.js) executou requisições HTTP reais com token/sessão e persistência PostgreSQL. Conferiu criação, edição, exclusão, reordenação, IDs estáveis, omissão, `[]`, limpeza com `null`, token obrigatório, IDs duplicados/estrangeiros, ADMIN/EDITOR e leitura pública.

Duas requisições simultâneas com o mesmo token produziram **um 200 e um 409**. Um no-op não aumentou a contagem de auditoria. Para testar rollback, o ensaio provocou uma violação real de FK somente na inserção de `AuditLog`, depois das escritas relacionais: resposta 500, patrimônio/detalhes/timestamp idênticos ao snapshot anterior e contagem de auditoria inalterada. A leitura HTTP do Histórico preservou a coleção; EDITOR recebeu 403 nessa consulta.

## Navegador, teclado e apresentação

Edge/Chromium local, perfil temporário e Vite **127.0.0.1:5251**, com proxy para a API real do cluster exclusivo. `configFile:false`/`envDir:false`, geocodificação desligada, fontes/serviços externos bloqueados. `localhost:5173` e os perfis anteriores não foram alterados.

- Enter adiciona seção e posiciona foco no título; Tab percorre texto e seletor; Espaço aciona reordenação. Foco vai ao heading da seção movida e o anúncio informa sua posição.
- Confirmação de remoção conferida nos dois resultados: cancelar preserva o item; confirmar remove da edição e encaminha foco para um item remanescente. A remoção do último item devolve foco a Adicionar, coberta no teste React.
- Tab/Shift+Tab conferidos dentro do modal. Campo, texto e ícone possuem rótulos; mensagens de alteração usam região persistente `aria-live="polite"`, atômica.
- **1440 px e 390 px** no editor, sem overflow horizontal. Controles medidos com altura mínima de **44 px** e largura mínima superior a 44 px; botões de ordem/remoção ocupam a largura disponível no mobile. Modal conferido em 1440 px.
- A primeira medição reproduziu um conflito CSS que deixava inputs com 40 px. Ajustada a especificidade somente dentro da seção nova; medição final aprovada. Captura mobile inspecionada, com foco de 3 px visível.
- Salvamento pelo editor persistiu ordem, novo UUID e ícone legado. Salvamento pelo modal editou texto/removeu seção, atualizou a ficha pública sem recarregar manualmente e manteve a auditoria correspondente.
- Ensaio final sem exceções JavaScript não tratadas. Sem repetição da matriz geral de zoom/responsividade ou homologações de módulos não relacionados.

Evidências locais: [navegador.json](../.cache/func_1b/navegador.json), [captura 390 px](../.cache/func_1b/browser/acordeoes_390.png), [roteiro](../.cache/func_1b/navegador.mjs), [integração](../.cache/func_1b/integracao.log). `.cache` é ignorada pelo Git; essas evidências não acompanham um clone.

## Testes e verificações

Node **24.22.1** existente; comandos via `cmd.exe`. Nenhum teste anterior removido ou enfraquecido.

| Execução final | Resultado |
| --- | --- |
| Backend direcionado: detalhes, mock da coleção, patrimônio, editorial e auditoria | **69/69**, exit 0, 5,53 s. |
| Suíte existente do modo mock | **19/19**, exit 0, 22,17 s; inclui bloqueio de acesso aos drivers reais. |
| Integração PostgreSQL da FUNC-1B | **1/1 cenário composto**, sem skip, exit 0, 5,69 s. |
| Frontend direcionado: editor, Histórico e acordeões públicos | **238/238**, 5 arquivos, exit 0, 58,87 s. |
| Suíte completa frontend | **957/957**, **56/56 arquivos**, exit 0, 231,77 s: **951 anteriores + seis novos**. |
| Lint backend / frontend | Ambos exit 0, sem mensagens finais. |
| SwaggerParser sobre OpenAPI ativo | Aprovado, exit 0. |
| Build frontend final, após ajuste CSS | Exit 0; 1.481 módulos, 3,93 s. |
| `git diff --check` | Exit 0; avisos de normalização futura LF/CRLF. |

Comandos principais, usando `.cache/d4_final/node24/node.exe` e o diretório do pacote correspondente:

```text
node --test test/detalhesPatrimonio.test.js test/detalhesMock.test.js test/adminPatrimonio.test.js test/auditoria.test.js test/auditoriaOperacoes.test.js test/patrimonio.test.js test/patrimonioEditorial.test.js
node --test test/mockData.test.js
node --test --test-concurrency=1 test/detalhesPatrimonio.integration.test.js
node node_modules/vitest/vitest.mjs run test/AdminPatrimonios.test.jsx test/AcordeoesAuditoria.test.js test/PatrimonioDetalhe.test.jsx test/SecoesAcordeao.test.jsx test/formatarAuditoria.test.js --maxWorkers=2
node node_modules/vitest/vitest.mjs run --maxWorkers=2
node node_modules/eslint/bin/eslint.js .
node node_modules/vite/bin/vite.js build
git diff --check
```

O comando de integração foi executado pelo runner local que define `TEST_DATABASE_URL` exclusivo, `TEST_DATABASE_EXCLUSIVE=1` e um `DATABASE_URL` inicial inacessível. Não copiar configurações ou segredos locais para o repositório. O teste versionado recusa destino sem a proteção existente de banco exclusivo.

Logs: [backend](../.cache/func_1b/backend_direcionados.log), [mock](../.cache/func_1b/mock.log), [frontend direcionado](../.cache/func_1b/frontend_direcionados.log), [suíte completa](../.cache/func_1b/frontend_suite.log), [lint backend](../.cache/func_1b/backend_lint.log), [lint frontend](../.cache/func_1b/frontend_lint.log), [Swagger](../.cache/func_1b/swagger.log), [build](../.cache/func_1b/build.log).

## Limitações e ressalvas

- Não foi feita nova medição percentual de cobertura instrumentada. Foram preservados os 951 casos e suas asserções, e acrescentadas regressões específicas. A suíte completa cobre a implementação funcional; depois dela houve somente ajuste CSS local, validado no navegador e no build final.
- Sem homologação de leitor de tela real ou certificação WCAG. A evidência cobre teclado, foco, semântica e dimensões dos componentes afetados; não comprova a fala assistiva.
- Build conserva os avisos existentes de chunk acima de 500 kB, importação estática/dinâmica do editor e tempo de plugins. O navegador registrou tentativas de Google Maps bloqueadas deliberadamente e aviso de depreciação do driver `pg` sobre consultas concorrentes; nenhum aviso foi suprimido ou confundido com falha do fluxo testado.
- As primeiras rodadas detectaram expectativas antigas afetadas por uma segunda região `status` vazia e pela omissão de textos escalares preenchidos. Preservados os testes anteriores: o novo anúncio usa `aria-live` e o envio compatível dos textos principais passou a carregar a proteção de versão. O ensaio de navegador também precisou corrigir seu seletor para o modal existente `role=dialog`; não foi necessário mudar o modal.
- `pg_ctl` precisou de execução local fora do sandbox para iniciar e encerrar o cluster, por limitações de token/sinalização do Windows. O navegador também usou execução local autorizada. Os destinos continuaram exclusivos desta etapa.
- Não foram homologados conteúdo real do acervo, login com senha real, Google Maps do provedor ou sincronização operacional. Uma futura execução de sincronizador pode alterar conteúdo editorial segundo suas regras preexistentes; ele não é acionado pelo editor.

**FUNC-1B concluída no escopo solicitado.** Feedback, Home/+25, composição pública, autenticação, permissões e estruturas de fatos/ligações preservados. Histórico ampliado somente para apresentar a coleção auditada. Banco habitual e infraestrutura anterior intactos; sem commit, push ou deploy.
