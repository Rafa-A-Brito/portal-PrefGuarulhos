import { useState } from "react";
import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BuscaPatrimonios from "../src/components/BuscaPatrimonios/BuscaPatrimonios";
import { sugerirPatrimonios, identificarSugestao } from "../src/features/sugerirPatrimonios";

const itens = [
  { id: "museu", nome: "Museu da Estação", categoria: "historico", regiao: { nome: "São João" } },
  { id: "estacao", nome: "Estação", categoria: "ferroviario" },
  { id: "centro", nome: "Estação Central", categoria: "ferroviario" },
  { id: "casa", nome: "Casa de Memória", categoria: "historico", bairro: "Centro", cep: "07011-040" },
  { id: "rascunho", nome: "Estação privada", status: "RASCUNHO" },
];
function Campo({ onSelecionar = vi.fn(), onSubmit = vi.fn(), ...props }) {
  const [value, setValue] = useState("");
  return <form onSubmit={(e) => { e.preventDefault(); onSubmit(value); }}>
    <BuscaPatrimonios itens={itens} aria-label="Pesquisar" value={value} onChange={setValue} onSelecionar={onSelecionar} {...props} />
    <button>Buscar</button>
  </form>;
}
test("normaliza acentos/caixa e ordena exato, início e palavras parciais sem mutar catálogo", () => {
  expect(sugerirPatrimonios(itens, "ESTACAO").map(i => i.id)).toEqual(["estacao", "centro", "museu"]);
  expect(sugerirPatrimonios(itens, "taç").map(i => i.id)).toEqual(["museu", "estacao", "centro"]);
  expect(itens[0].id).toBe("museu");
  expect(sugerirPatrimonios(itens, " ")).toEqual([]);
  expect(sugerirPatrimonios(itens, "e")).toEqual([]);
});
test("identifica categoria e região disponíveis; também preserva bairro e CEP", () => {
  expect(identificarSugestao(itens[0])).toBe("Histórico · São João");
  expect(sugerirPatrimonios(itens, "sao joao")).toEqual([itens[0]]);
  expect(sugerirPatrimonios(itens, "historico")).toEqual([itens[0], itens[3]]);
  expect(sugerirPatrimonios(itens, "07011")).toEqual([itens[3]]);
  expect(identificarSugestao({ categoria: "nova", categoriasInfo: [{ slug: "nova", nome: "Categoria nova" }] })).toBe("Categoria nova");
});
test("limita seis, remove IDs duplicados e exclui status não público", () => {
  const lista = [...itens, itens[1], ...Array.from({ length: 10 }, (_, i) => ({ id: `extra-${i}`, nome: `Estação ${i}` }))];
  const resultado = sugerirPatrimonios(lista, "estacao");
  expect(resultado).toHaveLength(6);
  expect(new Set(resultado.map(i => i.id)).size).toBe(6);
  expect(resultado.some(i => i.id === "rascunho")).toBe(false);
});
test("setas mantêm foco no campo, Enter seleciona e fecha sem submeter formulário", async () => {
  const user = userEvent.setup(), onSelecionar = vi.fn(), onSubmit = vi.fn();
  render(<Campo onSelecionar={onSelecionar} onSubmit={onSubmit} />);
  const campo = screen.getByRole("combobox");
  await user.type(campo, "estacao");
  expect(campo.getAttribute("aria-activedescendant")).toBeNull();
  await user.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}");
  expect(document.activeElement).toBe(campo);
  expect(document.getElementById(campo.getAttribute("aria-activedescendant")).textContent).toContain("EstaçãoFerroviário");
  await user.keyboard("{Enter}");
  expect(onSelecionar).toHaveBeenCalledWith(itens[1]);
  expect(onSubmit).not.toHaveBeenCalled();
  expect(campo.value).toBe("Estação");
  expect(screen.queryByRole("listbox")).toBeNull();
});
test("Escape não limpa termo; Enter sem opção ativa preserva pesquisa livre", async () => {
  const user = userEvent.setup(), onSubmit = vi.fn();
  render(<Campo onSubmit={onSubmit} />);
  const campo = screen.getByRole("combobox");
  await user.type(campo, "estacao"); await user.keyboard("{ArrowDown}{Escape}");
  expect(campo.value).toBe("estacao"); expect(campo.getAttribute("aria-expanded")).toBe("false");
  await user.keyboard("{Enter}"); expect(onSubmit).toHaveBeenCalledWith("estacao");
});
test("seta para cima reabre a lista e traz a última opção para a área visível", async () => {
  const user = userEvent.setup();
  const rolar = vi.fn();
  const original = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = rolar;
  try {
    render(<Campo />);
    const campo = screen.getByRole("combobox");
    await user.type(campo, "estacao"); await user.keyboard("{Escape}{ArrowUp}");
    const ultima = screen.getAllByRole("option").at(-1);
    expect(campo.getAttribute("aria-activedescendant")).toBe(ultima.id);
    expect(rolar.mock.instances.at(-1)).toBe(ultima);
    expect(document.activeElement).toBe(campo);
  } finally {
    if (original) Element.prototype.scrollIntoView = original;
    else delete Element.prototype.scrollIntoView;
  }
});
test("clique seleciona, Tab e saída do componente fecham as opções", async () => {
  const user = userEvent.setup(), onSelecionar = vi.fn();
  render(<Campo onSelecionar={onSelecionar} />);
  const campo = screen.getByRole("combobox");
  await user.type(campo, "memoria"); await user.click(screen.getByRole("option"));
  expect(onSelecionar).toHaveBeenCalledWith(itens[3]); expect(document.activeElement).toBe(campo);
  await user.clear(campo); await user.type(campo, "estacao"); await user.tab();
  expect(screen.queryByRole("listbox")).toBeNull(); expect(document.activeElement.textContent).toBe("Buscar");
  await user.click(campo); expect(screen.getByRole("listbox")).toBeTruthy();
  await user.click(document.body); expect(screen.queryByRole("listbox")).toBeNull();
});
test("vazio, carregamento e erro são distintos e não oferecem dados antigos", async () => {
  const user = userEvent.setup(); const view = render(<Campo carregando />);
  await user.type(screen.getByRole("combobox"), "estacao");
  expect(screen.queryByRole("option")).toBeNull(); expect(screen.getByRole("listbox").getAttribute("aria-busy")).toBe("true");
  view.rerender(<Campo erro="Falha" />);
  expect(document.querySelector(".busca-patrimonios-mensagem").textContent).toContain("indisponíveis");
  expect(screen.queryByRole("option")).toBeNull();
  view.rerender(<Campo itens={[]} />);
  expect(document.querySelector(".busca-patrimonios-mensagem").textContent).toContain("Nenhuma sugestão");
});
test("catálogo que chega depois usa o termo atual e não reabre após Escape", async () => {
  const user = userEvent.setup(); const view = render(<Campo itens={[]} carregando />);
  const campo = screen.getByRole("combobox");
  await user.type(campo, "estacao"); await user.clear(campo); await user.type(campo, "memoria");
  view.rerender(<Campo />);
  expect(screen.getAllByRole("option").map(e => e.textContent)).toEqual(["Casa de MemóriaHistórico"]);
  await user.keyboard("{Escape}"); view.rerender(<Campo itens={[...itens]} />);
  expect(screen.queryByRole("listbox")).toBeNull(); expect(document.activeElement).toBe(campo);
});
test("composição de texto não seleciona por Enter e mudança externa não mantém opção antiga", async () => {
  const onSelecionar = vi.fn(), onChange = vi.fn();
  const view = render(<BuscaPatrimonios itens={itens} aria-label="Pesquisar" value="estacao" onChange={onChange} onSelecionar={onSelecionar} />);
  const campo = screen.getByRole("combobox");
  fireEvent.focus(campo); fireEvent.keyDown(campo, { key: "ArrowDown" });
  fireEvent.keyDown(campo, { key: "Enter", isComposing: true }); expect(onSelecionar).not.toHaveBeenCalled();
  view.rerender(<BuscaPatrimonios itens={itens} aria-label="Pesquisar" value="memoria" onChange={onChange} onSelecionar={onSelecionar} />);
  expect(campo.getAttribute("aria-activedescendant")).toBeNull(); expect(screen.queryByRole("listbox")).toBeNull();
});
