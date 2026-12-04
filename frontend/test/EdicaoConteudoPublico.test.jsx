import { Provedores } from "./fixtures/ProvedoresUiAdmin";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ConhecaMais from "../src/pages/ConhecaMais/ConhecaMais";
import ConhecaMaisDetalhes from "../src/pages/ConhecaMaisDetalhes/ConhecaMaisDetalhes";
import {
  listarNovidades,
  listarExposicoes,
  novidadesAdminApi,
  exposicoesAdminApi,
} from "../src/services/conteudoApi";
import {
  administrador,
  conteudo,
  promessa,
} from "./fixtures/ui_admin_editores";

vi.mock("../src/hooks/usePatrimoniosContext", () => ({
  usePatrimoniosContext: () => ({ estatisticas: {}, carregando: false }),
}));
vi.mock("../src/services/conteudoApi", () => ({
  listarNovidades: vi.fn(),
  listarExposicoes: vi.fn(),
  novidadesAdminApi: { detalhe: vi.fn(), atualizar: vi.fn() },
  exposicoesAdminApi: { detalhe: vi.fn(), atualizar: vi.fn() },
}));
const outro = {
  ...conteudo,
  id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  titulo: "Outro conteúdo",
  data: "2026-12-03",
};
beforeEach(() => {
  vi.resetAllMocks();
  listarNovidades.mockResolvedValue([conteudo, outro]);
  listarExposicoes.mockResolvedValue([]);
  novidadesAdminApi.detalhe.mockResolvedValue(conteudo);
  novidadesAdminApi.atualizar.mockResolvedValue(conteudo);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
    { width: 80, height: 44 },
  ]);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function Navegacao() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="hash">{hash}</output>
      <button onClick={() => navigate(`#${outro.id}`)}>Outra âncora</button>
    </>
  );
}
function tela({
  usuario = administrador,
  carregando = false,
  detalhes = false,
} = {}) {
  return (
    <Provedores usuario={usuario} carregando={carregando}>
      <MemoryRouter initialEntries={[`/conheca-mais/detalhes#${conteudo.id}`]}>
        {detalhes ? <ConhecaMaisDetalhes /> : <ConhecaMais />}
        <Navegacao />
      </MemoryRouter>
    </Provedores>
  );
}
test.each([
  [null, false],
  [{ perfil: "EDITOR" }, false],
  [administrador, true],
])(
  "não oferece edição nem GET administrativo sem ADMIN restaurado (%s, %s)",
  async (usuario, carregando) => {
    render(tela({ usuario, carregando }));
    await screen.findByRole("heading", { name: conteudo.titulo });
    expect(screen.queryByRole("button", { name: /^Editar/ })).toBeNull();
    expect(novidadesAdminApi.detalhe).not.toHaveBeenCalled();
  },
);
test.each([{ demonstracao: true }, { id: "slug-valido" }])(
  "fallback ou identificador sem UUID não oferece edição (%s)",
  async (alteracoes) => {
    listarNovidades.mockResolvedValue([{ ...conteudo, ...alteracoes }]);
    render(tela());
    await screen.findByRole("heading", { name: conteudo.titulo });
    expect(screen.queryByRole("button", { name: /^Editar/ })).toBeNull();
    expect(novidadesAdminApi.detalhe).not.toHaveBeenCalled();
  },
);
test("ADMIN consulta UUID apenas ao abrir, mantém botão separado de links e usa editor real", async () => {
  render(tela());
  const user = userEvent.setup();
  const editar = await screen.findByRole("button", {
    name: `Editar notícia: ${conteudo.titulo}`,
  });
  expect(editar.closest("a")).toBeNull();
  expect(novidadesAdminApi.detalhe).not.toHaveBeenCalled();
  await user.click(editar);
  await screen.findByLabelText("Título");
  expect(novidadesAdminApi.detalhe).toHaveBeenCalledWith(conteudo.id);
  expect(
    screen.getByRole("dialog").classList.contains("editor-modal--lg"),
  ).toBe(true);
});
test("exposição usa o mesmo editor com 760 px e API correspondente", async () => {
  listarExposicoes.mockResolvedValue([conteudo]);
  exposicoesAdminApi.detalhe.mockResolvedValue(conteudo);
  render(tela());
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", {
      name: `Editar exposição: ${conteudo.titulo}`,
    }),
  );
  await screen.findByLabelText("Biografia");
  expect(exposicoesAdminApi.detalhe).toHaveBeenCalledWith(conteudo.id);
  expect(
    screen.getByRole("dialog").classList.contains("editor-modal--md"),
  ).toBe(true);
});
test("troca notícia por evento reconcilia cards e agenda pela API pública", async () => {
  render(tela());
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", {
      name: `Editar notícia: ${conteudo.titulo}`,
    }),
  );
  await screen.findByLabelText("Título");
  await user.selectOptions(screen.getByLabelText("Tipo"), "EVENTO");
  listarNovidades.mockResolvedValue([
    { ...conteudo, tipo: "EVENTO", data: "2099-01-01" },
    outro,
  ]);
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(
    screen.queryByRole("button", {
      name: `Editar notícia: ${conteudo.titulo}`,
    }),
  ).toBeNull();
  expect(
    within(
      screen.getByRole("complementary", { name: "Agenda de eventos" }),
    ).getByRole("button", { name: `Editar evento: ${conteudo.titulo}` }),
  ).toBeTruthy();
  expect(listarNovidades).toHaveBeenCalledTimes(2);
  expect(novidadesAdminApi.atualizar).toHaveBeenCalledTimes(1);
});
test("recarga falha preserva sucesso e repetir visualização faz somente GET", async () => {
  render(tela());
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", {
      name: `Editar notícia: ${conteudo.titulo}`,
    }),
  );
  await screen.findByLabelText("Título");
  listarNovidades.mockRejectedValue(Error("Falha"));
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  await screen.findByRole("button", { name: "Atualizar visualização" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("heading", { name: conteudo.titulo })).toBeTruthy();
  listarNovidades.mockResolvedValue([conteudo]);
  await user.click(
    screen.getByRole("button", { name: "Atualizar visualização" }),
  );
  await screen.findByText("Alterações salvas.");
  expect(novidadesAdminApi.atualizar).toHaveBeenCalledTimes(1);
});
test("hash e ordenação sobrevivem ao save; navegação imediata continua rolando", async () => {
  render(tela({ detalhes: true }));
  const user = userEvent.setup();
  await screen.findByRole("heading", { name: conteudo.titulo });
  await waitFor(() =>
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled(),
  );
  await user.click(screen.getByRole("button", { name: /Mais antigos/i }));
  await user.click(
    screen.getByRole("button", { name: `Editar notícia: ${conteudo.titulo}` }),
  );
  await screen.findByLabelText("Título");
  Element.prototype.scrollIntoView.mockClear();
  listarNovidades.mockResolvedValue([
    { ...conteudo, data: "2025-01-01" },
    outro,
  ]);
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  expect(screen.getByTestId("hash").textContent).toBe(`#${conteudo.id}`);
  expect(
    screen
      .getByRole("button", { name: /Mais antigos/i })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  await user.click(screen.getByRole("button", { name: "Outra âncora" }));
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
});
test("conteúdo conhecido como arquivado sai mesmo com falha pública, com hash reconciliado", async () => {
  render(tela({ detalhes: true }));
  const user = userEvent.setup();
  await screen.findByRole("button", {
    name: `Editar notícia: ${conteudo.titulo}`,
  });
  novidadesAdminApi.detalhe.mockResolvedValue({
    ...conteudo,
    status: "ARQUIVADO",
  });
  await user.click(
    screen.getByRole("button", { name: `Editar notícia: ${conteudo.titulo}` }),
  );
  await screen.findByLabelText("Título");
  await waitFor(() =>
    expect(
      document.querySelector(`[data-edicao-id="${conteudo.id}"]`),
    ).toBeNull(),
  );
  await waitFor(() =>
    expect(screen.getByTestId("hash").textContent).toBe("#conteudo-novidades"),
  );
  novidadesAdminApi.atualizar.mockResolvedValue({
    ...conteudo,
    status: "ARQUIVADO",
  });
  listarNovidades.mockRejectedValue(Error("Falha"));
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  await screen.findByRole("button", { name: "Atualizar visualização" });
  expect(screen.queryByRole("heading", { name: conteudo.titulo })).toBeNull();
  expect(document.activeElement.dataset.edicaoFoco).toBe("novidades");
});
test("perda de autorização descarta detalhe tardio e não reabre ao restaurar ADMIN", async () => {
  const pendente = promessa();
  novidadesAdminApi.detalhe.mockReturnValue(pendente.promise);
  const view = render(tela());
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", {
      name: `Editar notícia: ${conteudo.titulo}`,
    }),
  );
  await screen.findByRole("dialog");
  view.rerender(tela({ usuario: null }));
  await act(async () => pendente.resolve(conteudo));
  expect(screen.queryByRole("dialog")).toBeNull();
  view.rerender(tela());
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(novidadesAdminApi.atualizar).not.toHaveBeenCalled();
});
