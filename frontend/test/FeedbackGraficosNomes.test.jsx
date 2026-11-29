import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import FeedbackGraficos from "../src/features/admin/components/FeedbackGraficos";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

test.each([
  [false, false, "Gráfico de distribuição por tipo"],
  [false, true, "Gráfico de distribuição por tipo"],
  [true, true, "Gráfico de evolução temporal"],
])("SVG de Feedback temporal=%s compacto=%s mantém nome acessível após atualização", async (temporal, compacto, nome) => {
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback) { this.callback = callback; }
    observe(target) { this.callback([{ target, contentRect: { width: 560, height: 280 } }]); }
    unobserve() {} disconnect() {}
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ width: 560, height: 280, top: 0, left: 0, bottom: 280, right: 560 });
  const itens = [{ rotulo: temporal ? "29/11/2026" : "Elogio", quantidade: "3" }];
  const { rerender } = render(<FeedbackGraficos itens={itens} temporal={temporal} compacto={compacto} />);
  async function conferir() {
    await waitFor(() => expect(screen.getByRole("application", { name: nome })).toBeTruthy());
    const svg = screen.getByRole("application", { name: nome });
    expect(svg.tagName.toLowerCase()).toBe("svg");
    expect(svg.getAttribute("tabindex")).toBe("0");
  }
  await conferir();
  rerender(<FeedbackGraficos itens={[{ ...itens[0], quantidade: "4" }]} temporal={temporal} compacto={compacto} />);
  await conferir();
});
