import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";

// A mesma linhagem usada pelo schema ativo; não inclui prisma/lineages/.
const pasta = new URL("../prisma/migrations/", import.meta.url);

export async function validarMigrations(rows) {
    const dirs = (await readdir(pasta, { withFileTypes: true }))
        .filter(d => d.isDirectory() && /^\d/.test(d.name)).map(d => d.name).sort();
    assert.ok(dirs.length > 0, "A linhagem ativa deve conter migrations.");
    assert.equal(rows.length, dirs.length, "Quantidade de migrations diferente da linhagem ativa.");
    assert.deepEqual(rows.map(r => r.migration_name), dirs, "Nomes de migrations diferentes da linhagem ativa.");
    for (const r of rows) {
        assert.ok(r.finished_at, `Migration não concluída: ${r.migration_name}`);
        assert.equal(r.rolled_back_at, null, `Migration revertida: ${r.migration_name}`);
        const sql = await readFile(new URL(`${r.migration_name}/migration.sql`, pasta));
        assert.equal(r.checksum, createHash("sha256").update(sql).digest("hex"), `Checksum divergente: ${r.migration_name}`);
    }
    return dirs.length;
}
