/**
 * Camada que as páginas públicas usam para ler patrimônios e categorias.
 * Consulta a API real: GET /patrimonios, GET /patrimonios/:slug e GET /categorias.
 *
 * Fallback local da listagem: SÓ em desenvolvimento (import.meta.env.DEV)
 * e SÓ quando a rede falha (backend desligado). O detalhe sempre usa a API,
 * permitindo feedback e retry mesmo em desenvolvimento. Em produção, a
 * exceção sobe e o PatrimoniosContext mostra a mensagem. O mock é importado
 * dinamicamente, então não entra no bundle de produção que é carregado.
 *
 * ADAPTAÇÃO DE FORMATO (normalizarPatrimonio): o front foi escrito contra um
 * formato achatado ({ categoria: string, bairro, endereco, resumo,
 * imagemPrincipal, localizacao:{lat,lng}, detalhes }). O backend devolve um
 * formato relacional. A conversão acontece só aqui:
 *   - "id" é o SLUG (a rota pública é GET /patrimonios/:slug e a URL do
 *     front é /patrimonios/:id). O UUID fica em "uuid".
 *   - "categoria" é o slug da categoria PRINCIPAL; "categorias" lista a
 *     principal + as adicionais (usado nos filtros).
 *   - "detalhes" preserva as seções da API, com fallback para os textos
 *     de "historia" e "importanciaCultural" quando não houver seções.
 */
import api from "./api";

const POR_PAGINA = 100; // máximo aceito pelo backend (limite: 1..100)
const MAX_PAGINAS = 50; // trava de segurança contra loop infinito

/**
 * URL pública de um arquivo em /uploads. O banco guarda só o caminho
 * ("/uploads/patrimonios/x.jpg"); o arquivo é servido pelo Express, não pelo
 * Vite. Com a base da API relativa (Docker: "/api" + Nginx) o caminho já
 * funciona na mesma origem; com a base absoluta (dev local) é preciso
 * prefixar a origem do backend.
 *
 * O padrão da base TEM que ser o mesmo de services/api.js, senão em dev sem
 * .env a API responde em localhost:3333 e a imagem seria pedida ao Vite.
 */
export function resolverUrlPublica(url) {
  if (!url || !url.startsWith("/uploads/")) return url ?? "";
  const base = import.meta.env.VITE_API_BASE_URL || "http://localhost:3333/api";
  if (base.startsWith("/")) return url;
  try {
    const apiUrl = new URL(base);
    return `${apiUrl.origin}${url}`;
  } catch {
    return url;
  }
}

function avisarFallback(origem, err) {
  console.warn(
    `[patrimoniosApi] Backend indisponível em "${origem}" (${err.message}). ` +
      "Usando o catálogo local (somente em desenvolvimento).",
  );
}

/** Só cai no mock quando é dev E a falha foi de rede (sem resposta HTTP). */
function podeUsarMock(err) {
  return import.meta.env.DEV && !err.response;
}

async function carregarMock() {
  const { patrimoniosMock } = await import("../features/mocks/patrimoniosMock");
  return patrimoniosMock;
}

/**
 * Decimal do Prisma chega como string ("-23.4543000"); null/undefined/"" não
 * são coordenada (Number("") e Number(null) dariam 0). Devolve número finito
 * ou null.
 */
function coordenadaParaNumero(valor) {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "string" && valor.trim() === "") return null;

  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

/**
 * Formato do backend → formato que o resto do front espera. Se "p" já vier
 * achatado (mock local), devolve como está.
 */
export function normalizarReferencia(documento) {
  const tipo =
    documento.tipo === "ARQUIVO" || documento.tipo === "LINK"
      ? documento.tipo
      : documento.url?.startsWith("/uploads/") || documento.mimeType
        ? "ARQUIVO"
        : "LINK";
  return {
    id: documento.id,
    descricao: documento.descricao ?? documento.titulo ?? "",
    nomeArquivo:
      tipo === "ARQUIVO"
        ? (documento.nomeArquivo ?? documento.titulo ?? "")
        : null,
    url: resolverUrlPublica(documento.url),
    tipo,
  };
}

