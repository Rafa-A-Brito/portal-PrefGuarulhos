import { describe, expect, it } from "vitest";
import {
  RAIO_MAXIMO_REPRESENTAVEL_METROS,
  avaliarProtecaoEntorno,
  classificarRaio,
  lerEstiloArea,
  raioRepresentavel,
  selecionadoEhElegivel,
} from "../src/features/mapa/raioProtecaoMapa";

// Dados sintéticos: nada aqui é cadastro nem distância oficial.
const POSICAO = { lat: -23.4542, lng: -46.5268 };
const item = (extra = {}) => ({
  id: "espaco-imaginario-1-demo",
  slug: "espaco-imaginario-1-demo",
  categoria: "arquitetonico",
  categorias: ["arquitetonico"],
  situacao: null,
  localizacao: { ...POSICAO },
  // A listagem não traz o raio: normalizarPatrimonio preenche null.
  raioProtecaoEntornoMetros: null,
  ...extra,
});
const detalhe = (raio, extra = {}) => item({ raioProtecaoEntornoMetros: raio, ...extra });
const consulta = (d) => ({ status: "carregado", detalhe: d });
const avaliar = (selecionado, d, provedor = "pronto") =>
  avaliarProtecaoEntorno({
    selecionado,
    elegivel: true,
    consulta: consulta(d),
    provedor,
  });

describe("classificarRaio / raioRepresentavel", () => {
  it("respeita exatamente a escala Decimal(12,3), inclusive frações binárias", () => {
    for (const valor of [0.001, 1.001, 1.003, 1234.567, 999999999.999]) {
      expect(classificarRaio(valor)).toBe("valido");
    }
    for (const valor of [0.0001, 1.0001, 1234.5678, 999999999.9991, 0.1 + 0.2, "0.001", "999999999.999"]) {
      expect(classificarRaio(valor)).toBe("invalido");
    }
  });
  it("distingue ausente, válido e inválido sem converter strings", () => {
    expect(classificarRaio(null)).toBe("ausente");
    expect(classificarRaio(undefined)).toBe("ausente");
    expect(classificarRaio(100)).toBe("valido");
    expect(classificarRaio(0.001)).toBe("valido");
    expect(classificarRaio(999999999.999)).toBe("valido");
    for (const ruim of ["100", "", 0, -5, NaN, Infinity, 1000000000, {}, true]) {
      expect(classificarRaio(ruim)).toBe("invalido");
    }
  });

  it("aplica a proteção defensiva (π · R), sem cortar raios válidos abaixo disso", () => {
    expect(raioRepresentavel(1500.5)).toBe(true);
    expect(raioRepresentavel(Math.floor(RAIO_MAXIMO_REPRESENTAVEL_METROS * 1000) / 1000)).toBe(true);
    expect(raioRepresentavel(RAIO_MAXIMO_REPRESENTAVEL_METROS)).toBe(false);
    expect(raioRepresentavel(999999999.999)).toBe(false);
  });
});

describe("selecionadoEhElegivel", () => {
  const lista = [item(), item({ id: "outro" })];
  it("exige seleção na lista filtrada e lista disponível", () => {
    expect(selecionadoEhElegivel({ selecionado: item(), filtrados: lista })).toBe(true);
    expect(selecionadoEhElegivel({ selecionado: item({ id: "x" }), filtrados: lista })).toBe(false);
    expect(selecionadoEhElegivel({ selecionado: null, filtrados: lista })).toBe(false);
    expect(selecionadoEhElegivel({ selecionado: item(), filtrados: lista, carregando: true })).toBe(false);
    expect(selecionadoEhElegivel({ selecionado: item(), filtrados: lista, erro: "falha" })).toBe(false);
  });
});

