/**
 * UI-F7 — decisão (pura) sobre o raio de proteção do entorno no Mapa.
 *
 * O raio vem de `buscarPatrimonioPorId` (detalhe público). A listagem NÃO
 * seleciona `raioProtecaoEntornoMetros`: o `null` que `normalizarPatrimonio`
 * coloca nos itens da lista significa "campo não consultado" e nunca é lido
 * aqui. O campo é documental: não é área legal calculada nem proibição.
 *
 * Esta função só decide o que mostrar; quem desenha é CirculoProtecaoEntorno.
 */
import { obterCoordenadas } from "./coordenadas";
import { classificarLocalizacao } from "./politicaLocalizacao";
import { formatarRaioProtecao } from "../raioProtecao";

// Contrato do backend: DECIMAL(12,3), de 0.001 a 999999999.999 m.
export const RAIO_MAXIMO_CADASTRAVEL_METROS = 999999999.999;

// Proteção defensiva da aplicação: distância entre antípodas (π · R).
// Não é um limite oficialmente documentado do Google Maps. Evita sugerir
// um perímetro para distâncias que dão a volta na esfera de referência.
const RAIO_ESFERA_REFERENCIA_METROS = 6378137;
export const RAIO_MAXIMO_REPRESENTAVEL_METROS =
  Math.PI * RAIO_ESFERA_REFERENCIA_METROS;

// Os dois conjuntos de coordenadas vêm do mesmo cadastro (Decimal com 7 casas);
// 1e-6° ≈ 0,11 m só absorve ruído de ponto flutuante.
const TOLERANCIA_COORDENADA_GRAUS = 1e-6;

/** "ausente" (null/undefined), "valido" ou "invalido". Nunca converte strings. */
export function classificarRaio(valor) {
  if (valor === null || valor === undefined) return "ausente";
  const valido =
    typeof valor === "number" &&
    Number.isFinite(valor) &&
    valor >= 0.001 &&
    valor <= RAIO_MAXIMO_CADASTRAVEL_METROS &&
    // A representação decimal canônica evita a imprecisão de valor * 1000
    // (por exemplo, 1.001). Não aceita strings nem arredonda valores inválidos.
    /^\d+(?:\.\d{1,3})?$/.test(String(valor));
  return valido ? "valido" : "invalido";
}

export function raioRepresentavel(raio) {
  return (
    classificarRaio(raio) === "valido" && raio < RAIO_MAXIMO_REPRESENTAVEL_METROS
  );
}

/** Há seleção, a lista carregou sem erro e o item está entre os filtrados. */
export function selecionadoEhElegivel({
  selecionado,
  filtrados = [],
  carregando = false,
  erro = null,
}) {
  if (carregando || erro || !selecionado?.id) return false;
  return filtrados.some((item) => item.id === selecionado.id);
}

function coordenadasCoerentes(a, b) {
  return (
    Math.abs(a.lat - b.lat) <= TOLERANCIA_COORDENADA_GRAUS &&
    Math.abs(a.lng - b.lng) <= TOLERANCIA_COORDENADA_GRAUS
  );
}

// 0,0 é o marcador-padrão de "sem posição": nunca ancora uma área.
const ehPontoNulo = ({ lat, lng }) => lat === 0 && lng === 0;

function limiteLegivel() {
  return Math.floor(RAIO_MAXIMO_REPRESENTAVEL_METROS / 1000).toLocaleString(
    "pt-BR",
  );
}

/** Ressalvas exibidas quando há raio válido, mas a área não é desenhada. */
export const RESSALVAS_AREA = Object.freeze({
  LOCALIZACAO_APROXIMADA:
    "Localização aproximada: a área não é desenhada no mapa, para não sugerir um perímetro sobre um ponto impreciso.",
  LOCALIZACAO_REFERENCIAL:
    "A localização deste bem é apenas uma referência (territorial ou de realização): a área não é desenhada no mapa.",
  PROVEDOR_ALTERNATIVO:
    "No modo alternativo do mapa não há representação geográfica: o raio é apresentado apenas como informação textual.",
  PROVEDOR_INDISPONIVEL:
    "O mapa não está disponível agora, por isso a área não pode ser exibida.",
  PROVEDOR_CARREGANDO:
    "O mapa está carregando: a área poderá ser exibida quando estiver disponível.",
  SEM_POSICAO:
    "Este patrimônio ainda não tem posição no mapa: a área não é desenhada.",
  COORDENADAS_INDISPONIVEIS:
    "O cadastro atual não traz coordenadas utilizáveis: a área não é desenhada.",
  COORDENADAS_INVALIDAS:
    "As coordenadas cadastradas não são válidas: a área não é desenhada.",
  COORDENADAS_DIVERGENTES:
    "As coordenadas do cadastro atual divergem da posição mostrada no mapa: a área não é desenhada, para evitar uma indicação incorreta.",
  get RAIO_NAO_REPRESENTAVEL() {
    return `O raio cadastrado excede o limite matemático adotado por precaução nesta visualização, cerca de ${limiteLegivel()} km: a área não é desenhada.`;
  },
});

