import { expect, test } from "vitest";
import { formatarAuditoria } from "../src/features/admin/formatarAuditoria";

test("Histórico apresenta coleção anterior/nova com identidade, posição e conteúdo", () => {
  const item = { id: "66666666-6666-4666-8666-666666666666", titulo: "Memória", texto: "Texto literal <b>teste</b>", icone: "localizacao", ordem: 1, segredo: "não mostrar" };
  const resultado = formatarAuditoria({ entity: "Patrimonio", action: "PATRIMONIO_UPDATE", oldValues: { detalhes: [item] }, newValues: { detalhes: [] } });
  const serializado = JSON.stringify(resultado);
  expect(serializado).toContain("Seções personalizadas dos acordeões");
  for (const trecho of ["Posição: 2", "Memória", "Texto literal <b>teste</b>", "localizacao", "Lista vazia", item.id]) expect(serializado).toContain(trecho);
  expect(serializado).not.toContain("não mostrar");
});
