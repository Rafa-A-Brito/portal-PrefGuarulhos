import { Provedores } from "./fixtures/ProvedoresUiAdmin";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import AdminRegioes from "../src/features/admin/pages/AdminRegioes";
import * as api from "../src/services/regioesApi";
import { promessa, regiao } from "./fixtures/ui_admin_editores";

vi.mock("../src/services/regioesApi", () => ({
  listarRegioesAdmin: vi.fn(),
  criarRegiao: vi.fn(),
  atualizarRegiao: vi.fn(),
  erroRegiao: () => "Mensagem segura",
}));
beforeEach(() => {
  vi.resetAllMocks();
  api.listarRegioesAdmin.mockResolvedValue({
    itens: [regiao],
    paginacao: { totalPaginas: 1 },
  });
  api.atualizarRegiao.mockResolvedValue(regiao);
  api.criarRegiao.mockResolvedValue(regiao);
});
afterEach(() => vi.restoreAllMocks());
async function abrir() {
  render(
    <Provedores>
      <AdminRegioes />
    </Provedores>,
  );
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "Editar região Centro" }),
  );
  await screen.findByLabelText("Nome da região");
  return user;
}
test.each([401, 403, 404, 409])(
  "erro %s bloqueia escrita até leitura efetiva do catálogo",
  async (status) => {
    api.atualizarRegiao.mockRejectedValue({ response: { status } });
    const user = await abrir();
    await user.click(screen.getByRole("button", { name: "Salvar região" }));
    await within(screen.getByRole("dialog")).findByRole("alert");
    expect(screen.getByRole("button", { name: "Salvar região" }).disabled).toBe(
      true,
    );
    fireEvent.submit(screen.getByLabelText("Nome da região").form);
    expect(api.atualizarRegiao).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.getByRole("button", { name: "Nova região" }).disabled).toBe(
      true,
    );
    api.listarRegioesAdmin.mockRejectedValue(Error("Falha"));
    await user.click(screen.getByRole("button", { name: "Atualizar regiões" }));
    await waitFor(() =>
      expect(screen.queryByText("Carregando regiões…")).toBeNull(),
    );
    expect(screen.getByRole("button", { name: "Nova região" }).disabled).toBe(
      true,
    );
    const pendente = promessa();
    api.listarRegioesAdmin.mockReturnValue(pendente.promise);
    await user.click(screen.getByRole("button", { name: "Atualizar regiões" }));
    expect(screen.getByRole("button", { name: "Nova região" }).disabled).toBe(
      true,
    );
    await act(async () =>
      pendente.resolve({ itens: [regiao], paginacao: { totalPaginas: 1 } }),
    );
    expect(screen.getByRole("button", { name: "Nova região" }).disabled).toBe(
      false,
    );
  },
);
test("PATCH conserva slug/vínculos e serializa descrição nula e inativação", async () => {
  const user = await abrir();
  expect(screen.queryByLabelText("Slug")).toBeNull();
  await user.click(screen.getByLabelText("Região ativa"));
  await user.click(screen.getByRole("button", { name: "Salvar região" }));
  expect(api.atualizarRegiao).toHaveBeenCalledWith(regiao.id, {
    nome: "Centro",
    descricao: null,
    ativo: false,
  });
});
test("criação confirmada seguida de falha de catálogo não oferece reenvio", async () => {
  render(
    <Provedores>
      <AdminRegioes />
    </Provedores>,
  );
  const user = userEvent.setup();
  await screen.findByText("Centro");
  await user.click(screen.getByRole("button", { name: "Nova região" }));
  await user.type(await screen.findByLabelText("Nome da região"), "Nova");
  await user.type(screen.getByLabelText("Slug"), "nova");
  api.listarRegioesAdmin.mockRejectedValue(Error("Falha"));
  await user.click(screen.getByRole("button", { name: "Salvar região" }));
  await screen.findByText(/A região foi salva, mas/);
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Atualizar regiões" }));
  expect(api.criarRegiao).toHaveBeenCalledTimes(1);
  expect(api.listarRegioesAdmin).toHaveBeenCalledTimes(3);
});
