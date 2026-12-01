/**
 * Apoio visual dos cards de patrimônio (catálogo, destaques da Home e Mapa).
 *
 * Conservação (`situacao`) e visitação (`statusVisitacao`) são campos
 * independentes: aqui nenhum dos dois é convertido no outro. Esta função só
 * decide o tratamento da FOTOGRAFIA; os selos continuam vindo de
 * SituacaoPatrimonio e VisitacaoPatrimonio, e o card, os textos, os selos, o
 * favorito e os botões nunca recebem opacidade.
 */

// Visitação que justifica atenuar a foto. ACESSO_PARCIAL, ABERTO,
// NAO_INFORMADO e status ausente não entram: a foto fica intacta.
const VISITACAO_FOTO_ATENUADA = new Set([
  "TEMPORARIAMENTE_FECHADO",
  "SEM_VISITACAO_PUBLICA",
]);

/**
 * Classes aplicadas ao elemento que contém a <img> (ou à própria <img>):
 *  - foto-atenuada: opacidade moderada só na fotografia (visitação restrita);
 *  - foto-historica: dessaturação discreta só na fotografia (DEMOLIDO).
 * EM_RESTAURACAO, NECESSITA_RESTAURACAO e EM_RUINAS não geram classe:
 * continuam representados apenas pelo selo de conservação.
 * As regras ficam em cardPatrimonio.css.
 */
export function classesFotoPatrimonio(item) {
  const classes = [];
  if (VISITACAO_FOTO_ATENUADA.has(item?.statusVisitacao)) {
    classes.push("foto-atenuada");
  }
  if (item?.situacao === "DEMOLIDO") classes.push("foto-historica");
  return classes.join(" ");
}

/** Classe que define --cat-cor (filete) a partir do slug da categoria. */
export function classeCorCategoria(item) {
  return item?.categoria ? `cat-cor--${item.categoria}` : "";
}
