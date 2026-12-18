# Arquitetura do frontend

SPA React 19 com React Router 7, empacotada pelo Vite. Esta página descreve a organização efetivamente presente em `frontend/src/`; qualquer item não listado aqui não deve ser presumido. Identidade visual: [BRANDING.md](../BRANDING.md). Acessibilidade: [ACESSIBILIDADE.md](ACESSIBILIDADE.md). Comunicação com a API: [INTEGRACAO-API.md](INTEGRACAO-API.md).

## Estrutura de `src/`

| Diretório | Conteúdo |
| --- | --- |
| `pages/` | Páginas públicas: `Inicio`, `Mapa`, `Patrimonios`, `PatrimonioDetalhe`, `ConhecaMais`, `ConhecaMaisDetalhes`, `Contato`, `Feedback`, `SobreEquipe`, `NaoEncontrada` |
| `components/` | Componentes compartilhados: `Navbar`, `Footer`, `BuscaPatrimonios`, `FavoritoButton`, `MetadataEditorial`, `VisitacaoPatrimonio`, `ErroModal` (modal e *boundary*), `EdicaoConteudoPublico`, `EstadoConteudo` e `ui/` (`Card`, `Chart`) |
| `features/admin/` | Painel administrativo: `pages/`, `components/` e utilitários de formatação (auditoria, métricas, Feedback) |
| `features/mapa/` | Mapa de patrimônios, filtros, lista, marcadores, rota externa, raio de proteção |
| `features/favoritos/`, `features/metricas/`, `features/patrimonio/` | Favoritos locais; coleta pública de métricas; situação e cartão do patrimônio |
| `context/` | `AuthContext`, `PatrimoniosContext`, `ErroModalContext` e constantes |
| `hooks/` | `useAuth`, `useCepEndereco`, `useConteudoPublico`, `useErroModal`, `useGoogleMaps`, `useLimiteAdministrativo`, `useOrientacaoPagina`, `usePatrimoniosContext`, `useVisualizacaoPatrimonio` |
| `services/` | Clientes HTTP (ver [INTEGRACAO-API.md](INTEGRACAO-API.md)) |
| `utils/` | `erros`, `feedbackPublico`, `forcaSenha`, `retryAfter`, `tituloPagina`, `urlImagem` |
| `styles/` | `global.css` (tokens `:root`) e estilos globais |

Módulos de estilo (CSS Modules) e arquivos `.css` por componente convivem; os tokens vêm de `global.css`.

## Provedores e inicialização

Em `App.jsx` os provedores se aninham nesta ordem: `ErroModalProvider` → `ErrorBoundary` → `AuthProvider` → `PatrimoniosProvider` → `BrowserRouter`. As páginas são importadas diretamente em `App.jsx`; o formulário completo do editor patrimonial e o editor de conteúdo da edição contextual são carregados sob demanda. Após o login administrativo, uma tela de transição (`role="status"`) confirma a verificação do acesso. O título do documento vem de `utils/tituloPagina.js` e o foco após a navegação é orientado por `useOrientacaoPagina` (a primeira carga conserva o foco nativo; âncoras `#hash` mantêm a gestão própria da página).

## Rotas

### Site público

| Rota | Página |
| --- | --- |
| `/` | Início |
| `/mapa` | Mapa |
| `/patrimonios` | Catálogo com busca e filtros |
| `/patrimonios/:id` | Ficha do patrimônio (o parâmetro recebe o *slug* público) |
| `/conheca-mais` e `/conheca-mais/detalhes` | Exposições e novidades |
| `/contato` | Contato e formulário de Feedback |
| `/feedback` | Rota existente; a navegação aponta ao formulário de Contato |
| `/sobre-a-equipe` | Equipe |
| `*` | Página não encontrada |

### Área administrativa

| Rota | Perfis | Página |
| --- | --- | --- |
| `/admin/login` | público | Login |
| `/admin` | `ADMIN`, `EDITOR` | Dashboard |
| `/admin/patrimonios` | `ADMIN`, `EDITOR` | Lista e edição de patrimônios |
| `/admin/exposicoes`, `/admin/novidades` | `ADMIN`, `EDITOR` | Exposições e novidades |
| `/admin/senha` | `ADMIN`, `EDITOR` | Alterar a própria senha |
| `/admin/auditoria` | `ADMIN` | Histórico de alterações |
| `/admin/feedback` | `ADMIN` | Feedback do portal |
| `/admin/regioes` | `ADMIN` | Regiões |
| `/admin/usuarios` | `ADMIN` | Usuários |

