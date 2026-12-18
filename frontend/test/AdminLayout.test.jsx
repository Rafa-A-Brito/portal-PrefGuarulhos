import { useEffect, useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import AdminLayout from "../src/features/admin/components/AdminLayout";

const mocks = vi.hoisted(() => ({ perfil: "ADMIN", consulta: vi.fn(), logout: vi.fn() }));
vi.mock("../src/hooks/useAuth", () => ({ useAuth: () => ({ usuario: { nome: "Pessoa", perfil: mocks.perfil }, logout: mocks.logout }) }));
let movel, listeners;
beforeEach(() => {
  localStorage.clear(); mocks.perfil = "ADMIN"; vi.clearAllMocks();
  movel = false; listeners = new Set();
  vi.stubGlobal("matchMedia", () => ({ matches: movel, addEventListener: (_, fn) => listeners.add(fn), removeEventListener: (_, fn) => listeners.delete(fn) }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); });
function Conteudo() {
  const [filtro, setFiltro] = useState("");
  useEffect(() => { mocks.consulta(); }, []);
  return <input aria-label="Filtro preservado" value={filtro} onChange={e => setFiltro(e.target.value)} />;
}
function abrir() {
  return render(<MemoryRouter initialEntries={["/admin"]}><Routes><Route element={<AdminLayout />}><Route path="/admin" element={<Conteudo />} /></Route></Routes></MemoryRouter>);
}
test("recolher preserva Outlet, formulário, consulta e quatro grupos; preferência sobrevive à montagem", () => {
  const view = abrir();
  const input = screen.getByLabelText("Filtro preservado");
  fireEvent.change(input, { target: { value: "Centro" } });
  fireEvent.click(screen.getByRole("button", { name: "Barra lateral" }));
  expect(screen.getByLabelText("Filtro preservado")).toBe(input);
  expect(input.value).toBe("Centro");
  expect(mocks.consulta).toHaveBeenCalledTimes(1);
  for (const name of ["Visão geral", "Acervo", "Conteúdo", "Gestão"]) expect(screen.getByRole("region", { name })).toBeTruthy();
  expect(view.container.querySelector("main").dataset.largura).toBe("ampla");
  expect(localStorage.getItem("admin:barra-lateral")).toBe("recolhida");
  view.unmount(); abrir();
  expect(screen.getByRole("button", { name: "Barra lateral" }).getAttribute("aria-expanded")).toBe("false");
});
test("falhas de leitura e escrita do localStorage não impedem alternância", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw Error("bloqueado"); });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw Error("cheio"); });
  abrir(); const botao = screen.getByRole("button", { name: "Barra lateral" });
  expect(botao.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(botao); expect(botao.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(botao); expect(botao.getAttribute("aria-expanded")).toBe("true");
});
test("mobile oculta navegação e conta sem alterar preferência desktop ou remontar conteúdo", () => {
  localStorage.setItem("admin:barra-lateral", "recolhida"); abrir();
  act(() => { movel = true; listeners.forEach(fn => fn()); });
  const menu = screen.getByRole("button", { name: "Menu de navegação" });
  expect(menu.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(menu);
  expect(screen.queryByRole("navigation", { name: "Menu do painel" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Sair" })).toBeNull();
  expect(localStorage.getItem("admin:barra-lateral")).toBe("recolhida");
  fireEvent.click(menu);
  expect(screen.getByRole("link", { name: "Patrimônios" })).toBeTruthy();
  expect(mocks.consulta).toHaveBeenCalledTimes(1);
});
test("EDITOR mantém somente links autorizados e ações da conta no trilho", () => {
  mocks.perfil = "EDITOR"; abrir(); fireEvent.click(screen.getByRole("button", { name: "Barra lateral" }));
  for (const name of ["Usuários", "Regiões", "Histórico de alterações", "Feedback do portal"]) expect(screen.queryByRole("link", { name })).toBeNull();
  for (const name of ["Dashboard", "Patrimônios", "Exposições", "Novidades", "Alterar senha", "Voltar ao site"]) expect(screen.getByRole("link", { name })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Sair" })); expect(mocks.logout).toHaveBeenCalledTimes(1);
});
test("dica no trilho aparece por foco e fecha com Escape", () => {
  abrir(); fireEvent.click(screen.getByRole("button", { name: "Barra lateral" }));
  const link = screen.getByRole("link", { name: "Patrimônios" });
  vi.spyOn(link, "matches").mockReturnValue(true);
  fireEvent.focusIn(link);
  expect(document.querySelector(".admin-sidebar-dica").textContent).toBe("Patrimônios");
  fireEvent.keyDown(link, { key: "Escape" });
  expect(document.querySelector(".admin-sidebar-dica")).toBeNull();
});
