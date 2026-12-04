import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useConteudoPublico } from "../src/hooks/useConteudoPublico";
import { promessa } from "./fixtures/ui_admin_editores";

test("recarga mantém coleção e não mostra carga; falha preserva dados e permite só leitura", async () => {
  const listar = vi.fn().mockResolvedValue([{ id: "um" }]);
  const { result } = renderHook(() => useConteudoPublico(listar));
  await waitFor(() => expect(result.current.carregando).toBe(false));
  const pendente = promessa();
  listar.mockReturnValue(pendente.promise);
  let recarga;
  act(() => {
    recarga = result.current.recarregarSilencioso();
  });
  expect(result.current.itens).toEqual([{ id: "um" }]);
  expect(result.current.carregando).toBe(false);
  await act(async () => {
    pendente.reject(Error("Falha"));
    await recarga;
  });
  expect(result.current.itens).toEqual([{ id: "um" }]);
  expect(result.current.desatualizado).toBe(true);
  listar.mockResolvedValue([]);
  await act(async () => {
    await result.current.recarregarSilencioso();
  });
  expect(result.current.itens).toEqual([]);
  expect(result.current.desatualizado).toBe(false);
});
test("leitura antiga, inclusive carga inicial, não substitui resultado novo", async () => {
  const inicial = promessa(),
    antigo = promessa(),
    novo = promessa();
  const listar = vi
    .fn()
    .mockReturnValueOnce(inicial.promise)
    .mockReturnValueOnce(antigo.promise)
    .mockReturnValueOnce(novo.promise);
  const { result } = renderHook(() => useConteudoPublico(listar));
  let a, b;
  act(() => {
    a = result.current.recarregarSilencioso();
    b = result.current.recarregarSilencioso();
  });
  await act(async () => {
    novo.resolve([{ id: "novo" }]);
    await b;
  });
  await act(async () => {
    antigo.resolve([{ id: "antigo" }]);
    inicial.resolve([{ id: "inicial" }]);
    expect(await a).toMatchObject({ obsoleto: true });
  });
  expect(result.current.itens).toEqual([{ id: "novo" }]);
});
test("desmontagem invalida resposta e fallback não confirma recarga pós-save", async () => {
  const listar = vi.fn().mockResolvedValue([{ id: "real" }]);
  const { result, unmount } = renderHook(() => useConteudoPublico(listar));
  await waitFor(() => expect(result.current.carregando).toBe(false));
  listar.mockResolvedValue([{ id: "demo", demonstracao: true }]);
  await act(async () =>
    expect(await result.current.recarregarSilencioso()).toEqual({ ok: false }),
  );
  expect(result.current.itens).toEqual([{ id: "real" }]);
  const pendente = promessa();
  listar.mockReturnValue(pendente.promise);
  let recarga;
  act(() => {
    recarga = result.current.recarregarSilencioso();
  });
  unmount();
  pendente.resolve([]);
  expect(await recarga).toMatchObject({ obsoleto: true });
});
test("item conhecido como não publicado sai imediatamente mesmo se leitura falhar", async () => {
  const listar = vi
    .fn()
    .mockResolvedValue([{ id: "retirado" }, { id: "mantido" }]);
  const { result } = renderHook(() => useConteudoPublico(listar));
  await waitFor(() => expect(result.current.carregando).toBe(false));
  act(() => result.current.removerItem("retirado"));
  listar.mockRejectedValue(Error("Falha"));
  await act(async () => {
    await result.current.recarregarSilencioso();
  });
  expect(result.current.itens).toEqual([{ id: "mantido" }]);
});
