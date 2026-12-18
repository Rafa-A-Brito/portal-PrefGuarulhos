# Modo de demonstração

`MOCK_DATA=true` executa a API sem PostgreSQL, Prisma Client gerado, migrations, seeds, `.env` completo ou credenciais externas, usando dados fictícios em memória. Os dados e as alterações desaparecem ao reiniciar. **Não existe *bypass* de autenticação**.

## Iniciar

```bash
cd backend && npm ci
MOCK_DATA=true npm start        # Linux/macOS; use npm run dev para reiniciar ao editar
```

No Windows (`cmd.exe`), entre em `backend`, execute `npm ci`, `set "MOCK_DATA=true"` e `npm start`. API em `http://localhost:3333/api`; Swagger em `http://localhost:3333/api/docs`. O terminal informa que os dados são fictícios, sem imprimir credenciais ou *tokens*.

Somente a *string* exata `true` ativa o modo (`false`, `TRUE`, `1` ou ausência mantêm o fluxo real). `MOCK_DATA=true` com `NODE_ENV=production` **impede a inicialização**. No mock, `DATABASE_URL`, `JWT_SECRET`, `UPLOAD_ROOT` e `UPLOAD_DIR` reais são ignorados; a assinatura é aleatória por processo e os uploads usam um diretório `memoria-viva-demo-*` no temporário do sistema. Porta, CORS, tempos de sessão, limites e *rate limit* mantêm a validação. Tokens reais são recusados no mock e vice-versa.

## Frontend

```bash
cd frontend && npm ci && npm run dev    # http://localhost:5173
```

Se houver outra base configurada, defina `VITE_API_BASE_URL=http://localhost:3333/api` em `frontend/.env.local` e reinicie o Vite. Sem chave do Google Maps, o frontend usa o mapa alternativo. CEP e geocodificação pertencem às integrações do frontend, não à API mock.

## Contas fictícias

| Papel | E-mail | Senha | Estado |
| --- | --- | --- | --- |
| `ADMIN` | `admin@demo.invalid` | `AdminDemo!2026` | Ativa |
| `EDITOR` | `editor@demo.invalid` | `EditorDemo!2026` | Ativa |
| `EDITOR` | `inativo@demo.invalid` | `InativoDemo!2026` | Inativa (login recusado) |

Existem apenas em memória; não são seeds nem credenciais reais. O login retorna `data.token`, `data.refreshToken`, `data.sessionExpiresAt` e `data.user`; *refresh* rotativo detecta reutilização; logout e troca de senha revogam sessões; reiniciar restaura as senhas acima. Permissões iguais às do ambiente real ([Autenticação](AUTENTICACAO.md#perfis-e-permissões)).

## Dados e endpoints

Fixtures com UUIDs fixos: categorias, regiões, **20 patrimônios** (12 publicados, 5 rascunhos, 3 arquivados), seções, fatos, ligações, 24 exposições e 24 novidades (20 publicadas de cada), imagens ilustrativas locais e documentos que declaram ser fictícios. Os eventos iniciais de auditoria também são fixtures; os seguintes refletem a sessão. Exemplos: `espaco-imaginario-1-demo` (raio de 100 m) e `espaco-imaginario-2-demo` (publicado, temporariamente fechado por reforma). **Não** representam pessoas, fatos históricos, agenda ou documentos oficiais.

Cobertura mantém métodos, URLs, envelopes `success/data`, schemas Zod, códigos HTTP e middlewares de segurança: identificação/saúde/documentação; consulta pública de patrimônios, categorias e regiões; login/refresh/logout/senha; usuários (com proteção do último `ADMIN`); patrimônios administrativos (publicar/arquivar refletidos nos indicadores); fatos e ligações; regiões; imagens (incluindo o contrato legado), documentos e referências; exposições e novidades; dashboard; métricas e Feedback em memória; auditoria; e entrega de arquivos `GET/HEAD /uploads/...` e `/api/uploads/...` com status consultado a cada acesso.

Métricas e Feedback exigem as flags explícitas e continuam desligados por padrão; a cobertura de métricas é `NAO_INSTRUMENTADA` e não há sondagem ou retenção PostgreSQL. Favoritos globais permanecem indisponíveis. `siteHeroRoute.js` não está montado no roteador real e não tem URL; as rotas culturais não têm gestão e as fixtures retornam `rotas: []`.

## Limitações

- Alterações, usuários, senhas, sessões, auditoria e métricas somem ao reiniciar; não há *endpoint* de reset. Resíduos de upload podem permanecer no temporário do sistema.
- **Não comprova** concorrência, *locks* PostgreSQL, integridade transacional, migrations, desempenho nem integração com banco ou serviços reais.
- O dashboard usa `TODOS_OS_STATUS` ([Métricas](METRICAS.md)).

## Retorno ao ambiente real

Encerre a API e remova `MOCK_DATA` (ou defina `false`) no ambiente e no `.env`; no Windows (`cmd.exe`), `set "MOCK_DATA=false"`. Variáveis reais, Prisma e PostgreSQL voltam a ser exigidos; nada do mock é transferido para o banco. Siga [Desenvolvimento](../../docs/DESENVOLVIMENTO.md) e [Curadoria](CURADORIA.md).

## Validação

```sh
cd backend
npm run test:mock
```

O teste usa HTTP, bcrypt e arquivos temporários; mantenha a porta 3333 livre.

`test:mock` bloqueia *imports* de Prisma/`pg`, testa a configuração em processos separados e inicia `src/server.js` somente com `MOCK_DATA=true`. Não substitui as integrações PostgreSQL.