describe("avaliarProtecaoEntorno", () => {
  it("não decide nada sem seleção, fora dos filtros ou durante a consulta", () => {
    expect(avaliarProtecaoEntorno({ selecionado: null }).estado).toBe("inativo");
    expect(
      avaliarProtecaoEntorno({ selecionado: item(), elegivel: false, consulta: consulta(detalhe(100)) }).estado,
    ).toBe("fora-do-filtro");
    for (const status of ["inativo", "carregando"]) {
      const r = avaliarProtecaoEntorno({ selecionado: item(), elegivel: true, consulta: { status } });
      // null da listagem NÃO é "sem cadastro".
      expect(r.estado).toBe("carregando");
      expect(r.area).toBeNull();
    }
  });

  it("diferencia erro, detalhe indisponível e resposta de outro item", () => {
    const base = { selecionado: item(), elegivel: true };
    expect(avaliarProtecaoEntorno({ ...base, consulta: { status: "erro" } }).estado).toBe("erro");
    expect(avaliarProtecaoEntorno({ ...base, consulta: { status: "indisponivel" } }).estado).toBe("indisponivel");
    expect(avaliar(item(), detalhe(100, { id: "outro" })).estado).toBe("indisponivel");
  });

  it("raio null no detalhe = sem cadastro; valor fora do contrato = inválido", () => {
    expect(avaliar(item(), detalhe(null)).estado).toBe("sem-cadastro");
    expect(avaliar(item(), detalhe("100")).estado).toBe("invalido");
    expect(avaliar(item(), detalhe(0)).estado).toBe("invalido");
  });

  it("raio válido em localização EXATA gera a área exata, sem arredondar", () => {
    const r = avaliar(item(), detalhe(1234.567));
    expect(r.estado).toBe("valido");
    expect(r.area).toEqual({ centro: POSICAO, raioMetros: 1234.567 });
    expect(r.raioMetros).toBe(1234.567);
    expect(r.raioFormatado).toBe("1.234,567 m");
    expect(r.ressalva).toBe("");
  });

  it("ignora o raio da listagem (a decisão vem do detalhe)", () => {
    const r = avaliar(item({ raioProtecaoEntornoMetros: 9999 }), detalhe(100));
    expect(r.raioMetros).toBe(100);
  });

  it("mantém o texto, sem área, para localização não exata", () => {
    const demolido = avaliar(item({ situacao: "DEMOLIDO" }), detalhe(250, { situacao: "DEMOLIDO" }));
    expect(demolido.estado).toBe("valido");
    expect(demolido.area).toBeNull();
    expect(demolido.motivoSemArea).toBe("LOCALIZACAO_APROXIMADA");
    expect(demolido.raioFormatado).toBe("250 m");

    const imaterial = item({ categoria: "imaterial", categorias: ["imaterial"] });
    expect(avaliar(imaterial, { ...detalhe(150), ...imaterial, raioProtecaoEntornoMetros: 150 }).motivoSemArea).toBe(
      "LOCALIZACAO_REFERENCIAL",
    );

    // Slug tratado como referência pela política (entrada sintética de teste).
    const territorial = item({ id: "antigo-poco-municipal", slug: "antigo-poco-municipal" });
    const r = avaliar(territorial, { ...territorial, raioProtecaoEntornoMetros: 100 });
    expect(r.area).toBeNull();
    expect(r.motivoSemArea).toBe("LOCALIZACAO_REFERENCIAL");
  });

  it("se o detalhe passou a ser não exato, não desenha sobre o marcador antigo", () => {
    const r = avaliar(item(), detalhe(100, { situacao: "DEMOLIDO" }));
    expect(r.area).toBeNull();
    expect(r.motivoSemArea).toBe("LOCALIZACAO_APROXIMADA");
  });

  it("não desenha com coordenadas ausentes, nulas, divergentes ou sem posição", () => {
    expect(avaliar(item(), detalhe(100, { localizacao: null })).motivoSemArea).toBe("COORDENADAS_INDISPONIVEIS");
    expect(avaliar(item({ localizacao: null }), detalhe(100, { localizacao: null })).motivoSemArea).toBe("SEM_POSICAO");
    const zero = { lat: 0, lng: 0 };
    expect(avaliar(item({ localizacao: zero }), detalhe(100, { localizacao: zero })).motivoSemArea).toBe(
      "COORDENADAS_INVALIDAS",
    );
    const longe = { lat: POSICAO.lat - 0.001, lng: POSICAO.lng };
    expect(avaliar(item(), detalhe(100, { localizacao: longe })).motivoSemArea).toBe("COORDENADAS_DIVERGENTES");
    // ruído de ponto flutuante não é divergência
    const quase = { lat: POSICAO.lat + 1e-9, lng: POSICAO.lng };
    expect(avaliar(item(), detalhe(100, { localizacao: quase })).area).not.toBeNull();
  });

  it("informa a precaução matemática da visualização sem desenhar", () => {
    const grande = avaliar(item(), detalhe(999999999.999));
    expect(grande.estado).toBe("valido");
    expect(grande.area).toBeNull();
    expect(grande.motivoSemArea).toBe("RAIO_NAO_REPRESENTAVEL");
    expect(grande.ressalva).toContain("20.037 km");
    expect(grande.raioFormatado).toBe("999.999.999,999 m");
  });

  it("modo alternativo e mapa indisponível só têm texto", () => {
    expect(avaliar(item(), detalhe(100), "alternativo").motivoSemArea).toBe("PROVEDOR_ALTERNATIVO");
    expect(avaliar(item(), detalhe(100), "alternativo").area).toBeNull();
    expect(avaliar(item(), detalhe(100), "indisponivel").motivoSemArea).toBe("PROVEDOR_INDISPONIVEL");
    expect(avaliar(item(), detalhe(100), "carregando").area).toBeNull();
    expect(avaliar(item(), detalhe(100), "carregando").motivoSemArea).toBe("PROVEDOR_CARREGANDO");
  });
});

describe("lerEstiloArea", () => {
  it("usa o padrão institucional fora do navegador", () => {
    expect(lerEstiloArea(null)).toEqual({
      preenchimento: "#fab748",
      opacidade: 0.26,
      contorno: "#a34f00",
    });
  });
});
