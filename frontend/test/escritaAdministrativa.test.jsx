import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { render, screen, act, cleanup } from "@testing-library/react";
import {
  prepararEscrita,
  concluirEscrita,
  limparEscritas,
  prazoEscrita,
  classeEscrita,
} from "../src/services/escritaAdministrativa.js";
import useLimiteAdministrativo from "../src/hooks/useLimiteAdministrativo.js";
import { normalizarErro } from "../src/utils/erros.js";
const session = { token: "fixture", sessionId: "sessao-a" };
const config = (extra = {}) => ({
  method: "post",
  url: "/admin/regioes",
  data: { nome: "Centro" },
  headers: {},
  ...extra,
});
beforeEach(() => {
  limparEscritas();
  sessionStorage.clear();
  vi.stubGlobal("crypto", webcrypto);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
describe("escritas administrativas", () => {
  it("trava duplo disparo antes do hash/rede e preserva o envio original", async () => {
    const first = prepararEscrita(config(), session);
    await expect(prepararEscrita(config(), session)).rejects.toMatchObject({
      code: "WRITE_PENDING",
    });
    const c = await first;
    concluirEscrita({ config: c, status: 201 });
    const next = await prepararEscrita(config(), session);
    expect(next.headers["Idempotency-Key"]).not.toBe(
      c.headers["Idempotency-Key"],
    );
  });
  it("resultado incerto retém recibo para reenvio manual e impede corpo diferente", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const c = await prepararEscrita(config(), session);
    const error = { config: c, request: {} };
    concluirEscrita(null, error);
    expect(error.resultadoIncerto).toBe(true);
    const next = await prepararEscrita(config(), session);
    expect(next.headers["Idempotency-Key"]).toBe(c.headers["Idempotency-Key"]);
    concluirEscrita(null, { config: next, response: { status: 503 } });
    await expect(
      prepararEscrita(config({ data: { nome: "Outro" } }), session),
    ).rejects.toMatchObject({ code: "WRITE_UNCERTAIN" });
    expect(normalizarErro(error).mensagem).toMatch(/confirmar o resultado/);
  });
  it("429 preserva dados, informa prazo e limita somente a classe recusada", async () => {
    const c = await prepararEscrita(config(), session);
    const error = {
      config: c,
      response: {
        status: 429,
        headers: { "retry-after": "60", "x-operation-class": "conteudo" },
        data: { error: { execution: "rejected" } },
      },
    };
    concluirEscrita(null, error);
    expect(c.data).toEqual({ nome: "Centro" });
    expect(normalizarErro(error).mensagem).toMatch(/1 minutos/);
    await expect(prepararEscrita(config(), session)).rejects.toMatchObject({
      response: { status: 429 },
    });
    expect(
      await prepararEscrita(
        config({ method: "delete", url: "/admin/regioes/id" }),
        session,
      ),
    ).toBeTruthy();
    expect(prazoEscrita("senha")).toBe(0);
  });
  it("aceita Retry-After HTTP-date, ignora resposta de sessão antiga e não bloqueia logout", async () => {
    const c = await prepararEscrita(config({ method: "patch" }), session);
    const date = new Date(Date.now() + 120000).toUTCString();
    concluirEscrita(null, {
      config: c,
      response: { status: 429, headers: { "retry-after": date } },
    });
    expect(prazoEscrita("conteudo")).toBe(Date.parse(date));
    await prepararEscrita(config({ method: "patch" }), {
      ...session,
      sessionId: "nova",
    });
    concluirEscrita(null, {
      config: c,
      response: { status: 429, headers: { "retry-after": "999" } },
    });
    expect(prazoEscrita("conteudo")).toBe(0);
    for (const url of [
      "/auth/logout",
      "/auth/login",
      "/auth/refresh",
      "/metricas/visualizacoes/sessao",
    ])
      expect(classeEscrita(config({ url }))).toBeNull();
  });
  it("hook encerra timers ao expirar e desmontar", async () => {
    vi.useFakeTimers();
    function Form() {
      const wait = useLimiteAdministrativo("conteudo");
      return (
        <form>
          <input aria-label="Nome" defaultValue="Preservado" />
          <button disabled={wait > 0}>Salvar</button>
          <button type="button">Cancelar</button>
        </form>
      );
    }
    const view = render(<Form />);
    const c = await prepararEscrita(config({ method: "patch" }), session);
    act(() =>
      concluirEscrita(null, {
        config: c,
        response: { status: 429, headers: { "retry-after": "2" } },
      }),
    );
    expect(screen.getByRole("button", { name: "Salvar" }).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Cancelar" }).disabled).toBe(
      false,
    );
    expect(screen.getByLabelText("Nome").value).toBe("Preservado");
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("button", { name: "Salvar" }).disabled).toBe(false);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
