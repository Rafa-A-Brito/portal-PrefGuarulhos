import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { updatePatrimonioSchema as schema } from "../src/schemas/patrimonioSchema.js";
import { prepararDetalhes, versaoDetalhes } from "../src/utils/detalhesPatrimonio.js";
import { auditValues, prepararValoresAuditoria } from "../src/utils/auditoria.js";

const secao = (extra = {}) => ({ id: randomUUID(), titulo: "História", texto: "Texto", icone: "historia", ordem: 0, ...extra });
const input = ({ ordem, ...item }) => item;
test("contrato: limites, IDs distintos, campos estritos, token obrigatório e null explícito", () => {
    const item = input(secao());
    const detalhesVersao = "a".repeat(64);
    for (const detalhes of [[{ ...item, titulo: " " }], [{ ...item, texto: " " }], [{ ...item, titulo: "a".repeat(201) }], [{ ...item, texto: "a".repeat(20001) }], [{ ...item, icone: "a".repeat(65) }], [{ ...item, id: "invalido" }], [item, item], [{ ...item, ordem: 1 }], Array.from({ length: 41 }, () => ({ titulo: "T", texto: "T" })), Array.from({ length: 5 }, () => ({ titulo: "T", texto: "á".repeat(10000) }))]) {
        assert.equal(schema.safeParse({ detalhes, detalhesVersao }).success, false);
    }
    assert.equal(schema.safeParse({ detalhes: [] }).success, false);
    assert.equal(schema.safeParse({ detalhesVersao }).success, false);
    assert.deepEqual(schema.parse({ historia: null, importanciaCultural: null }), { historia: null, importanciaCultural: null });
    assert.deepEqual(schema.parse({ nome: "Nome" }), { nome: "Nome" });
    assert.deepEqual(schema.parse({ detalhes: [], detalhesVersao }).detalhes, []);
});
test("planejamento: UUID estável, novo UUID, ordem, legado, vínculo e omissão", () => {
    const a = secao({ icone: "localizacao" }), b = secao({ ordem: 1 });
    const current = { detalhes: [a, b] };
    const detalhesVersao = versaoDetalhes(current);
    assert.equal(prepararDetalhes(current, {}), undefined);
    assert.deepEqual(prepararDetalhes(current, { detalhes: [], detalhesVersao }), []);
    const final = prepararDetalhes(current, schema.parse({ detalhesVersao, detalhes: [input(b), input(a), { titulo: "Nova", texto: "Texto" }] }));
    assert.deepEqual(final.map(i => i.ordem), [0, 1, 2]);
    assert.equal(final[0].id, b.id); assert.equal(final[1].id, a.id);
    assert.match(final[2].id, /^[a-f0-9-]{36}$/); assert.equal(final[1].icone, "localizacao");
    assert.throws(() => prepararDetalhes(current, { detalhesVersao, detalhes: [input(secao())] }), { statusCode: 400 });
    assert.throws(() => prepararDetalhes(current, { detalhesVersao, detalhes: [{ ...input(a), icone: "arbitrario" }] }), { statusCode: 400 });
});
test("token reflete mudanças de ordem, textos principais e conteúdo, não updatedAt", () => {
    const current = { historia: "H", detalhes: [secao(), secao({ ordem: 1 })] };
    const token = versaoDetalhes(current);
    assert.equal(versaoDetalhes({ ...current, updatedAt: new Date() }), token);
    for (const next of [{ ...current, historia: null }, { ...current, detalhes: current.detalhes.map(i => ({ ...i, ordem: 1 - i.ordem })) }, { ...current, detalhes: [] }]) {
        assert.throws(() => prepararDetalhes(next, { detalhes: [], detalhesVersao: token }), { statusCode: 409, code: "DETALHES_CONFLICT" });
    }
});
test("auditoria serializa só campos permitidos, reaplica leitura e suprime no-op", () => {
    const before = { detalhes: [secao({ segredo: "não expor" })] };
    const sanitized = auditValues("Patrimonio", before);
    assert.equal(sanitized.detalhes[0].segredo, undefined);
    assert.deepEqual(auditValues("Patrimonio", sanitized), sanitized);
    assert.equal(prepararValoresAuditoria("Patrimonio", before, structuredClone(before)), null);
    const change = prepararValoresAuditoria("Patrimonio", before, { detalhes: [] });
    assert.deepEqual(change.oldValues, sanitized); assert.deepEqual(change.newValues, { detalhes: [] });
});
