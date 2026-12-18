# Portal do Patrimônio Cultural de Guarulhos

Aplicação web para consulta, divulgação e preservação da memória dos patrimônios históricos e culturais do município de Guarulhos. O portal reúne um catálogo de bens patrimoniais com mapa, conteúdos editoriais e um painel administrativo para a equipe responsável pelo acervo.

> **Este arquivo é um índice.** Os procedimentos completos estão nos guias especializados listados em [Documentação](#documentação). Procedimentos operacionais sobre banco de dados, cargas e migrations **não** devem ser executados a partir deste resumo.

## Funcionalidades

**Site público**

- Catálogo de patrimônios com busca, filtros (categoria principal e adicionais, bairro, situação de conservação) e página de detalhe por *slug*.
- Mapa com Google Maps, marcadores, rota externa pelo serviço do Google e modo alternativo de desenvolvimento quando não há chave configurada.
- Ficha do patrimônio com seções, fatos, referências, imagens, patrimônios relacionados, situação de conservação, status de visitação e raio de proteção do entorno, conforme os dados publicados.
- Páginas editoriais de exposições e novidades (*Conheça mais*), respeitando o status de publicação definido pela API.
- Formulário de Feedback na página de contato e coleta de métricas de participação. Ambos são **desativados nos exemplos versionados**. Há registro de Feedback habilitado no desenvolvimento local; a publicação externa depende de validação e decisão próprias.

**Painel administrativo (`/admin`)**

- Autenticação com perfis `ADMIN` e `EDITOR`; as permissões são impostas pelo backend.
- Administração de patrimônios, regiões, exposições, novidades, imagens, documentos e referências.
- Edição contextual na própria ficha pública, por modais administrativos.
- Gestão de usuários, troca de senha, histórico de alterações (auditoria) e, para `ADMIN`, indicadores de Feedback.
- Dashboard com indicadores do acervo e, quando habilitadas, métricas de visualizações.

Os limites de cada perfil estão em [Autenticação e sessões](backend/docs/AUTENTICACAO.md) e em [Segurança](backend/docs/SEGURANCA.md). O que está implementado, aguardando homologação, planejado ou apenas proposto está em [Planejamento](docs/PLANEJAMENTO.md).

## Arquitetura resumida

```text
Navegador ── React (Vite) ──► Nginx ──► API Express ──► PostgreSQL
                                  │          │
                                  │          └── volume de uploads (UPLOAD_ROOT)
                                  └── arquivos estáticos do frontend
```

- **Frontend** (`frontend/`): SPA React com roteamento no cliente, contextos de autenticação e acervo, serviços HTTP baseados em Axios e módulos administrativos por funcionalidade.
- **Backend** (`backend/`): API REST em Express 5 com validação Zod, autenticação Bearer com sessões renováveis, autorização por perfil, auditoria transacional e contrato OpenAPI em `/api/docs`.
- **Banco** (`backend/prisma/`): PostgreSQL gerenciado por Prisma, com migrations versionadas em duas trilhas que **não devem ser misturadas** (ver [Banco de dados](backend/docs/BANCO-DADOS.md)).
- **Infraestrutura** (`docker-compose.yml`, `infra/`): Docker Compose com serviços `db`, `migrate`, `backend` e `frontend` (Nginx), além de arquivos de apoio para testes isolados.

Visão detalhada: [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Frontend | React 19, React Router 7, Axios, Recharts, Heroicons, `@react-google-maps/api`; Vite e Vitest |
| Backend | Node.js 24, Express 5, Prisma 7 com `@prisma/adapter-pg`, Zod, bcrypt, jsonwebtoken, Busboy, Swagger UI |
| Banco | PostgreSQL 18.6 no desenvolvimento local documentado; PostgreSQL 17 no Compose e CI |
| Infraestrutura | Docker Compose, Nginx |
| Mapa | Google Maps JavaScript API (chave de navegador restrita por origem) |

As versões exatas estão em `backend/package.json` e `frontend/package.json`. A imagem do Compose do banco é `postgres:17-alpine`; os validadores locais que criam clusters temporários usam, por padrão, a variável `PG_BIN` (padrão do Windows: PostgreSQL 18), conforme descrito em [Qualidade](docs/QUALIDADE.md).

## Execução rápida

Pré-requisitos: Node.js 24, npm e PostgreSQL (18.6 no ambiente local documentado; 17 no Compose/CI). Os arquivos `.env.example` contêm apenas exemplos; **nunca** os trate como credenciais válidas.

**Demonstração sem banco e sem credenciais** (dados fictícios, descartados ao reiniciar):

```bash
cd backend && npm ci && MOCK_DATA=true npm start   # API em http://localhost:3333/api
cd frontend && npm ci && npm run dev               # site em http://localhost:5173
```

No Windows (`cmd.exe`), execute `set "MOCK_DATA=true"` e depois `npm start`. Detalhes, contas fictícias e limitações: [Modo de demonstração](backend/docs/DEMONSTRACAO.md).

**Ambiente real:** exige banco autorizado, backup e conferência da trilha de migrations. Siga [Desenvolvimento](docs/DESENVOLVIMENTO.md) e, para Docker, [Implantação](docs/IMPLANTACAO.md).

> Em instalação já existente, **não** execute `migrate reset`, `db push`, seeds ou `docker compose down -v` apenas para iniciar o projeto.

## Documentação

| Assunto | Documento |
| --- | --- |
| Índice geral | [docs/README.md](docs/README.md) |
| Arquitetura | [docs/ARQUITETURA.md](docs/ARQUITETURA.md) |
| Desenvolvimento local | [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) |
| Implantação e operação | [docs/IMPLANTACAO.md](docs/IMPLANTACAO.md) |
| Testes e validação | [docs/QUALIDADE.md](docs/QUALIDADE.md) |
| Estado e planejamento | [docs/PLANEJAMENTO.md](docs/PLANEJAMENTO.md) |
| Backend (guias por tema) | [backend/README.md](backend/README.md) · [backend/docs/README.md](backend/docs/README.md) |
| Frontend | [frontend/README.md](frontend/README.md) · [frontend/docs/README.md](frontend/docs/README.md) |
| Identidade visual | [frontend/BRANDING.md](frontend/BRANDING.md) |
| Evidências técnicas | [reports/README.md](reports/README.md) |

## Contribuição

1. Crie uma branch a partir da branch de desenvolvimento vigente.
2. Altere o código e a documentação correspondente no mesmo conjunto de mudanças.
3. Execute lint, testes e build conforme [Qualidade](docs/QUALIDADE.md).
4. Abra um *pull request* descrevendo o escopo e as validações realizadas.

## Licença e autoria

O repositório e os metadados do backend adotam a [licença MIT](LICENSE).

Projeto acadêmico voltado à valorização do patrimônio histórico e cultural de Guarulhos.

## Equipe de desenvolvimento

<!-- prettier-ignore -->
<p align="center">
  <a href="https://github.com/Rafa-A-Brito"><img src="https://github.com/Rafa-A-Brito.png?size=160" width="80" alt="Rafael Brito" title="Rafael Brito"/></a>
  <a href="https://github.com/f3rcar"><img src="https://github.com/f3rcar.png?size=160" width="80" alt="Fernando Cardoso" title="Fernando Cardoso"/></a>
  <a href="https://github.com/enzo-dutra"><img src="https://github.com/enzo-dutra.png?size=160" width="80" alt="Enzo Dutra" title="Enzo Dutra"/></a>
  <a href="https://github.com/itsanapaula"><img src="https://github.com/itsanapaula.png?size=160" width="80" alt="Ana Paula" title="Ana Paula"/></a>
  <a href="https://github.com/gimenes77"><img src="https://github.com/gimenes77.png?size=160" width="80" alt="Henrique Bezerra" title="Henrique Bezerra"/></a>
  <a href="https://github.com/vilarongadiaseduardo-glitch"><img src="https://github.com/vilarongadiaseduardo-glitch.png?size=160" width="80" alt="Eduardo Vilaronga" title="Eduardo Vilaronga"/></a>
  <a href="https://github.com/arthuraugustocavalcante"><img src="https://github.com/arthuraugustocavalcante.png?size=160" width="80" alt="Arthur Augusto" title="Arthur Augusto"/></a>
  <a href="https://github.com/vpredeus"><img src="https://github.com/vpredeus.png?size=160" width="80" alt="João Victor Predeus" title="João Victor Predeus"/></a>
  <a href="https://github.com/vitinnsz"><img src="https://github.com/vitinnsz.png?size=160" width="80" alt="Victor Santos" title="Victor Santos"/></a>
</p>
