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
import EditarConteudoModal from "../src/features/admin/components/EditarConteudoModal";
import AdminConteudo from "../src/features/admin/components/AdminConteudo";
import { conteudo, promessa } from "./fixtures/ui_admin_editores";

let api;
beforeEach(() => {
  api = {
    detalhe: vi.fn().mockResolvedValue(conteudo),
    listar: vi.fn().mockResolvedValue([conteudo]),
    criar: vi.fn().mockResolvedValue(conteudo),
    atualizar: vi.fn().mockResolvedValue(conteudo),
  };
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
    { width: 80, height: 44 },
  ]);
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn(() => "blob:previa");
      static revokeObjectURL = vi.fn();
    },
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function abrir(props = {}, auth = {}) {
  const onClose = vi.fn(),
    onSalvo = vi.fn();
  const view = render(
    <Provedores {...auth}>
      <EditarConteudoModal
        tipo="novidades"
        id={conteudo.id}
        api={api}
        onClose={onClose}
        onSalvo={onSalvo}
        {...props}
      />
    </Provedores>,
  );
  if (props.id !== null) await screen.findByLabelText("Título");
  return { ...view, user: userEvent.setup(), onClose, onSalvo };
}
test("notícia/evento compartilham campos e payload, sem status; resumo é condicional", async () => {
  const { user } = await abrir();
  expect(screen.getByLabelText("Resumo").required).toBe(true);
  await user.selectOptions(screen.getByLabelText("Tipo"), "EVENTO");
  expect(screen.getByLabelText("Resumo").required).toBe(false);
  await user.clear(screen.getByLabelText("Resumo"));
  await user.type(screen.getByLabelText("Dia no bloco"), "04");
  await user.type(screen.getByLabelText("Mês no bloco"), "DEZ");
  await user.type(screen.getByLabelText("Texto do botão"), "Visite");
  await user.type(
    screen.getByLabelText("Link do botão"),
    "https://example.test",
  );
  await user.click(screen.getByRole("button", { name: "Adicionar fonte" }));
  await user.type(screen.getByLabelText("Veículo"), "Fonte");
  await user.type(screen.getByLabelText("URL"), "https://example.test/fonte");
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  expect(api.atualizar).toHaveBeenCalledWith(
    conteudo.id,
    {
      titulo: conteudo.titulo,
      tag: "Cultura",
      data: "2026-12-04",
      resumo: "",
      texto: "Texto completo",
      quando: "",
      local: "Centro",
      tipo: "EVENTO",
      bloco: { dia: "04", mes: "DEZ", legenda: "" },
      cta: { rotulo: "Visite", url: "https://example.test" },
      fontes: [
        { veiculo: "Fonte", assunto: "", url: "https://example.test/fonte" },
      ],
    },
    null,
  );
});
test("exposição exige imagem na criação e valida arquivos; preview é liberado", async () => {
  const { user, unmount } = await abrir({ tipo: "exposicoes", id: null });
  for (const [label, value] of [
    ["Título", "Exposição"],
    ["Artista", "Artista"],
    ["Local", "Centro"],
    ["Período", "Dezembro"],
    ["Biografia", "Bio"],
  ])
    await user.type(screen.getByLabelText(label), value);
  fireEvent.submit(screen.getByLabelText("Título").form);
  expect(api.criar).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain("imagem");
  const input = screen.getByLabelText("Imagem (obrigatória)");
  await userEvent
    .setup({ applyAccept: false })
    .upload(input, new File(["x"], "ruim.txt", { type: "text/plain" }));
  expect(URL.createObjectURL).not.toHaveBeenCalled();
  const arquivo = new File(["imagem"], "imagem.png", { type: "image/png" });
  await user.upload(input, arquivo);
  expect(input.required).toBe(true);
  expect(input.files[0]).toBe(arquivo);
  // jsdom não propaga o FileList de user-event à validação nativa de required.
  // O submit exercita a validação de arquivo do editor e seu payload.
  fireEvent.submit(screen.getByLabelText("Título").form);
  await waitFor(() =>
    expect(api.criar).toHaveBeenCalledWith(
      expect.objectContaining({ titulo: "Exposição" }),
      arquivo,
    ),
  );
  unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:previa");
});
test("exposição sem substituição preserva imagem; nova seleção envia o arquivo", async () => {
  const { user } = await abrir({ tipo: "exposicoes" });
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  const dados = api.atualizar.mock.calls[0][1];
  expect(dados).not.toHaveProperty("imagemUrl");
  expect(api.atualizar.mock.calls[0][2]).toBeNull();
});
test("remover imagem envia null e selecionar substituição cancela a remoção", async () => {
  api.detalhe.mockResolvedValue({
    ...conteudo,
    imagemUrl: "https://example.test/imagem.jpg",
  });
  const { user } = await abrir();
  await user.click(screen.getByLabelText("Remover imagem atual"));
  const arquivo = new File(["imagem"], "imagem.png", { type: "image/png" });
  await user.upload(screen.getByLabelText("Imagem (opcional)"), arquivo);
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  expect(api.atualizar.mock.calls[0][1]).not.toHaveProperty("imagemUrl");
  expect(api.atualizar.mock.calls[0][2]).toBe(arquivo);
});
test("remoção sem substituição e limite de cinquenta fontes", async () => {
  api.detalhe.mockResolvedValue({
    ...conteudo,
    imagemUrl: "https://example.test/imagem.jpg",
    fontes: Array.from({ length: 50 }, () => ({
      veiculo: "Fonte",
      url: "https://example.test",
    })),
  });
  const { user } = await abrir();
  expect(screen.getByRole("button", { name: "Adicionar fonte" }).disabled).toBe(
    true,
  );
  await user.click(screen.getByLabelText("Remover imagem atual"));
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  expect(api.atualizar.mock.calls[0][1].imagemUrl).toBeNull();
  expect(api.atualizar.mock.calls[0][1].fontes).toHaveLength(50);
});
test("trava síncrona e busy impedem envio/fechamento duplicados", async () => {
  const pendente = promessa();
  api.atualizar.mockReturnValue(pendente.promise);
  const { user, onClose } = await abrir();
  const form = screen.getByLabelText("Título").form;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(api.atualizar).toHaveBeenCalledTimes(1);
  await user.keyboard("{Escape}");
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => pendente.resolve(conteudo));
  expect(onClose).toHaveBeenCalledWith({ salvo: true, id: conteudo.id });
});
test("gravação confirmada e recarga falha fecham editor; botão repete somente GET", async () => {
  render(
    <Provedores>
      <AdminConteudo tipo="novidades" api={api} />
    </Provedores>,
  );
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: `Editar ${conteudo.titulo}` }),
  );
  await screen.findByLabelText("Título");
  api.listar.mockRejectedValue(Error("Falha de leitura"));
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByText("Conteúdo salvo.")).toBeTruthy();
  api.listar.mockResolvedValue([conteudo]);
  await user.click(screen.getByRole("button", { name: "Atualizar lista" }));
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Atualizar lista" }),
    ).toBeNull(),
  );
  expect(api.atualizar).toHaveBeenCalledTimes(1);
});
test("fechar durante detalhe descarta resposta tardia", async () => {
  const pendente = promessa();
  api.detalhe.mockReturnValue(pendente.promise);
  const view = render(
    <Provedores>
      <EditarConteudoModal tipo="novidades" id={conteudo.id} api={api} />
    </Provedores>,
  );
  view.unmount();
  await act(async () => pendente.resolve(conteudo));
  expect(screen.queryByLabelText("Título")).toBeNull();
  expect(api.atualizar).not.toHaveBeenCalled();
});
test("EDITOR não pode editar publicado; perda de autorização desmonta editor", async () => {
  const view = render(
    <Provedores usuario={{ perfil: "EDITOR" }}>
      <EditarConteudoModal tipo="novidades" id={conteudo.id} api={api} />
    </Provedores>,
  );
  await screen.findByText(/Editores só podem editar/);
  expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
  view.rerender(
    <Provedores usuario={null}>
      <EditarConteudoModal tipo="novidades" id={conteudo.id} api={api} />
    </Provedores>,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(api.atualizar).not.toHaveBeenCalled();
});
