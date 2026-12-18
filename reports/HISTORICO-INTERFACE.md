# Evidências de interface e acessibilidade

As validações abaixo são registros históricos. Os originais, versões intermediárias e resultados detalhados estão no [arquivo permanente](README.md#arquivo-histórico-permanente).

| Data e referência | Evidência relevante | Alcance |
| --- | --- | --- |
| 29/11/2026; `reports/homologacao_vis_5c.md` | Verificação dos ajustes de foco, contraste, rótulos, navegação e estados anunciados | Testes automatizados e navegador com dados controlados; sem ensaio assistivo interativo |
| 30/11/2026; base `264905b5`; `reports/consolidacao_func_3.md` | Fluxos públicos de busca e navegação conferidos; 159 testes direcionados aprovados | Sem nova execução integral nem Nginx iniciado |
| 01/12/2026; base `0c014df`; `reports/integracao_ui_f7.md` | Raio de proteção do entorno integrado; 1023 testes frontend aprovados no registro | O círculo representa dado documental; não atribui raio oficial aos imóveis |
| 04/12/2026; base `7ac3b53`; `reports/homologacao_ui_admin_3c.md` | Modais administrativos e edição contextual integrados; 1092 testes frontend em 71 arquivos aprovados | Resultado da versão daquela data, sem nova validação de backend ou banco |

## Comportamento preservado

A interface utiliza busca com autocomplete, favoritos locais, informação de conservação e visitação, equivalentes textuais do mapa, modais com retorno de foco e edição contextual restrita a ADMIN. Os contratos atuais estão em [Arquitetura do frontend](../frontend/docs/ARQUITETURA.md) e [Integração com a API](../frontend/docs/INTEGRACAO-API.md).

## Limitações

Não há homologação documentada com leitores de tela reais, dispositivos físicos, Google Maps real ou matriz completa de zoom. Ensaios em jsdom e Chromium com fixtures não certificam conformidade WCAG. A presença de ferramentas assistivas na máquina não equivale a ensaio com essas ferramentas.

As verificações necessárias a novas alterações estão em [Acessibilidade](../frontend/docs/ACESSIBILIDADE.md). O script visual `frontend/test/vis_final_visual.mjs` grava capturas em `reports/vis_final`; seu caminho foi preservado e não houve execução nesta revisão documental.
