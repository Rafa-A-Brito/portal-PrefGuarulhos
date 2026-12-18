import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlaquetaCard from "../src/features/mapa/PlaquetaCard";
import { PATRIMONIOS_SEM_DESTINO } from "./fixtures/localizacaoPatrimonios";
import { classesFotoPatrimonio } from "../src/features/patrimonio/cardPatrimonio";

const bem = { id: "bem", nome: "Patrimônio", categoria: "historico", bairro: "Bairro legado", cep: "99999-999", imagemPrincipal: "/imagem.jpg" };

test.each([undefined, "ABERTO", "NAO_INFORMADO", "ACESSO_PARCIAL", "TEMPORARIAMENTE_FECHADO", "SEM_VISITACAO_PUBLICA"])("tratamento da foto mantém conservação independente de visitação %s", statusVisitacao => {
  for (const situacao of [undefined, "PRESERVADO", "EM_RESTAURACAO", "NECESSITA_RESTAURACAO", "EM_RUINAS", "DEMOLIDO"]) {
    const classes = classesFotoPatrimonio({ situacao, statusVisitacao });
    expect(classes.includes("foto-atenuada")).toBe(["TEMPORARIAMENTE_FECHADO", "SEM_VISITACAO_PUBLICA"].includes(statusVisitacao));
    expect(classes.includes("foto-historica")).toBe(situacao === "DEMOLIDO");
  }
  expect(classesFotoPatrimonio(null)).toBe("");
});

test("foto histórica restrita preserva selos, favorito, fallback e destino", () => {
  abrir({ ...bem, situacao: "DEMOLIDO", statusVisitacao: "SEM_VISITACAO_PUBLICA" });
  const img = screen.getByRole("img");
  expect(img.closest("figure").className).toBe("foto-atenuada foto-historica");
  expect(img.closest("article").className).toContain("cat-cor--historico");
  expect(screen.getByText("Demolido")).toBeTruthy();
  expect(screen.getByText("Sem visitação pública")).toBeTruthy();
  fireEvent.error(img);
  expect(img.getAttribute("src")).toBe("/imagem-indisponivel.svg");
  expect(img.closest("figure").className).toBe("foto-atenuada foto-historica");
  expect(screen.getByRole("link", { name: /Ver detalhes/ }).getAttribute("href")).toBe("/patrimonios/bem");
});
function abrir(item) { render(<MemoryRouter><PlaquetaCard item={item} /></MemoryRouter>); }

test.each(["", null, undefined, "   "])("catálogo sem foto (%s) usa fallback neutro sem aviso React", imagemPrincipal => {
  const erro = vi.spyOn(console, "error");
  try {
    abrir({ ...bem, imagemPrincipal });
    expect(screen.getByRole("img").getAttribute("src")).toBe("/imagem-indisponivel.svg");
    expect(erro).not.toHaveBeenCalled();
  } finally { erro.mockRestore(); }
});

test("foto que falha não é substituída por fotografia de outro patrimônio", () => {
  abrir(bem);
  fireEvent.error(screen.getByRole("img"));
  expect(screen.getByRole("img").getAttribute("src")).toBe("/imagem-indisponivel.svg");
});

test.each(PATRIMONIOS_SEM_DESTINO)("card $slug não reapresenta bairro/CEP como endereço exclusivo", ({ slug, aviso }) => {
  abrir({ ...bem, id: slug, slug });
  expect(screen.getByText(aviso)).toBeTruthy();
  expect(screen.queryByText("Bairro legado")).toBeNull();
  expect(screen.queryByText("CEP 99999-999")).toBeNull();
  expect(screen.getByRole("link", { name: /Ver detalhes/ }).getAttribute("href")).toBe("/patrimonios/" + slug);
});

test("card normal mantém bairro e CEP", () => {
  abrir(bem);
  expect(screen.getByText("Bairro legado")).toBeTruthy();
  expect(screen.getByText("99999-999")).toBeTruthy();
});

test("card demolido indica referência histórica", () => {
  abrir({ ...bem, situacao: "DEMOLIDO" });
  expect(screen.getByText("Localização aproximada / referência histórica")).toBeTruthy();
});

test.each([
  ["TEMPORARIAMENTE_FECHADO", "Fechado"],
  ["ACESSO_PARCIAL", "Acesso parcial"],
  ["SEM_VISITACAO_PUBLICA", "Sem visitação pública"],
])("card %s exibe selo com texto/ícone e mantém o favorito acionável", (statusVisitacao, texto) => {
  abrir({ ...bem, statusVisitacao });
  const selo = screen.getByText(texto);
  expect(selo.closest("figure")).toBeTruthy();
  expect(selo.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
  const favorito = screen.getByRole("button", { name: /Patrimônio.*favoritos/ });
  const anterior = favorito.getAttribute("aria-pressed");
  fireEvent.click(favorito);
  expect(favorito.getAttribute("aria-pressed")).not.toBe(anterior);
});

test.each([undefined, "NAO_INFORMADO", "ABERTO"])("card com visitação %s não tem selo", statusVisitacao => {
  const { container } = render(<MemoryRouter><PlaquetaCard item={{ ...bem, statusVisitacao }} /></MemoryRouter>);
  expect(container.querySelector(".visitacao-selo")).toBeNull();
});
