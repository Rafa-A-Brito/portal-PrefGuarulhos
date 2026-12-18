import { useState } from "react";
import { createPortal } from "react-dom";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import EditarPatrimonioModal from "../src/features/admin/components/EditarPatrimonioModal";
import ErroModal from "../src/components/ErroModal/ErroModal";

const estado = vi.hoisted(() => ({ props: null }));
vi.mock("../src/features/admin/components/PatrimonioEditor", () => ({
  default: props => {
    estado.props = props;
    return <><input aria-label="Campo do editor" /><summary tabIndex={0}>Seção final</summary>{props.rodapeAcoes && createPortal(<button onClick={() => props.onCancel()}>Cancelar</button>, props.rodapeAcoes)}</>;
  },
}));
beforeEach(() => {
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{ width: 80, height: 44 }]);
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function Pagina() {
  const [aberto, setAberto] = useState(false), [erro, setErro] = useState(null);
  return <><button onClick={() => setAberto(true)}>Editar ficha pública</button>
    <button onClick={() => setErro({ codigo: "TESTE", id: "teste", origem: "ensaio", quando: "2026-12-02T12:00:00Z", mensagem: "Falha simulada" })}>Erro simulado</button>
    {aberto && <EditarPatrimonioModal uuid="patrimonio-existente" nome="Ficha" onClose={() => setAberto(false)} />}
    <ErroModal erro={erro} onFechar={() => setErro(null)} />
  </>;
}
async function abrir() {
  const user = userEvent.setup(); const view = render(<Pagina />);
  const gatilho = screen.getByRole("button", { name: "Editar ficha pública" });
  await user.click(gatilho); await screen.findByLabelText("Campo do editor");
  return { user, view, gatilho };
}
test("contenção inclui rodapé e summary, fundo fica inerte e foco retorna ao gatilho público", async () => {
  const { user, view, gatilho } = await abrir();
  expect(view.container.hasAttribute("inert")).toBe(true);
  expect(document.body.style.overflow).toBe("hidden");
  const fechar = screen.getByRole("button", { name: "Fechar edição" });
  const cancelar = screen.getByRole("button", { name: "Cancelar" });
  cancelar.focus(); await user.tab(); expect(document.activeElement).toBe(fechar);
  await user.tab({ shift: true }); expect(document.activeElement).toBe(cancelar);
  await user.tab({ shift: true }); expect(document.activeElement.textContent).toBe("Seção final");
  act(() => gatilho.focus()); expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
  await user.click(cancelar);
  expect(view.container.hasAttribute("inert")).toBe(false);
  expect(document.body.style.overflow).toBe(""); expect(document.activeElement).toBe(gatilho);
});
test("erro global dentro da raiz tem prioridade, Escape fecha somente o erro e editor permanece", async () => {
  const { user, view } = await abrir();
  const editor = screen.getByRole("dialog");
  fireEvent.click(screen.getByRole("button", { name: "Erro simulado" }));
  const erro = await screen.findByRole("alertdialog");
  await waitFor(() => expect(editor.closest("[inert]")).not.toBeNull());
  expect(erro.closest("[inert]")).toBeNull();
  expect(view.container.hasAttribute("inert")).toBe(false);
  expect(erro.contains(document.activeElement)).toBe(true);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(screen.getByRole("dialog")).toBe(editor);
  await waitFor(() => expect(editor.closest("[inert]")).toBeNull());
  await user.click(within(editor).getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});
test("gravação/upload bloqueia X, Escape, Cancelar e backdrop; descarte recusado mantém editor", async () => {
  const { user } = await abrir();
  const editor = screen.getByRole("dialog");
  act(() => estado.props.onBusyChange(true));
  await user.click(screen.getByRole("button", { name: "Fechar edição" }));
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  fireEvent.mouseDown(editor.parentElement); fireEvent.click(editor.parentElement);
  expect(screen.getByText(/Aguarde a gravação ou o envio/)).toBeTruthy();
  expect(window.confirm).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog")).toBe(editor);
  act(() => { estado.props.onBusyChange(false); estado.props.onDirtyChange(true); estado.props.onRemoteChange(); });
  window.confirm.mockReturnValueOnce(false);
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("já gravadas não são desfeitas"));
  expect(screen.getByRole("dialog")).toBe(editor);
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});
test("UUID criado atualiza título sem remontar o editor compartilhado", async () => {
  const view = render(<EditarPatrimonioModal uuid="novo" onClose={vi.fn()} />);
  const campo = await screen.findByLabelText("Campo do editor");
  expect(screen.getByRole("heading", { name: "Novo patrimônio" })).toBeTruthy();
  await act(async () => { estado.props.onIdChange("uuid-criado"); await estado.props.onSaved({ criado: true, uuid: "uuid-criado" }); });
  expect(screen.getByRole("heading", { name: "Editar patrimônio" })).toBeTruthy();
  expect(screen.getByLabelText("Campo do editor")).toBe(campo);
  expect(estado.props.idInicial).toBe("novo");
  view.unmount();
});
