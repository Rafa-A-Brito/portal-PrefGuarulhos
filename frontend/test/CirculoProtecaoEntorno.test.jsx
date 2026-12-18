import { render } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import CirculoProtecaoEntorno from "../src/features/mapa/CirculoProtecaoEntorno";

const circulos = [];
const Circle = vi.fn(function (opcoes) {
  this.opcoes = opcoes; this.setMap = vi.fn(); circulos.push(this);
});
const centro = { lat: -23.45, lng: -46.53 };
const elemento = document.createElement("div");
const map = { getDiv: () => elemento, fitBounds: vi.fn(), setZoom: vi.fn(), setCenter: vi.fn() };
beforeEach(() => {
  circulos.length = 0; vi.clearAllMocks();
  elemento.style.cssText = "--protecao-cor:#fab748;--protecao-opacidade:0.26;--protecao-contorno:#a34f00";
  vi.stubGlobal("google", { maps: { Circle, StrokePosition: { INSIDE: "inside" } } });
});
afterEach(() => vi.unstubAllGlobals());

test("usa distância exata, estilo translúcido e não captura interações nem reenquadra", () => {
  const view = render(<CirculoProtecaoEntorno map={map} centro={centro} raioMetros={1234.567} />);
  expect(Circle).toHaveBeenCalledExactlyOnceWith({ map, center: centro, radius: 1234.567,
    clickable: false, draggable: false, editable: false, zIndex: 0,
    fillColor: "#fab748", fillOpacity: 0.26, strokeColor: "#a34f00", strokeOpacity: 1,
    strokeWeight: 3, strokePosition: "inside" });
  view.rerender(<CirculoProtecaoEntorno map={map} centro={{ ...centro }} raioMetros={1234.567} />);
  expect(Circle).toHaveBeenCalledTimes(1);
  expect(map.fitBounds).not.toHaveBeenCalled(); expect(map.setZoom).not.toHaveBeenCalled(); expect(map.setCenter).not.toHaveBeenCalled();
  view.unmount(); expect(circulos[0].setMap).toHaveBeenCalledExactlyOnceWith(null);
});

test("remove o círculo anterior ao mudar centro, raio, instância, ocultar e desmontar", () => {
  const view = render(<CirculoProtecaoEntorno map={map} centro={centro} raioMetros={0.001} />);
  view.rerender(<CirculoProtecaoEntorno map={map} centro={{ lat: -23.46, lng: -46.54 }} raioMetros={1.001} />);
  expect(circulos[0].setMap).toHaveBeenCalledWith(null);
  const outro = { ...map };
  view.rerender(<CirculoProtecaoEntorno map={outro} centro={centro} raioMetros={1.001} />);
  expect(circulos[1].setMap).toHaveBeenCalledWith(null);
  view.rerender(null); expect(circulos[2].setMap).toHaveBeenCalledWith(null);
  view.rerender(<CirculoProtecaoEntorno map={map} centro={centro} raioMetros={1.001} />);
  view.unmount(); expect(circulos[3].setMap).toHaveBeenCalledWith(null);
});

test("não cria sem instância ou Circle; StrictMode limpa todas as instâncias", () => {
  const view = render(<CirculoProtecaoEntorno map={null} centro={centro} raioMetros={10} />);
  expect(Circle).not.toHaveBeenCalled();
  vi.stubGlobal("google", { maps: {} });
  view.rerender(<CirculoProtecaoEntorno map={map} centro={centro} raioMetros={10} />);
  expect(Circle).not.toHaveBeenCalled(); view.unmount();
  vi.stubGlobal("google", { maps: { Circle } });
  const strict = render(<StrictMode><CirculoProtecaoEntorno map={map} centro={centro} raioMetros={10} /></StrictMode>);
  expect(circulos).toHaveLength(2);
  expect(circulos[0].setMap).toHaveBeenCalledWith(null);
  strict.unmount(); expect(circulos[1].setMap).toHaveBeenCalledWith(null);
});
