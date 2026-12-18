import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect, useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Mapa from "../src/pages/Mapa/Mapa";
import { PatrimoniosContext } from "../src/context/patrimoniosContextInstance";
import { buscarPatrimonioPorId } from "../src/services/patrimoniosApi";

const estado = vi.hoisted(() => ({
  provedor: { configurado: true, pronto: true, erro: null },
  map: { fitBounds: vi.fn(), setZoom: vi.fn(), getDiv: () => document.createElement("div") },
  montar: true, options: null, centro: null, zoom: null,
}));
vi.mock("../src/hooks/useGoogleMaps", () => ({ GOOGLE_MAPS_MAP_ID: "teste", useGoogleMaps: () => estado.provedor }));
vi.mock("../src/services/patrimoniosApi", () => ({ buscarPatrimonioPorId: vi.fn() }));
vi.mock("@react-google-maps/api", () => ({
  GoogleMap: ({ children, onLoad, onUnmount, options, center, zoom }) => {
    estado.options = options; estado.centro = center; estado.zoom = zoom;
    useEffect(() => { if (estado.montar) onLoad(estado.map); return onUnmount; }, [onLoad, onUnmount]);
    return <div data-testid="mapa">{children}</div>;
  },
}));
const marcadores = [], circulos = [];
class Marcador extends HTMLElement {
  constructor(opcoes) { super(); Object.assign(this, opcoes); marcadores.push(this); }
}
customElements.define("ui-f7-marcador", Marcador);
const Circle = vi.fn(function (opcoes) {
  this.opcoes = opcoes; this.setMap = vi.fn(); circulos.push(this);
});
const item = (id, extra = {}) => ({ id, nome: `Bem ${id}`, categoria: "historico", resumo: "Descrição de ensaio",
  localizacao: { lat: -23.45, lng: -46.53 }, raioProtecaoEntornoMetros: null, ...extra });
const a = item("A"), b = item("B");
const itens = [a, b];
const detalhe = (p, raio = 123.456) => ({ ...p, raioProtecaoEntornoMetros: raio });
function Contexto({ lista, extra }) {
  const [selecionado, setSelecionado] = useState(null);
  return <PatrimoniosContext.Provider value={{ patrimonios: lista, selecionado, setSelecionado, ...extra }}><Mapa /></PatrimoniosContext.Provider>;
}
const pagina = (lista = itens, extra = {}) => <MemoryRouter><Contexto lista={lista} extra={extra} /></MemoryRouter>;
const selecionar = id => fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`Bem ${id}`) })[0]);
const painel = () => screen.getByRole("region", { name: "Patrimônio selecionado" });
const vivos = () => circulos.filter(c => !c.setMap.mock.calls.length);
function pendente() {
  let resolve;
  const promise = new Promise(sim => { resolve = sim; });
  return { promise, resolve };
}
beforeEach(() => {
  vi.clearAllMocks(); buscarPatrimonioPorId.mockReset();
  buscarPatrimonioPorId.mockImplementation(async id => detalhe(itens.find(p => p.id === id)));
  estado.provedor = { configurado: true, pronto: true, erro: null }; estado.montar = true;
  marcadores.length = 0; circulos.length = 0;
  vi.stubGlobal("google", { maps: { Circle, marker: { AdvancedMarkerElement: Marcador }, LatLngBounds: class { extend = vi.fn(); } } });
});
afterEach(() => vi.unstubAllGlobals());

test("consulta só a seleção; ocultar, trocar por marcador, fechar e desmontar removem a área sem reenquadrar", async () => {
  const view = render(pagina());
  expect(buscarPatrimonioPorId).not.toHaveBeenCalled(); expect(marcadores).toHaveLength(2);
  const enquadramentos = estado.map.fitBounds.mock.calls.length;
  selecionar("A");
  const controle = await screen.findByRole("switch");
  expect(buscarPatrimonioPorId).toHaveBeenCalledExactlyOnceWith("A");
  expect(controle.getAttribute("aria-checked")).toBe("true");
  await waitFor(() => expect(vivos()).toHaveLength(1));
  expect(vivos()[0].opcoes.radius).toBe(123.456);
  expect(vivos()[0].opcoes.clickable).toBe(false);
  fireEvent.click(controle); expect(vivos()).toHaveLength(0);
  expect(controle.getAttribute("aria-checked")).toBe("false");
  act(() => marcadores[1].dispatchEvent(new Event("gmp-click")));
  await waitFor(() => expect(vivos()).toHaveLength(1));
  expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
  expect(within(painel()).getByRole("heading", { name: "Bem B" })).toBeTruthy();
  const circuloB = vivos()[0];
  selecionar("A");
  expect(circuloB.setMap).toHaveBeenCalledWith(null);
  await waitFor(() => expect(vivos()).toHaveLength(1));
  expect(marcadores).toHaveLength(2);
  expect(estado.map.fitBounds).toHaveBeenCalledTimes(enquadramentos);
  expect(estado.map.setZoom).not.toHaveBeenCalled();
  expect(estado.centro).toEqual({ lat: -23.4542, lng: -46.5268 }); expect(estado.zoom).toBe(13);
  expect(estado.options.mapId).toBe("teste");
  fireEvent.click(screen.getByRole("button", { name: "Fechar detalhes" }));
  expect(vivos()).toHaveLength(0); expect(screen.queryByRole("switch")).toBeNull();
  selecionar("A"); await screen.findByRole("switch");
  await waitFor(() => expect(vivos()).toHaveLength(1));
  view.unmount(); expect(vivos()).toHaveLength(0); expect(marcadores.every(m => m.map === null)).toBe(true);
});