`RotaProtegida` é uma **proteção de experiência**, não de segurança: ela evita telas indevidas, mas a autoridade de permissão é sempre o backend ([Autenticação](../../backend/docs/AUTENTICACAO.md)). O menu lateral (`AdminLayout`) organiza os itens em *Visão geral*, *Acervo*, *Conteúdo* e *Gestão*, com *Alterar senha* e *Voltar ao site*; os itens de `ADMIN` só aparecem para esse perfil.

## Autenticação

`AuthContext` mantém `usuario`, o estado de sessão e as ações de login/logout. A sessão fica em `sessionStorage` (chave definida em `context/authConstants.js`) com *token*, *refresh*, prazo absoluto e identificador local; não há `localStorage` para credenciais. Login, renovação, expiração e logout estão descritos em [Integração com a API](INTEGRACAO-API.md#sessão-e-renovação). `forcaSenha.js` e `ForcaSenha.jsx` orientam a escolha da senha na criação de usuários e na troca (o mínimo oficial é de 12 caracteres, imposto pelo backend).

## Catálogo e estado global

`PatrimoniosContext` carrega o catálogo público uma vez (páginas de até 100 itens, com teto de 50 páginas por carregamento) e o compartilha com Início, Mapa e Patrimônios, junto com o item selecionado e as estatísticas calculadas a partir da própria lista. `services/patrimoniosApi.js` normaliza o contrato do backend (URLs de imagem, referências, número de exibição, localização) para o formato das páginas. A busca usa `features/buscarPatrimonios.js` e `sugerirPatrimonios.js` (autocomplete); filtros e termos ficam na URL.

## Mapa

- `useGoogleMaps` é o **único ponto** que carrega a API do Google Maps; o mapa público e a geocodificação do cadastro compartilham o mesmo carregador.
- `MapaPatrimonios`, `FiltroBar`, `ListaPatrimonios`, `PlaquetaCard` e `AdvancedMarker` compõem a página `/mapa`. Sem chave configurada, ou com `VITE_USE_MOCK_MAP=true`, o modo alternativo lista os pontos sem sugerir localização exata.
- `rota.js` e `politicaLocalizacao.js` definem quando há destino confiável para abrir a rota no serviço externo do Google; endereços aproximados ou legados não são tratados como local exato.
- Raio de proteção do entorno: `features/raioProtecao.js` valida os dados; `ProtecaoEntorno`, `CirculoProtecaoEntorno` e `useRaioProtecaoEntorno` o desenham **somente no mapa geográfico**, para o patrimônio selecionado, com texto equivalente fora do mapa. O valor é documental e vem do backend.
- `services/maps.js` faz a geocodificação do endereço **ao salvar** o cadastro (nunca a cada tecla) e só repete se o endereço mudou; é controlada por `VITE_GEOCODING_ATIVO`.
- `services/cepApi.js` consulta o ViaCEP (serviço público externo, sem credenciais do backend) por meio de `useCepEndereco`.

## Ficha do patrimônio e componentes de apresentação

`PatrimonioDetalhe` apresenta seções, fatos, imagens, documentos e referências, patrimônios relacionados, situação de conservação (`features/patrimonio/SituacaoPatrimonio`), visitação (`VisitacaoPatrimonio`, `features/visitacao.js`) e `MetadataEditorial`. `FavoritoButton` (coração) identifica o item pelo *slug* público e deve ser irmão do link do cartão. Os favoritos são **locais**: `favoritosStore.js` guarda no navegador e `useFavoritos` expõe a lista; não há sincronização com o servidor.

## Painel administrativo

| Área | Componentes principais |
| --- | --- |
| Dashboard | `AdminDashboard`, `GraficosDashboard`, `MetricasDashboard`, `SecaoMetricas`, `SecaoFeedback`, `FeedbackDashboard`, `FeedbackGraficos` (Recharts) |
| Patrimônios | `AdminPatrimonios`, `PatrimonioEditor`, `OrganizacaoEditorial` (região e cadastro rápido de região por `ADMIN`), `ImagemAdmin`, `AdminLigacoes`, `ConteudoAcordeoes` |
| Regiões | `AdminRegioes`, `RegiaoEditor` |
| Exposições e novidades | `AdminExposicoes`, `AdminNovidades`, `AdminConteudo`, `ConteudoEditor` |
| Usuários e senha | `AdminUsuarios`, `UsuarioEditor`, `AdminSenha`, `ForcaSenha` |
| Histórico e Feedback | `AdminAuditoria`, `AdminFeedback`, `FiltrosFeedback` |
| Limites | `AvisoLimite` e `useLimiteAdministrativo` exibem o tempo de espera quando uma quota administrativa responde 429 |

### Modais administrativos

`EditorModal` é o invólucro genérico (não conhece recurso nem API). Sobre ele existem `EditarPatrimonioModal`, `EditarConteudoModal` (exposições e novidades; notícias e eventos são a mesma entidade `Novidade`, diferenciada por tipo), `EditarRegiaoModal` e `EditarUsuarioModal`. O modal aguarda a gravação confirmada (`onSalvo`) antes de fechar, devolve o foco ao acionador e relê a lista de forma silenciosa. O formulário completo de patrimônio é carregado sob demanda, mantendo o modal visível durante o carregamento. O editor revalida o status do patrimônio ao carregar o detalhe.

### Edição contextual no site público

`EdicaoConteudoPublico` permite que **somente `ADMIN`** abra, na própria página pública, o **mesmo** editor do painel (patrimônio, exposição ou novidade). Uma sessão de edição por página; o editor e o seu CSS não são carregados para visitantes. O `EDITOR` edita rascunhos apenas pelo painel, nunca pela ficha pública.

### Formulários

Os formulários administrativos validam no cliente (obrigatoriedade, tamanhos, tipos de imagem e limite de 10 MiB em `adminApi.js`) e **sempre** dependem da validação do backend. Imagens são enviadas por `multipart`; o cadastro de patrimônio aceita localização com geocodificação, categorias (principal e adicionais), seções, fatos, ligações, região, situação, visitação e raio. O formulário público de Feedback usa `services/feedbackPublicoApi.js` e `utils/feedbackPublico.js`.

## Tratamento de erros

`ErroModalProvider` expõe um modal de erro com mensagem genérica ao usuário e bloco técnico (código, origem, status, referência) para suporte. O campo "Detalhe" só aparece em desenvolvimento ou com `VITE_MOSTRAR_DETALHES_ERRO=true`. `utils/erros.js` define `ErroApp`, `sanitizar` (remove *tokens*, senhas, chaves e *query strings*) e `normalizarErro`. `ErrorBoundary` evita a tela branca e oferece o retorno ao início. Mensagens por status vêm de `MENSAGENS_HTTP`.

## Métricas e Feedback públicos

Coleta de visualizações (`features/metricas`, `services/metricasPublicasApi.js`) e o formulário de Feedback dependem de `VITE_METRICAS_ATIVAS` e `VITE_FEEDBACK_ATIVO`, ambos desligados por padrão, **e** das flags equivalentes do backend ([Métricas](../../backend/docs/METRICAS.md), [Feedback](../../backend/docs/FEEDBACK.md)). O componente `ParticipacaoMetricas` registra no navegador a escolha do visitante (aceitar ou interromper a participação, incluindo o estado de sinal `gpc`) por meio de `participacaoStore`.

## Testes

`npm test` (Vitest, jsdom, Testing Library) cobre componentes, serviços e regras; `test/escritaAdministrativa.test.jsx` cobre o controle de escritas. Limites da validação: [Qualidade](../../docs/QUALIDADE.md#limites-da-validação-automatizada).

## Limitações de arquitetura

A aplicação usa renderização no cliente e contextos React, sem SSR nem service worker. Não há integração com favoritos globais, Gemini ou tendências culturais ([Planejamento](../../docs/PLANEJAMENTO.md#propostas-em-avaliação)).
