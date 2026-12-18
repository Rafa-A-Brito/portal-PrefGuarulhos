import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { FormularioFeedback } from "../src/pages/Feedback/Feedback";
import styles from "../src/pages/Feedback/Feedback.module.css";

beforeEach(() => { vi.useFakeTimers(); vi.stubEnv("VITE_FEEDBACK_ATIVO", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const resposta = (demo = false) => new Response(JSON.stringify({ success: true, data: { recebido: true, recebidoEm: "2026-11-28T12:00:00.000Z", ...(demo && { demonstracao: true }) } }), { status: 201 });
const notificacao = () => screen.queryByRole("group", { name: /Notificação de/ });
const tempo = ms => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const foco = elemento => act(() => elemento.focus());
function abrir(strict = true) {
  const conteudo = <><FormularioFeedback /><button>Outro destino</button></>;
  return render(strict ? <StrictMode>{conteudo}</StrictMode> : conteudo);
}
function preencher() {
  fireEvent.click(screen.getByRole("radio", { name: "Elogio" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Contribuição sintética" } });
}
async function confirmar(demo = false, strict = true) {
  const fetchMock = vi.fn().mockResolvedValue(resposta(demo)); vi.stubGlobal("fetch", fetchMock);
  const r = abrir(strict); preencher(); fireEvent.click(screen.getByRole("button", { name: "Enviar feedback" }));
  await act(async () => {}); expect(notificacao()).not.toBeNull();
  return { ...r, fetchMock };
}

test("envio real pendente mantém botão e spinner desabilitados, aria-busy e trava contra duplicação", async () => {
  let resolver; const fetchMock = vi.fn(() => new Promise(r => { resolver = r; })); vi.stubGlobal("fetch", fetchMock);
  abrir(); preencher(); const botao = screen.getByRole("button", { name: "Enviar feedback" }); fireEvent.click(botao);
  expect(screen.getByRole("button", { name: "Enviando..." })).toBe(botao); expect(botao.disabled).toBe(true);
  expect(botao.querySelector(`.${styles.spinner}`)?.getAttribute("aria-hidden")).toBe("true");
  expect(screen.getByRole("form").getAttribute("aria-busy")).toBe("true"); expect(notificacao()).toBeNull();
  fireEvent.submit(screen.getByRole("form")); fireEvent.click(botao); expect(fetchMock).toHaveBeenCalledTimes(1);
  await act(async () => resolver(resposta()));
  expect(screen.getByRole("form").getAttribute("aria-busy")).toBe("false"); expect(document.querySelector(`.${styles.spinner}`)).toBeNull();
});

test("reenvio explícito conserva botão, spinner, corpo e chave sem duplicação", async () => {
  let resolver; const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError("rede")).mockImplementationOnce(() => new Promise(r => { resolver = r; }));
  vi.stubGlobal("fetch", fetchMock); abrir(); preencher(); fireEvent.click(screen.getByRole("button", { name: "Enviar feedback" })); await act(async () => {});
  const botao = screen.getByRole("button", { name: "Reenviar o mesmo feedback" }); fireEvent.click(botao);
  expect(screen.getByRole("button", { name: "Enviando..." })).toBe(botao); expect(botao.disabled).toBe(true);
  expect(botao.querySelector(`.${styles.spinner}`)).not.toBeNull(); fireEvent.click(botao); fireEvent.submit(screen.getByRole("form"));
  expect(fetchMock).toHaveBeenCalledTimes(2); const [a,b] = fetchMock.mock.calls.map(c => c[1]); expect(a.body).toBe(b.body); expect(a.headers).toEqual(b.headers);
  await act(async () => resolver(resposta())); expect(notificacao()).not.toBeNull();
});

test.each([false, true])("confirmação %s mantém um único anúncio e distingue demonstração", async demo => {
  await confirmar(demo);
  expect(screen.getAllByRole("status")).toHaveLength(1); expect(notificacao().getAttribute("aria-live")).toBeNull();
  expect(notificacao().querySelector('[role="status"], [role="alert"]')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("status"));
  expect(notificacao().textContent).toContain(demo ? "não houve gravação persistente" : "Feedback enviado com sucesso!");
  expect(screen.getByRole("status").textContent).toContain(demo ? "apenas em memória" : "Feedback recebido.");
});

test.each(["rede", "400", "503", "confirmacao-invalida"])("não apresenta toast em %s", async caso => {
  const fetchMock = caso === "rede" ? vi.fn().mockRejectedValue(new TypeError("rede")) : vi.fn().mockResolvedValue(new Response(JSON.stringify(caso === "confirmacao-invalida" ? { success: true } : { error: { code: "BAD_REQUEST" } }), { status: caso === "confirmacao-invalida" ? 201 : Number(caso) }));
  vi.stubGlobal("fetch", fetchMock); abrir(); preencher(); fireEvent.click(screen.getByRole("button", { name: "Enviar feedback" })); await act(async () => {});
  expect(notificacao()).toBeNull(); expect(screen.getByRole("status").textContent).not.toContain("Feedback recebido."); expect(screen.getByRole("textbox").value).toBe("Contribuição sintética");
});

test.each([false, true])("fecha automaticamente em seis segundos com StrictMode=%s, mantendo confirmação", async strict => {
  await confirmar(false, strict); await tempo(5999); expect(notificacao()).not.toBeNull(); expect(notificacao().dataset.saindo).toBeUndefined();
  await tempo(1); expect(notificacao().dataset.saindo).toBe("true"); await tempo(219); expect(notificacao()).not.toBeNull();
  await tempo(1); expect(notificacao()).toBeNull(); expect(screen.getByRole("status").textContent).toContain("Feedback recebido.");
});

test("hover pausa tempo restante e retoma sem reiniciar os seis segundos", async () => {
  await confirmar(); await tempo(2000); fireEvent.mouseEnter(notificacao()); await tempo(10000); expect(notificacao().dataset.saindo).toBeUndefined();
  fireEvent.mouseLeave(notificacao()); await tempo(3999); expect(notificacao().dataset.saindo).toBeUndefined(); await tempo(221); expect(notificacao()).toBeNull();
});

test("foco e hover são pausas independentes, sem armadilha de foco", async () => {
  await confirmar(); await tempo(1000); foco(screen.getByRole("button", { name: "Fechar notificação" })); fireEvent.mouseEnter(notificacao());
  foco(screen.getByRole("button", { name: "Outro destino" })); await tempo(7000); expect(notificacao().dataset.saindo).toBeUndefined();
  fireEvent.mouseLeave(notificacao()); await tempo(4999); expect(notificacao().dataset.saindo).toBeUndefined(); await tempo(221); expect(notificacao()).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Outro destino" }));
});

test("somente foco pausa o fechamento até sair da notificação", async () => {
  await confirmar(); foco(screen.getByRole("button", { name: "Fechar notificação" })); await tempo(12000); expect(notificacao().dataset.saindo).toBeUndefined();
  foco(screen.getByRole("textbox")); await tempo(6220); expect(notificacao()).toBeNull(); expect(document.activeElement).toBe(screen.getByRole("textbox"));
});

test.each(["clique", "Escape"])("fechamento por %s devolve foco ao status somente após saída", async modo => {
  await confirmar(); const fechar = screen.getByRole("button", { name: "Fechar notificação" }); foco(fechar);
  if (modo === "clique") fireEvent.click(fechar); else fireEvent.keyDown(fechar, { key: "Escape" });
  expect(document.activeElement).toBe(fechar); await tempo(220); expect(notificacao()).toBeNull(); expect(document.activeElement).toBe(screen.getByRole("status"));
});

test("foco movido durante os 220 ms não é recuperado indevidamente", async () => {
  await confirmar(); const fechar = screen.getByRole("button", { name: "Fechar notificação" }); foco(fechar); fireEvent.click(fechar); await tempo(100);
  foco(screen.getByRole("textbox")); await tempo(120); expect(notificacao()).toBeNull(); expect(document.activeElement).toBe(screen.getByRole("textbox"));
});

test("Escape fora do toast não interfere em outros controles", async () => {
  await confirmar(); foco(screen.getByRole("textbox")); fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
  expect(notificacao().dataset.saindo).toBeUndefined();
});

test.each([false, true])("desmontagem limpa temporizadores, inclusive durante saída=%s", async saindo => {
  const r = await confirmar(); if (saindo) fireEvent.click(screen.getByRole("button", { name: "Fechar notificação" }));
  r.unmount(); await tempo(0); expect(vi.getTimerCount()).toBe(0); await tempo(10000); expect(r.fetchMock).toHaveBeenCalledTimes(1);
});

test("movimento reduzido fecha sem temporizador de animação", async () => {
  vi.stubGlobal("matchMedia", vi.fn(q => ({ matches: q.includes("prefers-reduced-motion"), addEventListener() {}, removeEventListener() {} })));
  await confirmar(); const fechar = screen.getByRole("button", { name: "Fechar notificação" }); foco(fechar); fireEvent.click(fechar);
  expect(notificacao()).toBeNull(); expect(document.activeElement).toBe(screen.getByRole("status"));
});

test("nova submissão inválida remove confirmação flutuante anterior sem enviar", async () => {
  const { fetchMock } = await confirmar(); fireEvent.click(screen.getByRole("button", { name: "Enviar feedback" }));
  expect(notificacao()).toBeNull(); expect(screen.getByRole("status").textContent).toContain("Revise os campos"); expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("nova tentativa malsucedida não conserva toast anterior e preserva comentário", async () => {
  const { fetchMock } = await confirmar(); fetchMock.mockRejectedValueOnce(new TypeError("rede")); preencher(); fireEvent.click(screen.getByRole("button", { name: "Enviar feedback" }));
  expect(notificacao()).toBeNull(); await act(async () => {}); expect(notificacao()).toBeNull(); expect(screen.getByRole("status").textContent).toContain("Não foi possível confirmar");
  expect(screen.getByRole("textbox").value).toBe("Contribuição sintética");
});

test("sucessos consecutivos no mesmo instante recebem novo ciclo completo", async () => {
  const { fetchMock } = await confirmar(); fetchMock.mockResolvedValueOnce(resposta()); preencher(); fireEvent.click(screen.getByRole("button", { name: "Enviar feedback" })); await act(async () => {});
  await tempo(5999); expect(notificacao().dataset.saindo).toBeUndefined(); await tempo(221); expect(notificacao()).toBeNull(); expect(fetchMock).toHaveBeenCalledTimes(2);
});
