import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AdminUsuarios from "../src/features/admin/pages/AdminUsuarios";
import { ErroModalProvider } from "../src/context/ErroModalContext";
import * as api from "../src/services/adminApi";

vi.mock("../src/hooks/useAuth", () => ({
  useAuth: () => ({
    usuario: { id: "admin", perfil: "ADMIN" },
    atualizarUsuario: vi.fn(),
  }),
}));
vi.mock("../src/services/adminApi", () => ({
  listarUsuarios: vi.fn(),
  buscarUsuario: vi.fn(),
  extrairMensagemDeErro: () => "Falha",
}));
const pessoa = {
  id: "pessoa",
  nome: "Pessoa de teste",
  email: "pessoa@example.test",
  role: "EDITOR",
  ativo: true,
};
beforeEach(() => {
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
    { width: 80, height: 44 },
  ]);
  api.listarUsuarios.mockResolvedValue({
    itens: [pessoa],
    paginacao: { totalPaginas: 1, total: 1 },
  });
  api.buscarUsuario.mockResolvedValue(pessoa);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
async function montar() {
  render(
    <ErroModalProvider>
      <AdminUsuarios />
    </ErroModalProvider>,
  );
  return {
    user: userEvent.setup(),
    editar: await screen.findByRole("button", {
      name: "Editar Pessoa de teste",
    }),
  };
}
it("foca o nome depois da consulta e retorna ao editar após cancelar", async () => {
  let resolver;
  api.buscarUsuario.mockReturnValue(
    new Promise((resolve) => {
      resolver = resolve;
    }),
  );
  const { user, editar } = await montar();
  editar.focus();
  await user.keyboard("{Enter}");
  expect(editar.disabled).toBe(true);
  expect(
    (await screen.findByText("Carregando dados do usuário…")).textContent,
  ).toContain("Carregando dados");
  await act(async () => resolver(pessoa));
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByLabelText("Nome")),
  );
  await user.tab();
  expect(document.activeElement).toBe(screen.getByLabelText("E-mail"));
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(document.activeElement).toBe(editar);
});
it("novo usuário recebe foco e devolve ao botão original", async () => {
  const { user } = await montar();
  const novo = screen.getByRole("button", { name: /Novo usuário/ });
  await user.click(novo);
  await screen.findByLabelText("Nome");
  expect(document.activeElement).toBe(screen.getByLabelText("Nome"));
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(document.activeElement).toBe(novo);
});
it("falha de abertura mantém o modal de erro e restaura seu acionador ao fechar", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  api.buscarUsuario.mockRejectedValue(new Error("Falha de ensaio"));
  const { user, editar } = await montar();
  await user.click(editar);
  await screen.findByRole("alertdialog");
  // O nó é montado antes do efeito passivo que encaminha o foco ao modal.
  await waitFor(() =>
    expect(document.activeElement).toBe(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Fechar",
      }),
    ),
  );
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Fechar" }));
  expect(document.activeElement).toBe(editar);
  expect(screen.queryByLabelText("Nome")).toBeNull();
});
it("rejeição controlada isola o alerta, restaura foco e limpa o listener", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  let rejeitar;
  api.buscarUsuario.mockReturnValue(
    new Promise((_, reject) => {
      rejeitar = reject;
    }),
  );
  const { user, editar } = await montar();
  const focos = [];
  const focoNativo = HTMLElement.prototype.focus;
  const espiao = vi
    .spyOn(HTMLElement.prototype, "focus")
    .mockImplementation(function (...args) {
      focos.push(this);
      return focoNativo.apply(this, args);
    });
  try {
    await user.click(editar);
    expect(editar.disabled).toBe(true);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    focos.length = 0;
    await act(async () => rejeitar(new Error("Falha controlada")));
    const fechar = within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Fechar",
    });
    expect(editar.disabled).toBe(true);
    expect(editar.closest("[inert]")).not.toBeNull();
    expect(screen.getByRole("dialog").closest("[inert]")).not.toBeNull();
    expect(focos.indexOf(fechar)).toBeGreaterThanOrEqual(0);
    expect(document.activeElement).toBe(fechar);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Fechar" }));
    expect(document.activeElement).toBe(editar);
    await user.click(screen.getByRole("button", { name: /Novo usuário/ }));
    await user.keyboard("{Escape}");
    expect(screen.queryByLabelText("Nome")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: /Novo usuário/ }),
    );
  } finally {
    espiao.mockRestore();
  }
});
it("não tenta restaurar foco em acionador removido pelo filtro", async () => {
  const { user, editar } = await montar();
  await user.click(editar);
  api.listarUsuarios.mockResolvedValue({
    itens: [],
    paginacao: { totalPaginas: 0, total: 0 },
  });
  expect(
    screen.getByRole("button", { name: "Buscar" }).closest("[inert]"),
  ).not.toBeNull();
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(screen.getByRole("button", { name: "Buscar" }));
  await screen.findByText("Nenhum usuário encontrado.");
  expect(editar.isConnected).toBe(false);
  expect(screen.queryByLabelText("Nome")).toBeNull();
  expect(document.activeElement).not.toBe(editar);
});
