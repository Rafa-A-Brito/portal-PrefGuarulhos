# Interface e acessibilidade

Práticas de interface e acessibilidade observadas no código do frontend e as limitações conhecidas. **Este documento não declara conformidade WCAG** nem certificação: nenhuma varredura automatizada completa (por exemplo, `axe-core`) nem homologação com leitor de tela real consta dos registros disponíveis.

Identidade visual (cores, tipografia, tokens): [BRANDING.md](../BRANDING.md). Estrutura de componentes: [ARQUITETURA.md](ARQUITETURA.md).

## Práticas presentes no código

- **Título e foco por navegação:** `useOrientacaoPagina` atualiza o título do documento (com prefixo "Carregando" enquanto a página aguarda dados) e move o foco após a troca de rota; a primeira carga conserva o foco nativo e âncoras mantêm sua gestão própria.
- **Modais administrativos:** `EditorModal` e os modais derivados devolvem o foco ao acionador ao fechar e só fecham após a gravação confirmada.
- **Regiões e grupos nomeados:** o menu lateral usa `nav` com `aria-label` e grupos com `aria-labelledby`; o rótulo muda entre "Barra lateral" e "Menu de navegação" no modo móvel.
- **Estados anunciados:** transições e carregamentos usam `role="status"`/`aria-live`; o `ErroModal` apresenta mensagem genérica ao usuário e código para suporte.
- **Mapa:** o resultado do filtro e a lista de patrimônios são equivalentes textuais do mapa. O raio de proteção do entorno tem informação textual **fora** do desenho do círculo, e pontos sem destino validado ficam na lista sem sugerir localização exata.
- **Login administrativo:** `LoginAdmin` usa rótulo flutuante em CSS puro, validação por campo (o erro só aparece após sair do campo ou tentar enviar), mensagem única para credencial recusada (não revela se o e-mail existe) e um "tremor" do cartão, que fica no formulário em vez de abrir modal. A tela de transição após o login usa `role="status"` e `aria-live`. O CSS global contém regras de `prefers-reduced-motion`.
- **Favoritos:** o botão de coração é irmão do link do cartão, nunca interno a ele, para evitar elementos interativos aninhados.
- **Feedback e métricas:** o formulário de Feedback indica envio e resultado; a participação em métricas é uma escolha explícita do visitante.
- **Gráficos:** os gráficos do painel usam Recharts; sua acessibilidade é tratada como ponto de atenção (ver limitações).

## Evidências

As verificações históricas e seu alcance estão em [Evidências de interface](../../reports/HISTORICO-INTERFACE.md). Para manutenção, execute a avaliação no código e nos navegadores que serão disponibilizados.

## Limitações e pendências

- **Leitor de tela real não homologado.** Permanecem pendentes os anúncios de status, a navegação dos gráficos e a orientação em mudanças de contexto.
- Sem ensaio novo em dispositivo físico, com o Google Maps real do provedor ou com toda a matriz de zoom.
- Testes em jsdom não comprovam contraste real, leiaute nem comportamento com tecnologia assistiva ([Qualidade](../../docs/QUALIDADE.md#limites-da-validação-automatizada)).
- Não há medição percentual de cobertura instrumentada de acessibilidade.
- A avaliação de gráficos, mapa e tabelas depende de revisão manual a cada alteração visual relevante.

## Ao alterar a interface

1. Preserve o título da rota, o foco após a navegação e o retorno do foco ao fechar modais.
2. Garanta nome acessível em controles e superfícies interativas, inclusive gráficos e ícones.
3. Verifique contraste de texto e do indicador de foco contra os tokens de [BRANDING.md](../BRANDING.md).
4. Não aninhe elementos interativos; mantenha equivalentes textuais para conteúdo visual.
5. Teste teclado, zoom e larguras estreitas; registre limitações que não puderem ser verificadas.
