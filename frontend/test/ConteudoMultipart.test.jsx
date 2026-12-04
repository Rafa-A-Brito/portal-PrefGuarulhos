import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import EditarConteudoModal from "../src/features/admin/components/EditarConteudoModal";
import http from "../src/services/api";
import { Provedores } from "./fixtures/ProvedoresUiAdmin";
import { conteudo } from "./fixtures/ui_admin_editores";

const adapter = http.defaults.adapter;
let envios;
beforeEach(() => {
  envios = [];
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn(() => "blob:arquivo");
      static revokeObjectURL = vi.fn();
    },
  );
  http.defaults.adapter = async (config) => {
    if (config.method !== "get") envios.push(config);
    return {
      config,
      status: 200,
      headers: {},
      data: { success: true, data: conteudo },
    };
  };
});
afterEach(() => {
  http.defaults.adapter = adapter;
  vi.unstubAllGlobals();
});
test.each([
  ["exposicoes", true],
  ["exposicoes", false],
  ["novidades", true],
  ["novidades", false],
])(
  "%s criação=%s envia multipart real com imagem e estruturas JSON",
  async (tipo, criando) => {
    render(
      <Provedores>
        <EditarConteudoModal tipo={tipo} id={criando ? null : conteudo.id} />
      </Provedores>,
    );
    await screen.findByLabelText("Título");
    if (criando) {
      const campos =
        tipo === "exposicoes"
          ? [
              ["Título", "Exposição"],
              ["Artista", "Artista"],
              ["Período", "Dezembro"],
              ["Local", "Centro"],
              ["Biografia", "Bio"],
            ]
          : [
              ["Título", "Notícia"],
              ["Tag", "Cultura"],
              ["Data", "2026-12-04"],
              ["Resumo", "Resumo"],
              ["Texto", "Texto"],
            ];
      for (const [label, value] of campos)
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    const arquivo = new File(["imagem sintética"], "fixture.png", {
      type: "image/png",
    });
    await userEvent
      .setup()
      .upload(
        screen.getByLabelText(
          tipo === "exposicoes" && criando
            ? "Imagem (obrigatória)"
            : "Imagem (opcional)",
        ),
        arquivo,
      );
    fireEvent.submit(screen.getByLabelText("Título").form);
    await waitFor(() => expect(envios).toHaveLength(1));
    const envio = envios[0];
    expect(envio.method).toBe(criando ? "post" : "patch");
    expect(envio.url).toBe(`/admin/${tipo}${criando ? "" : `/${conteudo.id}`}`);
    expect(envio.data).toBeInstanceOf(FormData);
    expect(envio.data.get("imagem")).toBe(arquivo);
    expect(envio.data.has("status")).toBe(false);
    expect(envio.timeout).toBe(60000);
    if (tipo === "novidades") {
      expect(JSON.parse(envio.data.get("fontes"))).toEqual([]);
      expect(JSON.parse(envio.data.get("cta"))).toBeNull();
      expect(JSON.parse(envio.data.get("bloco"))).toHaveProperty("dia");
      expect(envio.data.get("data")).toBe("2026-12-04");
    }
  },
);
