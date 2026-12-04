import { useState } from "react";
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
import EditorModal, {
  RodapeEditor,
} from "../src/features/admin/components/EditorModal";
import { useErroModal } from "../src/hooks/useErroModal";
import { Provedores } from "./fixtures/ProvedoresUiAdmin";

beforeEach(() => {
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
    { width: 80, height: 44 },
  ]);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());
function Host({
  ocupado = false,
  sujo = false,
  enviar = () => {},
  fechar = () => {},
}) {
  const [aberto, setAberto] = useState(false);
  const { mostrarErro } = useErroModal();
  return (
    <>
      <button onClick={() => setAberto(true)}>Abrir</button>
      {aberto && (
        <EditorModal
          titulo="Editor de ensaio"
          ocupado={ocupado}
          sujo={sujo}
          onFechar={() => {
            fechar();
            setAberto(false);
          }}
        >
          {({ rodape, formId, solicitarFechar }) => (
            <>
              <form
                id={formId}
                onSubmit={(e) => {
                  e.preventDefault();
                  enviar();
                }}
              >
                <label>
                  Nome
                  <input required />
                </label>
                <button
                  type="button"
                  onClick={() => mostrarErro(new Error("Ensaio"))}
                >
                  Gerar erro
                </button>
              </form>
              <RodapeEditor
                alvo={rodape}
                formId={formId}
                ocupado={ocupado}
                onCancelar={solicitarFechar}
              />
            </>
          )}
        </EditorModal>
      )}
    </>
  );
}
async function montar(props = {}) {
  const view = render(
    <Provedores>
      <Host {...props} />
    </Provedores>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Abrir" }));
  return { user, ...view };
}
test.each(["Escape", "Fechar edição", "Cancelar", "fundo"])(
  "%s confirma descarte e restaura o acionador",
  async (acao) => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { user } = await montar({ sujo: true });
    const fechar = async () => {
      if (acao === "Escape") await user.keyboard("{Escape}");
      else if (acao === "fundo")
        await user.click(screen.getByRole("dialog").parentElement);
      else await user.click(screen.getByRole("button", { name: acao }));
    };
    await fechar();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("dialog")).toBeTruthy();
    confirm.mockReturnValue(true);
    await fechar();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Abrir" }),
    );
  },
);
test("gravação bloqueia todas as saídas e não pede descarte", async () => {
  const confirm = vi.spyOn(window, "confirm");
  const fechar = vi.fn();
  const { user } = await montar({ ocupado: true, sujo: true, fechar });
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Fechar edição" }));
  await user.click(screen.getByRole("dialog").parentElement);
  expect(screen.getByRole("button", { name: "Cancelar" }).disabled).toBe(true);
  expect(screen.getByRole("status").textContent).toContain("Aguarde");
  expect(fechar).not.toHaveBeenCalled();
  expect(confirm).not.toHaveBeenCalled();
});
test("arrastar do formulário até o backdrop não fecha", async () => {
  await montar();
  const dialogo = screen.getByRole("dialog");
  fireEvent.mouseDown(screen.getByLabelText("Nome"));
  fireEvent.click(dialogo.parentElement);
  expect(screen.getByRole("dialog")).toBe(dialogo);
});
test("portal mantém submit nativo, validação e Enter", async () => {
  const enviar = vi.fn();
  const { user } = await montar({ enviar });
  const salvar = screen.getByRole("button", { name: "Salvar" });
  expect(salvar.form).toBe(screen.getByLabelText("Nome").form);
  expect(salvar.closest("form")).toBeNull();
  await user.click(salvar);
  expect(enviar).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText("Nome"), "Nome{Enter}");
  expect(enviar).toHaveBeenCalledTimes(1);
});
test("Tab e Shift+Tab ficam no diálogo; atributos e scroll lock são restaurados", async () => {
  document.body.style.overflow = "auto";
  document.body.style.paddingRight = "3px";
  const extra = document.createElement("div");
  extra.setAttribute("inert", "original");
  document.body.append(extra);
  const { user, unmount } = await montar();
  expect(
    screen.getByRole("button", { name: "Abrir" }).closest("[inert]"),
  ).not.toBeNull();
  const ultimo = screen.getByRole("button", { name: "Cancelar" });
  ultimo.focus();
  await user.tab();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Fechar edição" }),
  );
  await user.tab({ shift: true });
  expect(document.activeElement).toBe(ultimo);
  unmount();
  expect(document.body.style.overflow).toBe("auto");
  expect(document.body.style.paddingRight).toBe("3px");
  expect(extra.getAttribute("inert")).toBe("original");
  extra.remove();
  document.body.style.overflow = "";
  document.body.style.paddingRight = "";
});
test("alerta global torna o editor inerte e devolve foco depois de Escape", async () => {
  const { user } = await montar();
  const gerar = screen.getByRole("button", { name: "Gerar erro" });
  await user.click(gerar);
  const alerta = await screen.findByRole("alertdialog");
  await waitFor(() =>
    expect(screen.getByRole("dialog").closest("[inert]")).not.toBeNull(),
  );
  expect(alerta.closest("[inert]")).toBeNull();
  expect(document.activeElement).toBe(
    within(alerta).getByRole("button", { name: "Fechar" }),
  );
  await user.keyboard("{Escape}");
  await waitFor(() => expect(document.activeElement).toBe(gerar));
  expect(screen.getByRole("dialog").closest("[inert]")).toBeNull();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
});
test("ramos adicionados enquanto aberto ficam inertes e são limpos", async () => {
  const { unmount } = await montar();
  const extra = document.createElement("aside");
  await act(async () => document.body.append(extra));
  expect(extra.hasAttribute("inert")).toBe(true);
  unmount();
  expect(extra.hasAttribute("inert")).toBe(false);
  extra.remove();
});
