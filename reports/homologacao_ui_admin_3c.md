# UI-ADMIN.3C — Integração e homologação dos editores

Data: 04/12/2026. Referência: `development/backend`, HEAD `7ac3b53`.

## Integração

Os 20 arquivos de produção de `UI-ADMIN_3B_codigo.zip` foram comparados com o checkout e integrados: 13 novos e sete modificados. O desenho entregue foi preservado, incluindo as larguras de 560 px para Regiões/Usuários, 760 px para Exposições e 920 px para Notícias/Eventos. Os formulários foram compartilhados entre o painel e a edição contextual.

A alteração preexistente em `Feedback.module.css` e o diagnóstico UI-ADMIN.3A mantiveram seus SHA-256. Não houve mudança em Footer, editor patrimonial, backend, migrations, serviços HTTP, contexto de autenticação, permissões, rotas, dependências, lockfiles ou workflow. Nenhum commit, push ou deploy foi realizado.

## Ajustes sobre a entrega

- **Modal:** o alerta global passou a ser o único diálogo interativo. O editor recebe `inert` durante o alerta e recupera o foco depois da restauração dos atributos. Foram preservados contenção de foco, retorno ao acionador ou alternativa lógica, confirmação de descarte, bloqueio durante gravação, scroll lock e limpeza de observadores/listeners. O rodapé mantém o vínculo nativo com o formulário por `form`, mesmo usando portal.
- **Hooks:** eliminadas as supressões entregues e a leitura de ref durante renderização. Estado inicial, nova tentativa de leitura e invalidação de respostas foram ajustados sem acrescentar supressões.
- **Leituras e gravações:** mantida a trava síncrona de envio. Respostas obsoletas e posteriores à desmontagem são descartadas. Uma gravação confirmada continua sendo sucesso quando a recarga falha; o aviso oferece nova leitura. O catálogo regional permanece bloqueado após 401/403/404/409 até uma leitura bem-sucedida.
- **Conteúdo público:** recarga silenciosa pela API pública, sem inserir DTO administrativo na coleção. Conteúdo conhecido como não publicado é retirado imediatamente, inclusive se a leitura pública seguinte falhar. Um fallback demonstrativo de DEV não confirma a sincronização de uma gravação.
- **Navegação:** retirada a janela temporal de 500 ms. A rolagem por hash é aplicada por navegação, independentemente da reordenação/recarga da coleção. A remoção da âncora atual usa `replace` para `#conteudo-novidades`; uma navegação legítima seguinte continua funcionando imediatamente.
- **Autorização e carregamento:** a edição contextual exige ADMIN com sessão restaurada, identidade UUID válida e ausência da flag de demonstração. Perda de autorização desmonta a edição e invalida respostas pendentes. Os três modais também passaram a ser lazy no painel, eliminando o import estático que alcançava o editor público. O manifesto do build confirmou que os editores e seu CSS estão fora do grafo estático inicial.
- **Acessibilidade dos campos:** nomes acessíveis explícitos evitam que os contadores de caracteres sejam incorporados aos rótulos dos campos.

## Contratos verificados

| Área | Evidência frontend |
| --- | --- |
| Regiões | Criação/edição, slug ausente no PATCH, descrição vazia como `null`, inativação/reativação, bloqueio após erros e preservação dos vínculos por ausência de mutações nesses campos. |
| Exposições | Imagem obrigatória ao criar, preservação sem arquivo no PATCH, substituição por multipart, validação local e liberação de object URLs. |
| Notícias/Eventos | Editor único; resumo obrigatório somente para notícia; data, bloco, CTA e fontes preservados; limite de 50 fontes; remoção de imagem por `null` incompatível com substituição simultânea. |
| Usuários | Senha com contagem Unicode e limite de 72 bytes; edição sem senha/status; proteção do próprio perfil; atualização do AuthContext; status separado. |
| Mídia | Multipart real atravessando o adapter Axios de teste; regressões do preview autenticado/origem segura em `ImagemAdmin.test.jsx`. |
| Contextual | Visitante, EDITOR, sessão pendente, demonstração e identidade inválida sem controles; consulta administrativa somente ao abrir; reconciliação de notícia/evento, hash, ordem, remoção e falha de recarga. |
| Operações separadas | Publicação, arquivamento, exclusão e status continuam nas listas, com os endpoints existentes. As regras definitivas de permissão e último ADMIN continuam sendo responsabilidade do backend inalterado. |

