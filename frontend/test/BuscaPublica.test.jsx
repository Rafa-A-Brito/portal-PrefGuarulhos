import { expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import Inicio from "../src/pages/Inicio/Inicio";
import Mapa from "../src/pages/Mapa/Mapa";
import Patrimonios from "../src/pages/Patrimonios/Patrimonios";
import Navbar from "../src/components/Navbar/NavBar";
import { PatrimoniosContext } from "../src/context/patrimoniosContextInstance";
import { AuthContext } from "../src/context/AuthContextInstance";

vi.mock("../src/services/regioesApi", () => ({ listarRegioes: async () => [] }));
vi.mock("../src/features/mapa/MapaPatrimonios", () => ({ default: () => <div>Mapa de teste</div> }));
vi.mock("../src/features/favoritos/useFavoritos", () => ({ useFavoritos: () => ({ ids: new Set(["estacao"]), ehFavorito: () => false, alternar: vi.fn() }) }));
const itens = [
  { id: "estacao", nome: "Estação Central", categoria: "ferroviario", regiao: { slug: "centro", nome: "Centro" } },
  { id: "estacao-outra", nome: "Estação Outra", categoria: "ferroviario", regiao: { slug: "norte", nome: "Norte" } },
  { id: "casa", nome: "Casa histórica", categoria: "historico" },
];
function Local() { const l = useLocation(); return <output data-testid="local">{l.pathname + l.search}</output>; }
function abrir(elemento, rota = "/", extra = {}) {
  return render(<MemoryRouter initialEntries={[rota]}><AuthContext.Provider value={{ autenticado: false, carregando: false }}>
    <PatrimoniosContext.Provider value={{ patrimonios: itens, categorias: {}, setSelecionado: vi.fn(), ...extra }}>
      {elemento}<Local />
    </PatrimoniosContext.Provider></AuthContext.Provider></MemoryRouter>);
}
test("Home seleciona ficha por teclado; Enter livre mantém URL de pesquisa", async () => {
  const user = userEvent.setup(); abrir(<Inicio />);
  const input = screen.getByRole("combobox", { name: "Buscar patrimônios no acervo" });
  await user.type(input, "ESTACAO"); await user.keyboard("{ArrowDown}{Enter}");
  expect(screen.getByTestId("local").textContent).toBe("/patrimonios/estacao");
  expect(screen.queryByRole("listbox")).toBeNull();
});
test("cabeçalho oferece nomes acessíveis e fecha após escolher uma ficha", async () => {
  const user = userEvent.setup(); abrir(<Navbar />);
  await user.click(screen.getByRole("button", { name: "Buscar", exact: true }));
  const input = screen.getByRole("combobox", { name: "Buscar patrimônios pelo menu" });
  expect(document.activeElement).toBe(input);
  await user.type(input, "historica"); await user.click(screen.getByRole("option"));
  expect(screen.getByTestId("local").textContent).toBe("/patrimonios/casa");
  expect(screen.queryByRole("combobox")).toBeNull();
});
test("catálogo mantém categoria, região, favoritos e parâmetro extra ao selecionar; reinicia página", async () => {
  const user = userEvent.setup();
  abrir(<Patrimonios />, "/patrimonios?categoria=ferroviario&regiao=centro&favoritos=1&pagina=3&origem=teste");
  const input = screen.getByRole("combobox", { name: /Buscar patrimônios por nome/ });
  await user.type(input, "estacao");
  const lista = screen.getByRole("listbox");
  expect(within(lista).getAllByRole("option")).toHaveLength(1);
  await user.click(within(lista).getByRole("option"));
  const url = new URL(screen.getByTestId("local").textContent, "http://teste");
  expect(Object.fromEntries(url.searchParams)).toEqual({ categoria: "ferroviario", regiao: "centro", favoritos: "1", origem: "teste", busca: "Estação Central" });
  expect(document.activeElement).toBe(input); expect(screen.queryByRole("listbox")).toBeNull();
});
test("Mapa respeita categoria, mantém URL extra e seleciona o patrimônio existente", async () => {
  const user = userEvent.setup(), setSelecionado = vi.fn();
  abrir(<Mapa />, "/mapa?categoria=historico&origem=teste", { setSelecionado });
  const input = screen.getByRole("combobox", { name: /Pesquisar patrimônios no mapa/ });
  await user.type(input, "casa"); await user.keyboard("{ArrowDown}{Enter}");
  expect(setSelecionado).toHaveBeenCalledWith(itens[2]);
  const url = new URL(screen.getByTestId("local").textContent, "http://teste");
  expect(Object.fromEntries(url.searchParams)).toEqual({ categoria: "historico", origem: "teste", busca: "Casa histórica" });
  expect(screen.queryByRole("listbox")).toBeNull();
});

vi.mock("../src/services/patrimoniosApi", () => ({
  buscarPatrimonioPorId: vi.fn(() => new Promise(() => {})),
}));
