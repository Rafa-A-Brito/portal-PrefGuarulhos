# Integração UI-F7 — Raio de proteção do entorno

01/12/2026. Base `0c014df`, branch `development/backend`, árvore inicialmente limpa. ZIP `UI-F7_Raio_Protecao_codigo.zip`, SHA-256 `f41fd80fa47ef962d188cfff1d8ac616ecd9b5ff678728bea7249cc4af75c1e7`. Comentários do pacote foram tratados como contexto, sem autorização adicional.

## Integração

- Incorporados os cinco arquivos novos e as alterações dos três existentes após comparação integral; as diferenças eram específicas da UI-F7. Preservados seção, cores, círculo translúcido, interruptor, legenda e mensagens, com os ajustes técnicos solicitados.
- `raioProtecaoMapa.test.js` está em `frontend/test/`, com imports corrigidos e os 14 casos entregues descobertos pelo Vitest. As expectativas sobre carregamento e limite matemático foram corrigidas conforme o pedido.
- Validação numérica de Decimal(12,3): **0,001 a 999.999.999,999 m**, até três casas decimais, sem coerção de strings nem arredondamento do raio enviado ao círculo. O limite de representação é uma precaução matemática da aplicação, sem atribuição de limite oficial ao Google.
- Uma chamada a `useGoogleMaps` no mapa público; loader compartilhado preservado. O painel recebe a disponibilidade efetiva: sem provedor pronto, instância do mapa ou `Circle`, não oferece a área.
- Cada seleção elegível começa com área visível. Ocultar, trocar seleção, sair dos filtros, fechar ou desmontar remove o círculo. Botão de fechar com alvo **44 × 44 px**, preservando o círculo visual de 40 px e o ícone.

## Validação funcional

**1023/1023 testes frontend aprovados, em 62 arquivos:** os 980 existentes mais 43 novos (14 do pacote e 29 adicionais). Nenhuma assertiva anterior removida ou relaxada; cinco suítes relacionadas receberam mocks explícitos da consulta de detalhe, evitando novas chamadas reais.

Cobertura direcionada: consulta exclusiva do selecionado; requisições pendentes compartilhadas entre consumidores e StrictMode; descarte por ciclo em A → B → A, filtros, fechamento e desmontagem; carregamento, erro, 404, ausência, valor inválido e retry; bloqueios por localização aproximada/demolida, referencial, territorial e coordenadas inconsistentes; distância exata e `clickable: false`; limpeza do círculo; preservação dos marcadores, seleção, centro, zoom e `fitBounds`; modo alternativo textual. Na volta a A ainda pendente, a assinatura antiga é descartada e a atual pode consumir a mesma requisição compartilhada.

Execução via `cmd.exe`, com `.cache/d4_final/node24/node.exe` **v24.22.1**, sem instalar dependências:

| Verificação | Resultado |
| --- | --- |
| Testes direcionados, nove arquivos, `--maxWorkers=2` | 119/119 aprovados |
| Suíte frontend completa, `--maxWorkers=2` | 1023/1023 aprovados |
| ESLint completo (`eslint .`), incluindo React Hooks | Aprovado, sem supressões novas |
| Build Vite de produção | Aprovado; saída em `.cache/ui_f7/build/` |
| `git diff --check` | Aprovado |

Logs: [direcionados](../.cache/ui_f7/testes_direcionados.log), [suíte completa](../.cache/ui_f7/suite_frontend.log), [lint](../.cache/ui_f7/lint.log), [build](../.cache/ui_f7/build.log) e [diff](../.cache/ui_f7/diff_check.log). O build emitiu avisos de chunks acima de 500 kB, importação estática/dinâmica de `PatrimonioEditor` e destino externo à pasta frontend; não impediram a geração.

## Ensaio visual simulado

Chrome headless com componentes reais e dados sintéticos em memória; API, loader, mapa e Circle substituídos no ensaio. **35 estados visuais**, com capturas completas e da janela, mais duas medições de rolagem. Larguras: **320, 390, 768, 1100 e 1440 px**; estados detalhados em 390 e 1440 px.

Sem overflow horizontal, colisão entre painel e legenda ou exceções JavaScript. Interruptor com alvo mínimo de 44 px, acessível após rolagem; fechar com 44 × 44 px. Verificados visível/oculto, troca de seleção, retry, carregamento, erro, 404, ausência, valor inválido, demolido, divergência de coordenadas, raio extenso, provedor carregando, falta de mapa/Circle e modo alternativo. No desktop, o painel mantém rolagem interna e ações fixas; no mobile, segue o fluxo da página.

Capturas representativas revisadas: [desktop após rolagem](../.cache/ui_f7/valido_1440_viewport.png), [mobile](../.cache/ui_f7/valido_390.png), [320 px](../.cache/ui_f7/valido_320.png), [erro/retry](../.cache/ui_f7/erro_1440_viewport.png) e [alternativo textual](../.cache/ui_f7/alternativo_390_viewport.png). [Medições](../.cache/ui_f7/medicoes_visuais.json), [script](../.cache/ui_f7/visual_ui_f7.mjs) e [log final](../.cache/ui_f7/visual_revisao.log).

## Limites e preservação

**Google Maps real não foi utilizado.** O círculo visual simulado não valida escala geográfica, projeção, tiles, rede nem comportamento real do SDK; o raio exato foi verificado nas opções do construtor simulado. Fontes externas foram bloqueadas, podendo haver fallback tipográfico. Nenhum serviço pago ou credencial foi ativado/alterado.

O navegador no sandbox apresentou timeout de CDP. O ensaio local com escalonamento autorizado concluiu a validação após correção de sintaxe no módulo virtual do próprio ensaio. Capturas adicionais da janela registram a rolagem interna que a captura de página completa pode reposicionar.

`.cache/ui_f7/` foi confirmado como ignorado antes da extração e da geração de evidências. Capturas, logs, medições, build e scripts descartáveis permanecem exclusivamente ali; nenhuma imagem foi criada em `reports/`.

Backend, banco, migrations, contratos HTTP, autenticação, permissões e dependências intactos. Nenhuma distância foi cadastrada no acervo real. VIS-FINAL, Home/+25, Sobre a equipe, Feedback, Histórico, acordeões e autocomplete preservados; sem homologações extras dessas áreas, commit, push ou deploy.
