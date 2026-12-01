import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { validarMigrations } from "../scripts/validar_migrations.js";

const pasta = new URL("../prisma/migrations/", import.meta.url);
const nomes = (await readdir(pasta)).filter(n => /^\d/.test(n)).sort();
const rows = await Promise.all(nomes.map(async migration_name => ({
    migration_name,
    checksum: createHash("sha256").update(await readFile(new URL(`${migration_name}/migration.sql`, pasta))).digest("hex"),
    finished_at: new Date(),
    rolled_back_at: null,
})));

test("migrations: aceita toda a linhagem ativa com checksums íntegros", async () => {
    assert.equal(await validarMigrations(rows), nomes.length);
});

for (const [caso, alterar] of [
    ["migration ausente", r => r.pop()],
    ["migration extra", r => r.push({ ...r[0], migration_name: "20990101000000_extra" })],
    ["nome trocado com mesma contagem", r => { r[0].migration_name = "20990101000000_outra_linhagem"; }],
    ["registro duplicado", r => { r[1] = { ...r[0] }; }],
    ["migration incompleta", r => { r[0].finished_at = null; }],
    ["migration revertida", r => { r[0].rolled_back_at = new Date(); }],
    ["checksum divergente", r => { r[0].checksum = "0".repeat(64); }],
]) {
    test(`migrations: rejeita ${caso}`, async () => {
        const invalido = structuredClone(rows);
        alterar(invalido);
        await assert.rejects(validarMigrations(invalido), { code: "ERR_ASSERTION" });
    });
}
