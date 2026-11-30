import { filtrarPatrimonios, normalizarTexto } from "./buscarPatrimonios";
import { CATEGORIA_META } from "./categoriaMeta";

export function identificarSugestao(item) {
  const categoria = item.categoriasInfo?.find((c) => c.slug === item.categoria)?.nome
    || CATEGORIA_META[item.categoria]?.label || item.categoria;
  return [categoria, item.regiao?.nome].filter(Boolean).join(" · ");
}

// Usa exclusivamente o catálogo público já disponível; não dispara consultas.
export function sugerirPatrimonios(itens, busca, limite = 6) {
  const termo = normalizarTexto(busca).trim();
  if (termo.length < 2) return [];
  const vistos = new Set();
  return itens.flatMap((item, indice) => {
    if (!item.id || vistos.has(item.id) || (item.status && item.status !== "PUBLICADO")) return [];
    vistos.add(item.id);
    const nome = normalizarTexto(item.nome);
    const posicao = nome.indexOf(termo);
    const relevancia = nome === termo ? 0 : nome.startsWith(termo) ? 1
      : posicao > 0 && /[\s-]/.test(nome[posicao - 1]) ? 2 : posicao >= 0 ? 3
        : normalizarTexto(identificarSugestao(item)).includes(termo) ? 4
          : filtrarPatrimonios([item], { busca }).length ? 5 : null;
    return relevancia === null ? [] : [{ item, relevancia, indice }];
  }).sort((a, b) => a.relevancia - b.relevancia || a.indice - b.indice)
    .slice(0, limite).map(({ item }) => item);
}