## Validação

Todos os comandos usaram o executável disponível em `.cache/d4_final/node24/node.exe`, versão **24.22.1**. A formatação utilizou o Prettier e a configuração existentes, apenas nos arquivos afetados.

Os testes direcionados foram executados primeiro. Os testes antigos de foco e organização foram adaptados ao fundo inerte e à abertura lazy, mantendo os cenários de erro, retorno de foco, acionador removido e segurança dos payloads. `ForcaSenha.test.jsx` passou a fornecer a sessão ADMIN sintética necessária e a usar a associação nativa do botão ao formulário no portal.

Foram acrescentados testes para `EditorModal`, editores de conteúdo/regiões/usuários, edição contextual, `useConteudoPublico` e multipart, com fixtures em `frontend/test/fixtures/`.

| Verificação | Resultado |
| --- | --- |
| Suíte completa frontend, única execução final | **1092/1092 testes aprovados, 71/71 arquivos, 284,77 s**, exit code 0. Novo checkpoint: **1092/1092** (+53 testes sobre a referência informada). |
| ESLint frontend | Sem erros ou avisos. |
| Build de produção | Aprovado; saída isolada em `.cache/ui_admin_3/build/`. Aviso de chunk principal acima de 500 kB, sem erro de build. |
| `git diff --check` | Aprovado. |
| Matriz visual sintética | 50 cenários, 25 capturas, sem erros JavaScript; campos e rodapés contidos, sem overflow horizontal. |

A matriz visual usou Edge headless com componentes reais e adapter fechado em memória, em desktop 1440×900, tablet 768×1024, mobile 390×844 e 320×740, além de viewport CSS 720×450 com escala 2, equivalente ao espaço útil de desktop a 200%. Foram conferidos criação/edição dos cinco tipos, textos/URLs extensos, início/fim da rolagem, larguras, fundo inerte e retorno de foco após alerta. As capturas representativas foram inspecionadas visualmente.

O navegador precisou executar fora da sandbox para inicializar o renderer. Nenhuma API de negócio real foi acessada. Scripts, capturas, build temporário e logs ficaram exclusivamente em `.cache/ui_admin_3/`, confirmada como ignorada pelo Git.

## Limitações e pendências reais

- **Não houve homologação com banco real:** nenhuma conexão, criação de usuário/região/conteúdo real, importação, migration ou seed. Os resultados funcionais são simulados; auditoria persistida, armazenamento físico dos uploads e efeitos em sessões reais não foram certificados.
- **MOCK_DATA não equivale a produção:** UUID válido não comprova origem real. O backend mock não fornece necessariamente a flag `demonstracao`; sua distinção depende do isolamento do ambiente, conforme UI-ADMIN.3A. Nenhum campo ou contrato novo foi criado para tentar inferir esse modo.
- **Zoom/fonte:** o ensaio usou viewport equivalente a 200%, sem alterar o zoom nativo do navegador. As fontes remotas ficaram bloqueadas pelo harness e as capturas usaram a fonte alternativa; a configuração Poppins de produção foi preservada. A conferência manual com zoom nativo e Poppins carregada permanece pendente.
- Não houve verificação de implantação ou operações reais em ambiente isolado de backend, pois tal ambiente não foi disponibilizado/autorizado para escrita nesta execução.

Evidências locais: `.cache/ui_admin_3/suite_completa.log`, `lint_final.log`, `prettier_check.log`, `build.log`, `diff_check.log`, `visual_resultados.json`, `visual/`, `entrega.diff` e logs direcionados. Checkpoint anterior informado: **1039/1039**, preservado como referência histórica. A prévia local foi encerrada após a conferência.
