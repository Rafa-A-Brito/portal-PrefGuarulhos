import { Provedores } from "./fixtures/ProvedoresUiAdmin";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import EditarUsuarioModal from "../src/features/admin/components/EditarUsuarioModal";
import AdminUsuarios from "../src/features/admin/pages/AdminUsuarios";
import * as api from "../src/services/adminApi";
import { administrador, conta, promessa } from "./fixtures/ui_admin_editores";

vi.mock("../src/services/adminApi", () => ({
  buscarUsuario: vi.fn(),
  criarUsuario: vi.fn(),
  atualizarUsuario: vi.fn(),
  listarUsuarios: vi.fn(),
  alterarStatusUsuario: vi.fn(),
  extrairMensagemDeErro: () => "Falha segura",
}));
beforeEach(() => {
  vi.resetAllMocks();
  api.buscarUsuario.mockResolvedValue(conta);
  api.atualizarUsuario.mockResolvedValue(conta);
  api.criarUsuario.mockResolvedValue(conta);
  api.listarUsuarios.mockResolvedValue({
    itens: [conta],
    paginacao: { total: 1, totalPaginas: 1 },
  });
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
    { width: 80, height: 44 },
  ]);
});
afterEach(() => vi.restoreAllMocks());
async function criar() {
  const onClose = vi.fn();
  render(
    <Provedores>
      <EditarUsuarioModal onClose={onClose} />
    </Provedores>,
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Nome"), "Pessoa");
  await user.type(screen.getByLabelText("E-mail"), "pessoa@example.test");
  return { user, onClose };
}
test.each([
  ["😀".repeat(11), "12 caracteres"],
  ["😀".repeat(19), "72 bytes"],
])("senha Unicode inválida não grava (%s)", async (senha, erro) => {
  const { user } = await criar();
  fireEvent.change(screen.getByLabelText("Senha"), {
    target: { value: senha },
  });
  await user.click(screen.getByRole("button", { name: "Criar usuário" }));
  expect(api.criarUsuario).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain(erro);
});
test("senha com 72 bytes é aceita e payload não contém status", async () => {
  const { user } = await criar();
  const senha = "😀".repeat(18);
  fireEvent.change(screen.getByLabelText("Senha"), {
    target: { value: senha },
  });
  await user.click(screen.getByRole("button", { name: "Criar usuário" }));
  expect(api.criarUsuario).toHaveBeenCalledWith({
    nome: "Pessoa",
    email: "pessoa@example.test",
    role: "EDITOR",
    password: senha,
  });
});
test("própria conta mantém perfil, não envia senha/status e atualiza AuthContext", async () => {
  const propria = { ...conta, id: administrador.id, role: "ADMIN" };
  api.buscarUsuario.mockResolvedValue(propria);
  api.atualizarUsuario.mockResolvedValue({ ...propria, nome: "Nome revisado" });
  const atualizarUsuario = vi.fn();
  render(
    <Provedores atualizarUsuario={atualizarUsuario}>
      <EditarUsuarioModal usuarioId={propria.id} />
    </Provedores>,
  );
  const user = userEvent.setup();
  await screen.findByLabelText("Nome");
  expect(screen.getByLabelText("Perfil").disabled).toBe(true);
  expect(screen.queryByLabelText("Senha")).toBeNull();
  await user.clear(screen.getByLabelText("Nome"));
  await user.type(screen.getByLabelText("Nome"), "Nome revisado");
  await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
  expect(api.atualizarUsuario).toHaveBeenCalledWith(propria.id, {
    nome: "Nome revisado",
    email: propria.email,
    role: "ADMIN",
  });
  expect(atualizarUsuario).toHaveBeenCalledWith({
    ...propria,
    nome: "Nome revisado",
  });
});
test("criação confirmada com recarga falha oferece só nova leitura", async () => {
  render(
    <Provedores>
      <AdminUsuarios />
    </Provedores>,
  );
  const user = userEvent.setup();
  await screen.findByText(conta.email);
  await user.click(screen.getByRole("button", { name: /Novo usuário/ }));
  await user.type(await screen.findByLabelText("Nome"), "Nova pessoa");
  await user.type(screen.getByLabelText("E-mail"), "nova@example.test");
  await user.type(screen.getByLabelText("Senha"), "abcdefghijkl");
  api.listarUsuarios.mockRejectedValue(Error("Falha de leitura"));
  await user.click(screen.getByRole("button", { name: "Criar usuário" }));
  await screen.findByRole("button", { name: "Atualizar lista" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("Usuário criado.")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Atualizar lista" }));
  expect(api.criarUsuario).toHaveBeenCalledTimes(1);
  expect(api.listarUsuarios).toHaveBeenCalledTimes(3);
});
test("envio duplicado é bloqueado e leitura tardia após desmontagem é descartada", async () => {
  const pendente = promessa();
  api.criarUsuario.mockReturnValue(pendente.promise);
  const { onClose } = await criar();
  fireEvent.change(screen.getByLabelText("Senha"), {
    target: { value: "abcdefghijkl" },
  });
  const form = screen.getByLabelText("Nome").form;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(api.criarUsuario).toHaveBeenCalledTimes(1);
  await act(async () => pendente.resolve(conta));
  await waitFor(() => expect(onClose).toHaveBeenCalledWith({ salvo: true }));
});
test.each([null, { perfil: "EDITOR" }])(
  "perfil sem autorização não consulta nem abre editor (%s)",
  (usuario) => {
    render(
      <Provedores usuario={usuario}>
        <EditarUsuarioModal usuarioId={conta.id} />
      </Provedores>,
    );
    expect(api.buscarUsuario).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  },
);
