import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";
process.env.MOCK_DATA = "true";
process.env.DOTENV_CONFIG_PATH = ".env-inexistente-func-1b";
const hooks = registerHooks({ resolve(specifier, context, next) {
    if (/^(@prisma\/|pg$|pg\/)/.test(specifier)) throw Error("Driver real proibido");
    return next(specifier, context);
} });
const service = await import("../src/mock/catalog.js");
const { store } = await import("../src/mock/store.js");
test("mock: contrato, IDs, ordem, conflito, omissão, null, no-op e falha de auditoria", async () => {
    const user = store.users.find(u => u.role === "ADMIN");
    const p = await service.createPatrimonio({ nome: "FUNC-1B mock", descricao: "Texto", descricaoResumida: "Resumo", categoriaId: store.categorias[0].id }, user.id);
    let current = await service.getAdminPatrimonio(p.id);
    current = await service.updatePatrimonio(p.id, { detalhesVersao: current.detalhesVersao, detalhes: [{ titulo: "Nova", texto: "Texto" }] }, user);
    const item = current.detalhes[0]; assert.match(item.id, /^[a-f0-9-]{36}$/); assert.equal(item.ordem, 0);
    const input = { id: item.id, titulo: item.titulo, texto: item.texto, icone: item.icone };
    const total = store.audit.length;
    await service.updatePatrimonio(p.id, { detalhesVersao: current.detalhesVersao, detalhes: [input] }, user);
    assert.equal(store.audit.length, total);
    await assert.rejects(service.updatePatrimonio(p.id, { detalhesVersao: "0".repeat(64), detalhes: [] }, user), { statusCode: 409 });
    const before = await service.getAdminPatrimonio(p.id);
    const push = store.audit.push;
    store.audit.push = () => { throw Error("Falha sintética"); };
    try { await assert.rejects(service.updatePatrimonio(p.id, { detalhesVersao: before.detalhesVersao, detalhes: [] }, user), /Falha sintética/); }
    finally { store.audit.push = push; }
    assert.deepEqual(await service.getAdminPatrimonio(p.id), before);
    current = await service.updatePatrimonio(p.id, { historia: null, importanciaCultural: null }, user);
    assert.deepEqual(current.detalhes, before.detalhes); assert.equal(current.historia, null);
    current = await service.updatePatrimonio(p.id, { detalhesVersao: current.detalhesVersao, detalhes: [] }, user);
    assert.deepEqual(current.detalhes, []);
    hooks.deregister();
});
