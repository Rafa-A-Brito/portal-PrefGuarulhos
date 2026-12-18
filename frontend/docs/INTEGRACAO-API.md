# Integração com a API

Como o frontend se comunica com o backend. O contrato HTTP completo está no OpenAPI (`/api/docs`) e nos [guias do backend](../../backend/docs/README.md); aqui constam apenas as regras do lado do cliente.

## Configuração

| Variável | Efeito |
| --- | --- |
| `VITE_API_BASE_URL` | Base do cliente Axios (padrão no código: `http://localhost:3333/api`; no Docker, `/api` definida no *build*) |
| `FEEDBACK_PROXY_TARGET` | Destino do *proxy* do Vite para `/api/feedback` em desenvolvimento |
| `VITE_FEEDBACK_ATIVO`, `VITE_METRICAS_ATIVAS` | Habilitam as interfaces públicas de Feedback e métricas (desligadas por padrão) |

O cliente público de Feedback e o de métricas usam caminhos próprios (`/api/feedback`, `/api/metricas`) e **não** dependem de `VITE_API_BASE_URL`.

## Cliente HTTP (`services/api.js`)

Instância Axios única, com *timeout* de 10 s. Um interceptador de requisição adiciona `Authorization: Bearer` a partir da sessão e registra o *token* e o identificador da sessão usados; chamadas marcadas com `semCredenciais` removem o cabeçalho. O de resposta trata a renovação.

### Sessão e renovação

- A sessão fica em `sessionStorage`. Veja os contratos de login, *refresh* e logout em [Autenticação](../../backend/docs/AUTENTICACAO.md#contratos-http).
- Somente HTTP 401 com `error.code=ACCESS_TOKEN_EXPIRED` provoca renovação. A renovação é **uma por sessão e contexto**; as demais requisições aguardam a mesma promessa e a requisição original é repetida **no máximo uma vez** (`repetidaAposRenovacao`).
- Outros 401 encerram a sessão atual, **a menos que o *token* já tenha sido renovado** (um 401 antigo não derruba credenciais novas). Respostas de mídia em `Blob` com envelope JSON são decodificadas antes da decisão.
- Se o prazo absoluto da sessão passou, a sessão é encerrada sem tentar renovar. Rejeição definitiva do *refresh* (400/401/403) limpa a sessão; erro de rede, 429 ou 5xx preserva-a e **não reenvia o mesmo *refresh***. O evento `auth:session-ended` notifica os demais módulos.

## Escritas administrativas (`services/escritaAdministrativa.js`)

Aplicável às requisições `POST`, `PATCH`, `PUT` e `DELETE` para `/admin...`, `/admins...` e `/auth/senha`.

| Classe | Critério |
| --- | --- |
| `senha` | `/auth/senha` |
| `contas` | `/admins...` |
| `exclusao` | qualquer `DELETE` |
| `publicacao` | final `/publicar` ou `/arquivar` |
| `upload` | corpo `FormData` |
| `conteudo` | demais escritas |

Comportamento:

- **Espera local por classe:** quando o backend responde 429 com `Retry-After`, o cliente guarda o prazo da classe e recusa localmente novas tentativas (`ADMIN_RATE_LIMITED`) até o fim. `AvisoLimite` e `useLimiteAdministrativo` exibem o tempo restante. O prazo é limpo ao encerrar a sessão.
- **Duplo envio:** uma operação idêntica em andamento é recusada localmente (`WRITE_PENDING`).
- **`Idempotency-Key`:** requisições `POST` ou com `FormData` recebem `Idempotency-Key` no formato `<timestamp em ms>.<UUID>`. A chave é reaproveitada se o corpo for o mesmo (identificado por *hash*; senha, *token* e corpo **não** são persistidos). Se existir um envio anterior sem confirmação com corpo diferente, o usuário é avisado antes de iniciar outro (risco de duplicata). Um 409 `IDEMPOTENCY_CONFLICT` marca o conflito no registro local.
- Essa lógica espelha o contrato do backend descrito em [Segurança](../../backend/docs/SEGURANCA.md#recibos-de-idempotência). `PATCH` comum, `DELETE` e senha **não** recebem idempotência.

## Serviços

| Arquivo | Responsabilidade |
| --- | --- |
| `patrimoniosApi.js` | Catálogo público (até 50 páginas de 100 itens), detalhe por *slug*, categorias; normaliza imagens, referências e localização; calcula estatísticas |
| `conteudoApi.js` | Exposições e novidades públicas e administrativas |
| `adminApi.js` | Usuários, troca de senha, patrimônios administrativos (criar, atualizar, publicar, arquivar), imagens (tipos aceitos e limite de 10 MiB validados no cliente) e extração de mensagens de erro |
| `regioesApi.js` | Regiões públicas e administrativas |
| `ligacoesApi.js`, `referenciasApi.js` | Ligações editoriais e referências do patrimônio |
| `auditoriaApi.js` | Consulta do histórico de alterações (somente `ADMIN`) |
| `dashboardApi.js` | Dashboard e métricas administrativas |
| `feedbackApi.js`, `feedbackPublicoApi.js` | Consulta administrativa e envio público de Feedback |
| `metricasPublicasApi.js` | Coleta pública de visualizações |
| `cepApi.js`, `maps.js` | ViaCEP e geocodificação (integrações externas, sem credenciais do backend) |

`resolverUrlPublica` converte URLs de mídia relativas do backend em URLs absolutas do site; `utils/urlImagem.js` complementa as regras de imagem.

## Tratamento de erros e limites

- Erros do backend seguem o envelope `{ success:false, error:{ code, message } }`. O cliente mapeia códigos e status para mensagens ao usuário e usa o modal de erro ([Arquitetura](ARQUITETURA.md#tratamento-de-erros)).
- Respostas 429 de login e de escrita usam `utils/retryAfter.js` para interpretar `Retry-After` (segundos ou data) e calcular o prazo exibido.
- Mensagens de 429 no login: ver [Autenticação](../../backend/docs/AUTENTICACAO.md#comportamento-do-frontend).
- O frontend **não** confia em validações próprias: sempre trate o backend como autoridade de permissão e validação.

## Modo de demonstração

O frontend funciona com a API em `MOCK_DATA=true` sem alterações de código ([Demonstração](../../backend/docs/DEMONSTRACAO.md)). O `mock-server` (`json-server`) e os *fallbacks* de desenvolvimento antigos não representam a API real.
