import { act, renderHook, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import api from "../src/services/api";
import { buscarPatrimonioPorId } from "../src/services/patrimoniosApi";
import { useRaioProtecaoEntorno } from "../src/features/mapa/useRaioProtecaoEntorno";

vi.mock("../src/services/api", () => ({ default: { get: vi.fn() } }));
const detalhe = (id, raio = 123.456) => ({ id, categoria: "historico", raioProtecaoEntornoMetros: raio });
function pendente() {
  let resolve, reject;
  const promise = new Promise((sim, nao) => { resolve = sim; reject = nao; });
  return { promise, resolve, reject };
}
const resposta = dado => ({ data: { data: dado } });
beforeEach(() => api.get.mockReset());

test("consulta apenas a seleção e compartilha pedidos com outros consumidores e StrictMode", async () => {
  const pedido = pendente(); api.get.mockReturnValue(pedido.promise);
  const wrapper = ({ children }) => <StrictMode>{children}</StrictMode>;
  const view = renderHook(({ id }) => useRaioProtecaoEntorno(id), { initialProps: { id: null }, wrapper });
  expect(api.get).not.toHaveBeenCalled();
  expect(view.result.current.status).toBe("inativo");
  view.rerender({ id: "compartilhado" });
  const externo = buscarPatrimonioPorId("compartilhado");
  const outro = renderHook(() => useRaioProtecaoEntorno("compartilhado"), { wrapper });
  expect(api.get).toHaveBeenCalledExactlyOnceWith("/patrimonios/compartilhado");
  expect(view.result.current.status).toBe("carregando");
  await act(async () => { pedido.resolve(resposta(detalhe("compartilhado"))); await externo; });
  expect(view.result.current.detalhe).toEqual(detalhe("compartilhado"));
  expect(outro.result.current.detalhe).toEqual(detalhe("compartilhado"));
});

test("A → B → A não expõe resultado do ciclo anterior e ignora B atrasado", async () => {
  const a1 = pendente(), b = pendente(), a2 = pendente();
  api.get.mockReturnValueOnce(a1.promise).mockReturnValueOnce(b.promise).mockReturnValueOnce(a2.promise);
  const view = renderHook(({ id }) => useRaioProtecaoEntorno(id), { initialProps: { id: "a" } });
  await act(async () => a1.resolve(resposta(detalhe("a", 10))));
  expect(view.result.current.detalhe.raioProtecaoEntornoMetros).toBe(10);
  view.rerender({ id: "b" }); view.rerender({ id: "a" });
  expect(view.result.current.status).toBe("carregando");
  expect(view.result.current.detalhe).toBeNull();
  await act(async () => b.resolve(resposta(detalhe("b"))));
  expect(view.result.current.status).toBe("carregando");
  await act(async () => a2.resolve(resposta(detalhe("a", 20))));
  expect(view.result.current.detalhe.raioProtecaoEntornoMetros).toBe(20);
  expect(api.get.mock.calls.map(([url]) => url)).toEqual(["/patrimonios/a", "/patrimonios/b", "/patrimonios/a"]);
});

test("A → B → A ainda pendente reaproveita A apenas na assinatura vigente", async () => {
  const a = pendente(), b = pendente();
  api.get.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise);
  const view = renderHook(({ id }) => useRaioProtecaoEntorno(id), { initialProps: { id: "a-pendente" } });
  view.rerender({ id: "b-pendente" }); view.rerender({ id: "a-pendente" });
  await act(async () => b.reject(new Error("atrasada")));
  expect(view.result.current.status).toBe("carregando");
  await act(async () => a.resolve(resposta(detalhe("a-pendente"))));
  expect(view.result.current.detalhe.id).toBe("a-pendente");
  expect(api.get).toHaveBeenCalledTimes(2);
});

test.each(["filtro", "fechamento", "lista indisponível"])("descarta resposta depois de %s (id nulo)", async motivo => {
  const pedido = pendente(); api.get.mockReturnValue(pedido.promise);
  const view = renderHook(({ id }) => useRaioProtecaoEntorno(id), { initialProps: { id: motivo } });
  view.rerender({ id: null });
  await act(async () => pedido.resolve(resposta(detalhe(motivo))));
  expect(view.result.current.status).toBe("inativo");
  expect(view.result.current.detalhe).toBeNull();
});

test("desmontagem não cancela a requisição compartilhada nem publica sua resposta", async () => {
  const pedido = pendente(); api.get.mockReturnValue(pedido.promise);
  const view = renderHook(() => useRaioProtecaoEntorno("desmontado"));
  const externo = buscarPatrimonioPorId("desmontado");
  const antes = view.result.current;
  view.unmount();
  await act(async () => pedido.resolve(resposta(detalhe("desmontado"))));
  expect(await externo).toEqual(detalhe("desmontado"));
  expect(view.result.current).toBe(antes);
  expect(api.get).toHaveBeenCalledTimes(1);
});

test("erro, retry, 404 e detalhe sem raio permanecem estados distintos", async () => {
  api.get.mockRejectedValueOnce(new Error("rede"))
    .mockRejectedValueOnce({ response: { status: 404 } })
    .mockResolvedValueOnce(resposta(detalhe("retry", null)));
  const { result } = renderHook(() => useRaioProtecaoEntorno("retry"));
  await waitFor(() => expect(result.current.status).toBe("erro"));
  act(() => result.current.tentarNovamente());
  expect(result.current.status).toBe("carregando");
  await waitFor(() => expect(result.current.status).toBe("indisponivel"));
  act(() => result.current.tentarNovamente());
  await waitFor(() => expect(result.current.status).toBe("carregado"));
  expect(result.current.detalhe.raioProtecaoEntornoMetros).toBeNull();
  expect(api.get).toHaveBeenCalledTimes(3);
});