test("filtros descartam resposta pendente e remover filtro abre novo ciclo visível", async () => {
  const antigo = pendente(), novo = pendente();
  buscarPatrimonioPorId.mockReturnValueOnce(antigo.promise).mockReturnValueOnce(novo.promise);
  render(pagina()); selecionar("A");
  expect(within(painel()).getByRole("status").textContent).toContain("Consultando");
  const campo = screen.getByRole("combobox", { name: /Pesquisar patrimônios/ });
  fireEvent.change(campo, { target: { value: "Bem B" } });
  await act(async () => antigo.resolve(detalhe(a, 10)));
  expect(within(painel()).getByText(/entre os resultados filtrados/)).toBeTruthy();
  expect(Circle).not.toHaveBeenCalled();
  fireEvent.change(campo, { target: { value: "" } });
  expect(screen.queryByText("10 m")).toBeNull();
  await act(async () => novo.resolve(detalhe(a, 20)));
  expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
  await waitFor(() => expect(vivos()).toHaveLength(1));
  expect(vivos()[0].opcoes.radius).toBe(20);
  fireEvent.change(campo, { target: { value: "Bem B" } });
  expect(vivos()).toHaveLength(0);
  expect(buscarPatrimonioPorId.mock.calls).toEqual([["A"], ["A"]]);
});

test("fechar o painel descarta a resposta atrasada", async () => {
  const pedido = pendente(); buscarPatrimonioPorId.mockReturnValue(pedido.promise);
  render(pagina()); selecionar("A"); fireEvent.click(screen.getByRole("button", { name: "Fechar detalhes" }));
  await act(async () => pedido.resolve(detalhe(a)));
  expect(screen.queryByRole("region", { name: "Patrimônio selecionado" })).toBeNull();
  expect(Circle).not.toHaveBeenCalled();
});

test("erro, retry, 404, ausência e valor inválido têm mensagens próprias sem afirmar ausência de restrições", async () => {
  buscarPatrimonioPorId.mockRejectedValueOnce(new Error("rede")).mockResolvedValueOnce(null)
    .mockResolvedValueOnce(detalhe(a, null)).mockResolvedValueOnce(detalhe(b, "100"));
  render(pagina()); selecionar("A");
  expect(await screen.findByText("Não foi possível consultar o raio de proteção agora.")).toBeTruthy();
  expect(within(painel()).getByText(/Isso não indica/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(await screen.findByText(/Os detalhes atuais deste patrimônio/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(await screen.findByText("Nenhum raio de proteção do entorno cadastrado neste portal.")).toBeTruthy();
  expect(within(painel()).getByText(/Isso não significa ausência/)).toBeTruthy();
  selecionar("B"); expect(await screen.findByText(/valor de raio que não pôde ser interpretado/)).toBeTruthy();
  expect(Circle).not.toHaveBeenCalled();
});

test.each([
  ["alternativo", { configurado: false, pronto: false }, true, true, /modo alternativo/],
  ["carregando", { configurado: true, pronto: false }, true, true, /mapa está carregando/],
  ["erro", { configurado: true, pronto: false, erro: new Error("mapa") }, true, true, /mapa não está disponível/],
  ["sem instância", { configurado: true, pronto: true }, false, true, /mapa não está disponível/],
  ["sem Circle", { configurado: true, pronto: true }, true, false, /mapa não está disponível/],
])("%s mantém o raio exclusivamente textual", async (_nome, provedor, montar, circle, mensagem) => {
  estado.provedor = provedor; estado.montar = montar;
  if (!circle) delete window.google.maps.Circle;
  render(pagina()); selecionar("A");
  expect(await screen.findByText("123,456 m")).toBeTruthy();
  expect(within(painel()).getByText(mensagem)).toBeTruthy();
  expect(screen.queryByRole("switch")).toBeNull(); expect(Circle).not.toHaveBeenCalled();
  expect(document.querySelector(".mapa-legenda-area")).toBeNull();
});

test.each([
  ["demolido", { situacao: "DEMOLIDO" }],
  ["referencial", { categoria: "imaterial" }],
  ["territorial", { slug: "antigo-poco-municipal" }],
  ["sem posição", { localizacao: null }],
  ["ponto nulo", { localizacao: { lat: 0, lng: 0 } }],
  ["coordenada inválida", { localizacao: { lat: 91, lng: -46 } }],
])("%s não gera círculo", async (_nome, extra) => {
  const registro = item("C", extra);
  buscarPatrimonioPorId.mockResolvedValue(detalhe(registro));
  render(pagina([registro])); selecionar("C");
  await screen.findByText("123,456 m"); expect(screen.queryByRole("switch")).toBeNull(); expect(Circle).not.toHaveBeenCalled();
});

test("detalhe com coordenadas divergentes não ancora círculo no marcador antigo", async () => {
  buscarPatrimonioPorId.mockResolvedValue(detalhe({ ...a, localizacao: { lat: -23.46, lng: -46.54 } }));
  render(pagina()); selecionar("A");
  expect(await screen.findByText(/divergem da posição/)).toBeTruthy(); expect(Circle).not.toHaveBeenCalled();
});

test("perda do provedor remove a área e a recuperação restabelece o controle", async () => {
  const view = render(pagina()); selecionar("A"); await screen.findByRole("switch");
  await waitFor(() => expect(vivos()).toHaveLength(1));
  estado.provedor = { configurado: true, pronto: false, erro: new Error("indisponível") };
  view.rerender(pagina()); expect(vivos()).toHaveLength(0); expect(screen.queryByRole("switch")).toBeNull();
  estado.provedor = { configurado: true, pronto: true };
  view.rerender(pagina()); await screen.findByRole("switch");
  await waitFor(() => expect(vivos()).toHaveLength(1));
});
