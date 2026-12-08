# Frontend — Portal do Patrimônio Cultural de Guarulhos

Aplicação React 19 (Vite, React Router 7) com o site público de consulta aos patrimônios e o painel administrativo (`/admin`). Comunica-se com a API do backend por Axios; a autenticação é feita por *token* Bearer com renovação de sessão.

Este arquivo é um **índice**. Detalhes de arquitetura, identidade visual, acessibilidade e integração estão em [docs/README.md](docs/README.md).

## Execução rápida

```bash
cd frontend
cp .env.example .env.local     # Windows (cmd.exe): copy .env.example .env.local
npm ci
npm run dev                    # http://localhost:5173
```

Defina `VITE_API_BASE_URL` (por exemplo, `http://localhost:3333/api`) em `.env.local`. Sem backend de banco, use a API em modo de demonstração: [Demonstração](../backend/docs/DEMONSTRACAO.md). Variáveis `VITE_*` entram no *build* e ficam visíveis no navegador; nunca coloque segredos nelas ([Desenvolvimento](../docs/DESENVOLVIMENTO.md#frontend-frontendenvlocal)).

## Scripts

| Comando | Finalidade |
| --- | --- |
| `npm run dev:feedback` | Perfil isolado opcional de Feedback; exige configuração privada existente |
| `npm run dev` | Servidor de desenvolvimento (Vite) |
| `npm run build` · `npm run preview` | *Build* de produção e pré-visualização |
| `npm run lint` | ESLint |
| `npm test` | Testes (Vitest) |
| `npm run mock-server` | `json-server` com `db.json`; **não representa a API real** |

Validação antes de integrar: [Qualidade](../docs/QUALIDADE.md).

## Arquitetura resumida

- `src/pages/` — páginas públicas (Início, Mapa, Patrimônios, ficha do patrimônio, Conheça mais, Contato, Feedback, Sobre a equipe).
- `src/features/admin/` — painel administrativo (Dashboard, Patrimônios, Regiões, Exposições, Novidades, Usuários, Histórico, Feedback, Senha), com modais de edição e edição contextual para `ADMIN`.
- `src/features/mapa/` — Google Maps, filtros, lista, rota externa e raio de proteção do entorno.
- `src/context/`, `src/hooks/`, `src/services/`, `src/utils/` — estado de autenticação e catálogo, clientes HTTP e utilitários.

Rotas, componentes, modais, formulários e tratamento de erros: [Arquitetura do frontend](docs/ARQUITETURA.md).

## Documentação

| Assunto | Documento |
| --- | --- |
| Arquitetura | [docs/ARQUITETURA.md](docs/ARQUITETURA.md) |
| Identidade visual | [BRANDING.md](BRANDING.md) |
| Interface e acessibilidade | [docs/ACESSIBILIDADE.md](docs/ACESSIBILIDADE.md) |
| Integração com a API | [docs/INTEGRACAO-API.md](docs/INTEGRACAO-API.md) |
| Visão geral do projeto | [README da raiz](../README.md) |
