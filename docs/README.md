# Documentação do projeto

Índice da documentação do Portal do Patrimônio Cultural de Guarulhos. Cada documento trata de um assunto e remete aos demais por links relativos.

## Como a documentação está organizada

| Local | Conteúdo |
| --- | --- |
| [README.md](../README.md) | Apresentação, execução rápida e navegação |
| `docs/` (este diretório) | Documentação transversal: arquitetura, desenvolvimento, implantação, qualidade e planejamento |
| [backend/docs/](../backend/docs/README.md) | Guias por tema do backend (autenticação, segurança, auditoria, banco, curadoria, patrimônios, mídias, Feedback, métricas e demonstração) |
| [frontend/docs/](../frontend/docs/README.md) | Arquitetura do frontend, acessibilidade e integração com a API; identidade visual em [frontend/BRANDING.md](../frontend/BRANDING.md) |
| [reports/](../reports/README.md) | Evidências técnicas por tema e localização do arquivo histórico |

## Documentos transversais

| Documento | Quando consultar |
| --- | --- |
| [ARQUITETURA.md](ARQUITETURA.md) | Entender as camadas, os módulos, o fluxo de uma requisição e as fronteiras de segurança |
| [DESENVOLVIMENTO.md](DESENVOLVIMENTO.md) | Preparar o ambiente local, variáveis de ambiente e comandos de uso diário |
| [IMPLANTACAO.md](IMPLANTACAO.md) | Subir a pilha com Docker Compose, conferir pré-requisitos e fazer backup |
| [QUALIDADE.md](QUALIDADE.md) | Executar lint, testes, build, integrações isoladas e interpretar o CI |
| [PLANEJAMENTO.md](PLANEJAMENTO.md) | Distinguir o que está implementado, o que aguarda homologação, melhorias futuras e propostas não aprovadas |

## Convenções

- **Fonte de verdade:** o código, o `schema.prisma`, as rotas montadas e o contrato OpenAPI (`/api/docs`). Os relatórios em [reports/](../reports/README.md) são evidência histórica com ambiente e versão identificados, não descrição do estado atual.
- **Nomes de arquivos:** documentos permanentes novos usam nomes em maiúsculas, em português, de uma ou duas palavras, separadas por hífen. Identificadores internos e resultados intermediários pertencem ao arquivo histórico; mantenha nos guias apenas identificadores técnicos necessários à operação.
- **Exceções de caminho:** alguns arquivos mantêm o nome original porque scripts, testes ou comentários dependem do caminho. A lista está em [reports/README.md](../reports/README.md#documentos-que-mantêm-o-caminho-original).
- **Estado verificável:** afirmações sobre homologação, deploy ou aprovação só aparecem com evidência. Quando os registros não comprovam algo, o texto diz isso explicitamente.
- **Operações no banco:** nenhum guia autoriza, por si só, executar migrations, seeds, importações, descartes ou *deploy*. Cada procedimento exige conferência do destino e backup.
