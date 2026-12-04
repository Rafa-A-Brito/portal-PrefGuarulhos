import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { assertTestDatabase, databaseIdentity, integrationDatabaseAvailable } from "../scripts/assert-test-db.js";
import { createFixtureSession } from "./authSessionFixture.js";

test("PostgreSQL FUNC-1B: HTTP, CRUD, concorrência, auditoria, rollback e leitura pública", {
    skip: !integrationDatabaseAvailable() && "Exige PostgreSQL exclusivo *_test.",
}, async () => {
    const e = process.env, target = assertTestDatabase();
    assert.equal(e.SECURITY_TEST_DATABASE_EXCLUSIVE, "1");
    assert.equal(target.hostname, "loopback"); assert.equal(target.database, "portal_test");
    assert.equal(target.port, Number(e.TEST_POSTGRES_PORT));
    const cluster = e.FEEDBACK_TEST_CLUSTER ?? e.METRICAS_TEST_CLUSTER;
    assert.match(cluster ?? "", /^\d+$/, "Exige cluster de teste previamente identificado.");
    for (const value of [e.FEEDBACK_TEST_CLUSTER, e.METRICAS_TEST_CLUSTER].filter(Boolean)) assert.equal(value, cluster);
    const principal = new URL(e.TEST_DATABASE_URL), api = new URL(e.SECURITY_API_DATABASE_URL);
    assert.equal(principal.username, "portal_test"); assert.equal(api.username, "portal_api");
    assert.equal(principal.search, ""); assert.equal(api.search, "");
    assert.deepEqual(databaseIdentity(api.href), target);
    const controle = new pg.Client({ connectionString: principal.href });
    const key = randomUUID(), ids = [], users = [];
    let categoria, prisma, fixture, server, originalTransaction, identidadeConfirmada = false;
    try {
        await controle.connect();
        let destino;
        try {
            await controle.query("BEGIN READ ONLY");
            [destino] = (await controle.query(`SELECT current_database() banco, current_user usuario,
                system_identifier::text cluster, current_setting('server_version_num')::int versao,
                inet_server_addr()::text servidor, inet_server_port() porta FROM pg_control_system()`)).rows;
            assert.equal(destino.banco, target.database); assert.equal(destino.usuario, "portal_test");
            assert.equal(destino.cluster, cluster); assert.equal(destino.porta, 5432);
            assert.ok(destino.versao >= 170000 && destino.versao < 180000);
        } finally { await controle.query("ROLLBACK"); }
        // Apenas fixtures usam o administrador. O singleton dos serviços usa portal_api.
        e.DATABASE_URL = api.href;
        e.MOCK_DATA = "false";
        ({ default: prisma } = await import("../src/config/prisma.js"));
        originalTransaction = prisma.$transaction;
        const identity = await prisma.$transaction(async tx => {
            await tx.$executeRaw`SET TRANSACTION READ ONLY`;
            const [row] = await tx.$queryRaw`SELECT current_database() banco, current_user usuario,
                inet_server_addr()::text servidor, inet_server_port() porta,
                rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls,
                has_schema_privilege(current_user, 'public', 'CREATE') cria_schema,
                has_database_privilege(current_user, current_database(), 'CREATE') cria_banco,
                EXISTS (SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid) membro,
                EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tableowner=current_user) dono
                FROM pg_roles WHERE rolname = current_user`;
            return row;
        });
        assert.match(identity.banco, /_test$/); assert.equal(identity.rolsuper, false);
        assert.equal(identity.usuario, "portal_api"); assert.equal(identity.banco, destino.banco);
        assert.equal(identity.servidor, destino.servidor); assert.equal(identity.porta, destino.porta);
        for (const campo of ["rolcreatedb", "rolcreaterole", "rolreplication", "rolbypassrls", "cria_schema", "cria_banco", "membro", "dono"]) assert.equal(identity[campo], false, campo);
        identidadeConfirmada = true;
        fixture = new PrismaClient({ adapter: new PrismaPg({ connectionString: principal.href }) });
        const { default: app } = await import("../src/app.js");
        const { generateToken } = await import("../src/utils/token.js");
        server = app.listen(0, "127.0.0.1");
        await new Promise(resolve => server.once("listening", resolve));
        const origin = `http://127.0.0.1:${server.address().port}/api`;
        for (const role of ["ADMIN", "EDITOR"]) {
            const user = await fixture.user.create({ data: { name: `FUNC-1B ${role}`, email: `${key}-${role}@example.test`, passwordHash: "unused", role } });
            users.push(user); await createFixtureSession(fixture, user);
            user.token = generateToken(user.id, user.tokenVersion, user.id);
        }
        const [admin, editor] = users;
        categoria = await fixture.categoria.create({ data: { nome: key, slug: key } });
        async function request(route, { method = "GET", body, user = admin, expected = 200 } = {}) {
            const response = await fetch(origin + route, { method, headers: { "Content-Type": "application/json", ...(user && { Authorization: `Bearer ${user.token}` }) }, ...(body !== undefined && { body: JSON.stringify(body) }) });
            const result = await response.json();
            assert.equal(response.status, expected, `${method} ${route}: ${JSON.stringify(result)}`);
            return result.data ?? result;
        }
        for (const nome of [`FUNC-1B ${key}`, `Outro ${key}`]) {
            const p = await request("/admin/patrimonios", { method: "POST", expected: 201, body: { nome, descricao: "Descrição", descricaoResumida: "Resumo", categoriaId: categoria.id, historia: "História principal", importanciaCultural: "Importância principal" } });
            ids.push(p.id);
        }
        const route = `/admin/patrimonios/${ids[0]}`;
        const patch = (body, options = {}) => request(route, { method: "PATCH", body, ...options });
        let p = await request(route);
        assert.deepEqual(p.detalhes, []); assert.match(p.detalhesVersao, /^[a-f0-9]{64}$/);
        await patch({ detalhes: [] }, { expected: 400 });
        await patch({ detalhes: [], detalhesVersao: p.detalhesVersao }, { user: null, expected: 401 });
        p = await patch({ detalhesVersao: p.detalhesVersao, detalhes: [{ titulo: "Memória", texto: "Primeiro texto", icone: "historia" }, { titulo: "Arquitetura", texto: "Segundo texto", icone: null }] }, { user: editor });
        const [a, b] = p.detalhes.map(i => i.id);
        assert.notEqual(a, b); assert.match(a, /^[a-f0-9-]{36}$/);
        const input = (item) => ({ id: item.id, titulo: item.titulo, texto: item.texto, icone: item.icone });
        const beforeOmission = p.detalhes;
        p = await patch({ descricaoResumida: "Resumo alterado" }); assert.deepEqual(p.detalhes, beforeOmission);
        const count = () => prisma.auditLog.count({ where: { entityId: ids[0] } });
        let logs = await count();
        p = await patch({ detalhesVersao: p.detalhesVersao, detalhes: p.detalhes.map(input) });
        assert.equal(await count(), logs, "no-op não gera auditoria");
        const antigos = p.detalhes;
        p = await patch({ detalhesVersao: p.detalhesVersao, detalhes: [{ ...input(p.detalhes[1]), texto: "Texto revisado" }, input(p.detalhes[0])] });
        assert.deepEqual(p.detalhes.map(i => [i.id, i.ordem]), [[b, 0], [a, 1]]);
        const log = await prisma.auditLog.findFirst({ where: { entityId: ids[0], action: "PATRIMONIO_UPDATE" }, orderBy: { createdAt: "desc" } });
        assert.deepEqual(log.oldValues.detalhes.map(i => i.id), antigos.map(i => i.id));
        assert.equal(log.newValues.detalhes[0].texto, "Texto revisado");
        const auditDto = await request(`/admin/auditoria/${log.id}`);
        assert.deepEqual(auditDto.newValues.detalhes, log.newValues.detalhes);
        await request(`/admin/auditoria/${log.id}`, { user: editor, expected: 403 });
        await patch({ detalhesVersao: p.detalhesVersao, detalhes: [input(p.detalhes[0]), input(p.detalhes[0])] }, { expected: 400 });
        const otherRoute = `/admin/patrimonios/${ids[1]}`;
        const other = await request(otherRoute);
        await request(otherRoute, { method: "PATCH", expected: 400, body: { detalhesVersao: other.detalhesVersao, detalhes: [input(p.detalhes[0])] } });
        // Duas requisições reais competem pelo mesmo lock/token: exatamente uma vence.
        const version = p.detalhesVersao;
        const responses = await Promise.all(["Edição A", "Edição B"].map(texto => fetch(origin + route, { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${admin.token}` }, body: JSON.stringify({ detalhesVersao: version, detalhes: [{ ...input(p.detalhes[0]), texto }] }) })));
        assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
        p = await request(route); assert.equal(p.detalhes.length, 1); assert.equal(p.detalhes[0].id, b);
        await patch({ historia: null, detalhesVersao: version }, { expected: 409 });
        p = await patch({ historia: null, importanciaCultural: null, detalhesVersao: p.detalhesVersao });
        assert.equal(p.historia, null); assert.equal(p.importanciaCultural, null);
        const beforeRollback = p; logs = await count();
        // Falha SQL real somente na inserção do log; as escritas das seções já aconteceram.
        prisma.$transaction = (callback, options) => originalTransaction.call(prisma, tx => callback(new Proxy(tx, { get(target, prop) {
            if (prop === "auditLog") return { create: ({ data }) => tx.auditLog.create({ data: { ...data, userId: randomUUID() } }) };
            return Reflect.get(target, prop);
        } })), options);
        await patch({ detalhesVersao: p.detalhesVersao, historia: "Não persistir", detalhes: [{ titulo: "Não persistir", texto: "Novo" }] }, { expected: 500 });
        prisma.$transaction = originalTransaction;
        p = await request(route); assert.deepEqual(p, beforeRollback); assert.equal(await count(), logs);
        await request(route + "/publicar", { method: "PATCH" });
        await patch({ detalhesVersao: p.detalhesVersao, detalhes: [] }, { user: editor, expected: 403 });
        const publico = await request(`/patrimonios/${p.slug}`, { user: null });
        assert.equal(publico.detalhes[0].id, b);
        p = await patch({ detalhesVersao: p.detalhesVersao, detalhes: [], historia: "História preservada" });
        assert.deepEqual(p.detalhes, []); assert.equal(p.historia, "História preservada");
        await request(route + "/arquivar", { method: "PATCH" });
        await patch({ detalhesVersao: p.detalhesVersao, detalhes: [] }, { user: editor, expected: 403 });
        await patch({ detalhesVersao: p.detalhesVersao, detalhes: [{ titulo: "Arquivado", texto: "Editável pelo admin" }] });
        console.log("FUNC-1B: conexão restrita; CRUD HTTP, 409 concorrente, rollback SQL/auditoria, ADMIN/EDITOR e GET público aprovados.");
    } finally {
        if (prisma && originalTransaction) prisma.$transaction = originalTransaction;
        if (server) await new Promise(resolve => server.close(resolve));
        try {
            // Falha na identificação não autoriza nem mesmo escritas de limpeza.
            if (identidadeConfirmada && fixture) {
                await fixture.auditLog.deleteMany({ where: { userId: { in: users.map(u => u.id) } } });
                await fixture.patrimonio.deleteMany({ where: { id: { in: ids } } });
                if (categoria) await fixture.categoria.delete({ where: { id: categoria.id } });
                await fixture.user.deleteMany({ where: { id: { in: users.map(u => u.id) } } });
            }
        } finally { await Promise.all([prisma?.$disconnect(), fixture?.$disconnect(), controle.end()]); }
    }
});