export function normalizarPatrimonio(p) {
  if (!p) return p;
  if (typeof p.categoria === "string") return p;

  const detalhesApi = Array.isArray(p.detalhes) ? p.detalhes : [];
  const detalhes = detalhesApi.length
    ? detalhesApi
    : [
        p.historia && {
          icone: "historia",
          titulo: "História",
          texto: p.historia,
        },
        p.importanciaCultural && {
          icone: "importancia",
          titulo: "Importância cultural",
          texto: p.importanciaCultural,
        },
      ].filter(Boolean);

  const adicionais = p.categoriasAdicionais ?? [];
  const loc = p.localizacao;
  const lat = coordenadaParaNumero(loc?.latitude);
  const lng = coordenadaParaNumero(loc?.longitude);

  return {
    id: p.slug,
    slug: p.slug,
    uuid: p.id,
    regiao: p.regiao ?? null,
    regiaoId: p.regiaoId ?? p.regiao?.id ?? null,
    numeroExibicao: p.numeroExibicao ?? null,
    ordemExibicao: p.ordemExibicao ?? null,
    nome: p.nome,
    categoria: p.categoria?.slug ?? "",
    categoriaId: p.categoria?.id ?? null,
    categorias: [p.categoria?.slug, ...adicionais.map((c) => c.slug)].filter(
      Boolean,
    ),
    categoriasAdicionaisIds: adicionais.map((c) => c.id),
    categoriasInfo: [p.categoria, ...adicionais].filter(Boolean),
    situacao: p.situacao,
    statusVisitacao: p.statusVisitacao ?? "NAO_INFORMADO",
    motivoRestricao: p.motivoRestricao ?? null,
    previsaoReabertura: p.previsaoReabertura ?? null,
    raioProtecaoEntornoMetros: p.raioProtecaoEntornoMetros ?? null,
    status: p.status, // só vem nas rotas /admin
    bairro: loc?.bairro ?? "",
    cidade: loc?.cidade ?? "",
    uf: loc?.uf ?? "",
    endereco: loc?.endereco ?? "",
    numero: loc?.numero ?? "",
    complemento: loc?.complemento ?? "",
    cep: loc?.cep ?? "",
    referencias: (p.documentos ?? []).map(normalizarReferencia),
    resumo: p.descricaoResumida,
    descricaoResumida: p.descricaoResumida,
    descricao: p.descricao,
    historia: p.historia ?? "",
    importanciaCultural: p.importanciaCultural ?? "",
    imagemPrincipal: resolverUrlPublica(p.imagens?.[0]?.url),
    imagens: (p.imagens ?? []).map((imagem) => ({
      ...imagem,
      url: resolverUrlPublica(imagem.url),
    })),
    localizacao: lat !== null && lng !== null ? { lat, lng } : null,
    detalhes,
    // O detalhe público já traz destinos filtrados e relações na ordem editorial.
    ligacoes: Array.isArray(p.ligacoes) ? p.ligacoes : [],
    rotas: (p.rotas ?? [])
      .slice()
      .sort((a, b) => a.ordem - b.ordem)
      .map((vinculo) => vinculo.rota),
  };
}

/**
 * Percorre todas as páginas de uma listagem paginada do backend
 * ({ success, data: { itens, paginacao: { pagina, totalPaginas } } }).
 */
export async function buscarTodasAsPaginas(caminho, params = {}) {
  const itens = [];

  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina += 1) {
    const { data } = await api.get(caminho, {
      params: { ...params, pagina, limite: POR_PAGINA },
    });
    const { itens: lote = [], paginacao } = data.data;
    itens.push(...lote);

    if (!paginacao || pagina >= paginacao.totalPaginas) break;
  }

  return itens;
}

/** GET /patrimonios (somente PUBLICADOS) */
export async function listarPatrimonios() {
  try {
    const itens = await buscarTodasAsPaginas("/patrimonios");
    return itens.map(normalizarPatrimonio);
  } catch (err) {
    if (!podeUsarMock(err)) throw err;
    avisarFallback("GET /patrimonios", err);
    return carregarMock();
  }
}

// Compartilha somente requisições em andamento (inclusive no StrictMode).
const detalhesPendentes = new Map();

/** GET /patrimonios/:slug — null no 404; erro de rede permanece visível. */
export function buscarPatrimonioPorId(id) {
  if (!detalhesPendentes.has(id)) {
    const pedido = carregarDetalhe(id).finally(() =>
      detalhesPendentes.delete(id),
    );
    detalhesPendentes.set(id, pedido);
  }
  return detalhesPendentes.get(id);
}

async function carregarDetalhe(id) {
  try {
    const { data } = await api.get(`/patrimonios/${encodeURIComponent(id)}`);
    return normalizarPatrimonio(data.data);
  } catch (err) {
    if (err.response?.status === 404) return null;
    throw err;
  }
}

/** GET /categorias → [{ id, nome, slug, descricao }] */
export async function listarCategorias() {
  const { data } = await api.get("/categorias");
  return data.data;
}

// ===== Cálculos locais (sem nova requisição) =====

export function calcularEstatisticas(patrimonios) {
  return {
    totalBens: patrimonios.length,
    totalBairros: new Set(patrimonios.map((p) => p.bairro).filter(Boolean))
      .size,
    totalCategorias: new Set(
      patrimonios.flatMap((p) => p.categorias ?? [p.categoria]),
    ).size,
    primeiroTombamento: 1988,
  };
}

export function contarPorCategoria(patrimonios) {
  return patrimonios.reduce((acc, item) => {
    for (const slug of item.categorias ?? [item.categoria]) {
      acc[slug] = (acc[slug] || 0) + 1;
    }
    return acc;
  }, {});
}
