# Evidências técnicas

Este diretório reúne sínteses de validações relevantes à manutenção. Cada resultado pertence à versão e ao ambiente registrados; não representa aprovação da versão atual ou autorização institucional de implantação.

| Tema | Documento |
| --- | --- |
| Integridade do acervo, curadoria e recuperação | [Acervo](HISTORICO-ACERVO.md) |
| Interface, editores e acessibilidade | [Interface](HISTORICO-INTERFACE.md) |
| Feedback e métricas | [Participação e indicadores](HISTORICO-FEEDBACK.md) |
| Autenticação, privilégios, quotas e CI | [Segurança](HISTORICO-SEGURANCA.md) |

Para operação atual, consulte [Documentação](../docs/README.md) e [Planejamento](../docs/PLANEJAMENTO.md).

## Arquivo histórico permanente

Os 128 Markdown originais e os 14 artefatos não Markdown estão preservados, com seus bytes e diretórios, em `historico_original_cfcaf52.zip`. A cópia externa fica em `../historico_documental/`, a partir da raiz deste repositório; ela deve acompanhar a transferência documental para a equipe mantenedora e não integra o clone Git.

SHA-256 do ZIP: `cf2ba4ae2b5be04b88c84ef189452fc7491175a80f32388266ff4fafd2e659df`.

O ZIP contém `MANIFESTO.sha256`, `INDICE.md`, `ESTADO.json` e `ARQUIVAMENTO.csv`. Os 128 conteúdos correspondem ao inventário: 98 hashes idênticos e 30 diferenças exclusivamente de CRLF/LF, registradas no manifesto do ambiente. O índice localiza cada original pelo caminho completo. Citações `caminho:linha` nos documentos protegidos devem ser consultadas nessa entrada do arquivo histórico, sem conversão de quebras de linha.

Cópias de trabalho em `.cache/documentacao/historico/` não substituem o arquivo permanente. Links antigos para evidências privadas em `.cache/` descrevem o contexto histórico; os arquivos apontados não estão incluídos nesse ZIP documental e não devem ser publicados sem revisão.

## Documentos que mantêm o caminho original

| Documento | Razão de preservação |
| --- | --- |
| [Auditoria preliminar de identidades](../backend/reports/D1B-auditoria-preliminar-D1C.md) | Entrada textual do gerador de curadoria; conteúdo e nome preservados |
| [Auditoria editorial](../backend/reports/D1C-auditoria-editorial.md) | Comparada pelos testes de geração; conteúdo e nome preservados |
| [Trilhas de migrations](../backend/prisma/lineages/README.md) | Decisões protegidas de compatibilidade e recuperação |
| [Testes adiados](../backend/test/deferred/README.md) | Referência histórica protegida; não equivale a execução |
| [Diagnóstico de segurança](diagnostico_sec_0_consolidado.md) | Evidência protegida citada pelo relatório de limites |
| [Validação dos limites administrativos](homologacao_sec_1.md) | Evidência protegida de implementação e de homologação pendente |

Os nomes históricos dos quatro relatórios são exceções à convenção editorial: dois são consumidos pelo gerador/testes e os dois de segurança preservam referências internas protegidas. Os seis documentos mantêm os hashes dos arquivos locais anteriores à revisão. O nome `backend/prisma/SYNC_PATRIMONIOS.md` também foi mantido: sua referência está no comentário de uma fonte canônica cujo hash é verificado por cargas e importadores. Alterar esse comentário invalidaria os hashes operacionais.

Os 14 arquivos JSON, patches e snapshots de texto em `backend/reports/` também permanecem integrais. Scripts como `aplicar-organizacao-editorial.js` e os procedimentos de recuperação dependem desses artefatos. Os guias [Editorial curado](../backend/prisma/EDITORIAL-CURADO.md) e [Sincronização](../backend/prisma/SYNC_PATRIMONIOS.md) descrevem seu uso.

## Registro de novas evidências

Registre data, versão, ambiente, escopo e limitações. Consolide apenas conclusões úteis à manutenção; preserve resultados intermediários e decisões superadas no arquivo histórico. Uma validação simulada ou em banco descartável não certifica o ambiente de implantação.