function motivoLocalizacao(politica) {
  if (politica.tipo === "EXATA") return null;
  return politica.tipo === "APROXIMADA"
    ? "LOCALIZACAO_APROXIMADA"
    : "LOCALIZACAO_REFERENCIAL";
}

/** Por que a área NÃO pode ser desenhada (null = pode). */
function motivoSemArea({ selecionado, detalhe, provedor, raio }) {
  const politica = classificarLocalizacao(selecionado);
  const porLocalizacao =
    motivoLocalizacao(politica) ??
    motivoLocalizacao(classificarLocalizacao(detalhe));
  if (porLocalizacao) return porLocalizacao;
  if (provedor === "alternativo") return "PROVEDOR_ALTERNATIVO";
  if (provedor === "carregando") return "PROVEDOR_CARREGANDO";
  if (provedor !== "pronto") return "PROVEDOR_INDISPONIVEL";

  const marcador = politica.coordenadasMarcador;
  if (!marcador) return "SEM_POSICAO";
  const doDetalhe = obterCoordenadas(detalhe);
  if (!doDetalhe) return "COORDENADAS_INDISPONIVEIS";
  if (ehPontoNulo(marcador) || ehPontoNulo(doDetalhe))
    return "COORDENADAS_INVALIDAS";
  if (!coordenadasCoerentes(marcador, doDetalhe))
    return "COORDENADAS_DIVERGENTES";
  if (!raioRepresentavel(raio)) return "RAIO_NAO_REPRESENTAVEL";
  return null;
}

const BASE = Object.freeze({
  raioMetros: null,
  raioFormatado: "",
  area: null,
  motivoSemArea: null,
  ressalva: "",
});

/**
 * @param selecionado item da lista (contexto compartilhado)
 * @param elegivel   resultado de selecionadoEhElegivel
 * @param consulta   { status, detalhe } de useRaioProtecaoEntorno
 * @param provedor   "alternativo" | "indisponivel" | "carregando" | "pronto"
 * @returns {{ estado, raioMetros, raioFormatado, area, motivoSemArea, ressalva }}
 *   estado: inativo | fora-do-filtro | carregando | erro | indisponivel |
 *           sem-cadastro | invalido | valido.
 *   area (só em "valido" e desenhável): { centro: {lat, lng}, raioMetros }.
 */
export function avaliarProtecaoEntorno({
  selecionado,
  elegivel,
  consulta,
  provedor = "pronto",
}) {
  if (!selecionado) return { ...BASE, estado: "inativo" };
  if (!elegivel) return { ...BASE, estado: "fora-do-filtro" };

  switch (consulta?.status) {
    case "erro":
      return { ...BASE, estado: "erro" };
    case "indisponivel":
      return { ...BASE, estado: "indisponivel" };
    case "carregado":
      break;
    default:
      return { ...BASE, estado: "carregando" };
  }

  // A resposta precisa ser do patrimônio selecionado agora.
  const detalhe = consulta.detalhe;
  if (!detalhe || detalhe.id !== selecionado.id) {
    return { ...BASE, estado: "indisponivel" };
  }

  const raio = detalhe.raioProtecaoEntornoMetros;
  const tipo = classificarRaio(raio);
  if (tipo === "ausente") return { ...BASE, estado: "sem-cadastro" };
  if (tipo === "invalido") return { ...BASE, estado: "invalido" };

  const motivo = motivoSemArea({ selecionado, detalhe, provedor, raio });
  return {
    ...BASE,
    estado: "valido",
    raioMetros: raio,
    raioFormatado: formatarRaioProtecao(raio),
    motivoSemArea: motivo,
    ressalva: motivo ? RESSALVAS_AREA[motivo] : "",
    area: motivo
      ? null
      : {
          centro: classificarLocalizacao(selecionado).coordenadasMarcador,
          raioMetros: raio,
        },
  };
}

// ----- Estilo do círculo -----
// Fonte única: custom properties em Mapa.css (.mapa-shell). Os valores abaixo
// só valem se o mapa estiver fora dele.
const ESTILO_PADRAO = Object.freeze({
  preenchimento: "#fab748",
  opacidade: 0.26,
  contorno: "#a34f00",
});

export function lerEstiloArea(elemento) {
  if (!elemento || typeof getComputedStyle !== "function") {
    return { ...ESTILO_PADRAO };
  }
  const css = getComputedStyle(elemento);
  const ler = (nome) => css.getPropertyValue(nome).trim();
  const opacidade = Number.parseFloat(ler("--protecao-opacidade"));
  return {
    preenchimento: ler("--protecao-cor") || ESTILO_PADRAO.preenchimento,
    opacidade:
      Number.isFinite(opacidade) && opacidade >= 0 && opacidade <= 1
        ? opacidade
        : ESTILO_PADRAO.opacidade,
    contorno: ler("--protecao-contorno") || ESTILO_PADRAO.contorno,
  };
}
