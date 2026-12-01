# Integração VIS-FINAL

Data: 01/12/2026. Base: `f7938f0`, branch `development/backend`, árvore inicialmente limpa.

## Integração

- ZIP `VIS-FINAL_cards_alterados.zip` (SHA-256 `7b3f97b12febec0a6f1d6a6976cfd359de2e96c10426b0e722c44243742c9af4`): quatro arquivos novos e quatro existentes incorporados após comparação integral. O pacote contém somente código; seus comentários foram tratados como contexto, não como autorização adicional.
- Preservados composição, tipografia declarada, botões, selos, filetes e destinos dos links aprovados. A comparação não identificou substituições de mudanças posteriores fora dos cards.
- `classesFotoPatrimonio`: opacidade `0.7` somente nas imagens com `TEMPORARIAMENTE_FECHADO` ou `SEM_VISITACAO_PUBLICA`; `grayscale(0.55)` somente nas imagens de `DEMOLIDO`. Conservação e visitação independentes; textos, selos e controles não herdam esses efeitos.
- Favorito da Home: alvo 44 × 44 px, círculo 30 px, coração 14 px e espaço reservado no selo. Mantida sua independência do link de categoria e do carrossel.
- Mapa: até 1100 px, legenda e painel seguem o fluxo abaixo da área geográfica; desktop amplo conserva a disposição sobre o mapa. O modo alternativo continua em fluxo próprio.
- Cores dos filetes preservam o pacote. A legenda distingue **filete do card / marcador no mapa**, corrigindo as cores antigas dos círculos para as cores atuais de `AdvancedMarker`, sem modificar nenhum pino. Pontos de categoria dos destaques usam o mesmo token do filete.
- Link “Ver todos os patrimônios”: `#176b9a` sobre branco, contraste calculado **5,82:1**; hover navy.

## Validação

- Testes direcionados: **97 aprovados**, em sete arquivos (`PlaquetaCard`, `Inicio`, `MapaAnuncios`, `BuscaPublica`, `BuscaPatrimonios`, `MapaPatrimonios`, `ImagemPatrimonio`). Cobrem filtros, autocomplete, links, favoritos, fallback, seleção e carrossel, além das regras novas.
- Acrescentados **9 testes**, sem remoção ou relaxamento dos existentes. A matriz de conservação × visitação verifica também acesso parcial, aberto, não informado e ausência de status.
- Suíte completa: **980/980 testes aprovados em 58 arquivos**, em 312,60 s; **971 anteriores + 9 novos**, sem exclusões ou skips. Comando no `cmd.exe`, em `frontend/`: `set "NODE_OPTIONS=--no-experimental-webstorage" && npm test -- --reporter=dot --maxWorkers=2`.
- `npm run lint`: aprovado.
- `npm run build`: aprovado. Avisos de chunk maior que 500 kB e importação estática/dinâmica de `PatrimonioEditor`; módulos fora do escopo não foram alterados.
- `git diff --check`: aprovado; apenas avisos de conversão LF/CRLF do Git no Windows.

## Evidências visuais

`node test/vis_final_visual.mjs` usa o navegador instalado, o helper existente, componentes reais e dados sintéticos. **24 cenários aprovados**, em 320, 390, 560, 768, 1024 e 1440 px: Home, catálogo, Mapa alternativo e geometria do mapa geográfico simulada.

Verificações automáticas: ausência de overflow horizontal; ausência de colisão painel/legenda e favorito/selo; dimensões 44/30/14; favorito acionável; seleção no modo alternativo; opacidade e dessaturação exclusivas das imagens; controles e ancestrais sem atenuação; filetes iguais entre lista e legenda; círculos da legenda iguais às cores extraídas do código dos marcadores. Zero exceções JavaScript no ensaio final.

- [Home mobile](vis_final/inicio_390.png)
- [Catálogo mobile](vis_final/catalogo_390.png)
- [Mapa desktop — geometria](vis_final/mapa_geometria_1440.png)
- [Mapa mobile — geometria](vis_final/mapa_geometria_390.png)
- [Mapa alternativo desktop](vis_final/mapa_1440.png)
- [Medições dos 24 cenários](vis_final/resultado.json)

Capturas representativas revisadas visualmente. As demais capturas estão em `reports/vis_final/`.

## Limitações e preservação

- Google Maps real não foi carregado. O ensaio substitui o hook externo por modo alternativo e simula somente o retângulo geográfico; não valida rede, tiles ou serviços Google. Fontes externas foram bloqueadas, portanto capturas podem usar fallback; as declarações tipográficas do pacote foram preservadas.
- Inicialização do navegador no sandbox apresentou timeout de CDP; a execução local com escalonamento autorizado concluiu os cenários. Uma falha de transformação e um seletor do próprio ensaio foram corrigidos antes da execução final.
- A primeira suíte completa encontrou 980 testes, com 55 falhas ligadas a `localStorage` do Node 25 e timeouts. Duas tentativas intermediárias foram interrompidas ao confirmar que o ajuste precisava ser propagado aos processos filhos. A repetição final, aprovada integralmente, usa `NODE_OPTIONS=--no-experimental-webstorage` e `--maxWorkers=2`, mantendo configuração e código dos módulos existentes. O ajuste vale apenas para a execução, sem alteração persistente do ambiente.
- Hero da Home e mock +25 mantidos, com cobertura existente. Sobre a equipe, fotografias, rodapé, Feedback, Histórico e acordeões não foram editados. Backend, banco, migrations, autenticação, permissões e raio de proteção não foram alterados. Nenhuma dependência instalada; sem commit, push ou deploy.
