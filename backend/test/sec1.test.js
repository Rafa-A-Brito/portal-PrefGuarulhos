import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { criarQuotasAdministrativas } from "../src/services/quotaAdministrativaService.js";
import { lerLimitesAdministrativos } from "../src/config/limitesAdministrativos.js";
import { executarComRecibo } from "../src/services/reciboAdministrativoService.js";
import { clienteComRecibo, contextoRecibo } from "../src/utils/transacaoRecibo.js";

// Simulação transacional determinística. Não substitui homologação PostgreSQL.
function banco() {
    let rows = new Map(),
        recibos = new Map(),
        queue = Promise.resolve(),
        time = Date.now();
    const db = {
        now: () => time,
        avancar: (ms) => {
            time += ms;
        },
        $transaction(fn) {
            const op = queue.then(async () => {
                const local = structuredClone(rows),
                    receipts = structuredClone(recibos);
                const tx = {
                    async $queryRaw(parts, ...args) {
                        const sql = parts.join("?");
                        if (sql.includes("clock_timestamp")) return [{ now: new Date(time) }];
                        if (sql.includes("FROM quotas_administrativas"))
                            return local.has(args[0]) ? [{ estado: local.get(args[0]) }] : [];
                        if (sql.includes("FROM recibos_administrativos"))
                            return receipts.has(args[0]) ? [receipts.get(args[0])] : [];
                        if (sql.includes("pg_advisory_xact_lock")) return [{ locked: 1 }];
                        throw new Error("SQL inesperado");
                    },
                    async $executeRaw(parts, ...args) {
                        if (parts.join("").includes("INSERT INTO quotas_administrativas"))
                            local.set(args[0], JSON.parse(args[1]));
                        else
                            receipts.set(args[0], {
                                conteudo_hash: args[1],
                                resposta: JSON.parse(args[2]),
                                status: args[3],
                            });
                    },
                };
                const result = await fn(tx);
                rows = local;
                recibos = receipts;
                return result;
            });
            queue = op.catch(() => {});
            return op;
        },
    };
    return db;
}
const pequeno = () =>
    lerLimitesAdministrativos({
        SEC_CONTEUDO_MINUTO: 2,
        SEC_SENHA_FALHAS: 2,
        SEC_UPLOAD_CONCORRENCIA: 1,
    });
test("N/N+1, Retry-After decrescente, classe e contas independentes", async () => {
    const db = banco(),
        q = criarQuotasAdministrativas(db, pequeno());
    await q.admitir("a", ["conteudo"]);
    await q.admitir("a", ["conteudo"]);
    db.avancar(1500);
    await assert.rejects(
        q.admitir("a", ["conteudo"]),
        (e) => e.statusCode === 429 && e.retryAfter === 59
    );
    await q.admitir("b", ["conteudo"]);
    await q.admitir("a", ["exclusao"]);
    db.avancar(60000);
    await q.admitir("a", ["conteudo"]);
});
test("concorrência e recriação de instâncias compartilham estado do armazenamento", async () => {
    const db = banco(),
        c = pequeno();
    const a = criarQuotasAdministrativas(db, c),
        b = criarQuotasAdministrativas(db, c);
    const results = await Promise.allSettled(
        Array.from({ length: 20 }, (_, i) => (i % 2 ? a : b).admitir("a", ["conteudo"]))
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 2);
    await assert.rejects(criarQuotasAdministrativas(db, c).admitir("a", ["conteudo"]), {
        statusCode: 429,
    });
});
test("indisponibilidade falha fechada; classes desconhecidas não são liberadas", async () => {
    const q = criarQuotasAdministrativas({
        $transaction: async () => {
            throw new Error("offline");
        },
    });
    await assert.rejects(q.admitir("a", ["conteudo"]), {
        statusCode: 503,
        code: "QUOTA_UNAVAILABLE",
        execution: "rejected",
    });
    await assert.rejects(criarQuotasAdministrativas(banco()).admitir("a", ["desconhecida"]), {
        statusCode: 503,
    });
});
test("admissão permanece após falha do negócio", async () => {
    const db = banco(),
        q = criarQuotasAdministrativas(db, pequeno());
    for (let i = 0; i < 2; i++) {
        await q.admitir("a", ["conteudo"]);
        await assert.rejects(
            db.$transaction(async () => {
                throw new Error("rollback");
            })
        );
    }
    await assert.rejects(q.admitir("a", ["conteudo"]), { statusCode: 429 });
});
test("senha errada persiste; conta impede contorno por sessão e espera não se estende na recusa", async () => {
    const db = banco(),
        q = criarQuotasAdministrativas(db, pequeno());
    const first = await q.iniciarSenha("a", "s1");
    await assert.rejects(q.iniciarSenha("a", "s2"), { statusCode: 429 });
    assert.equal(await q.concluirSenha(first, false), 0);
    assert.equal(await q.concluirSenha(await q.iniciarSenha("a", "s2"), false), 30);
    db.avancar(1000);
    await assert.rejects(q.iniciarSenha("a", "s3"), (e) => e.retryAfter === 29);
    db.avancar(29000);
    assert.equal(await q.concluirSenha(await q.iniciarSenha("a", "s3"), false), 60);
    db.avancar(60000);
    await q.concluirSenha(await q.iniciarSenha("a", "s4"), true);
    await q.iniciarSenha("a", "s5");
});
test("upload reserva volume independente de Content-Length e limita concorrência/expiração", async () => {
    const db = banco(),
        c = pequeno(),
        q = criarQuotasAdministrativas(db, c);
    const lease = await q.reservarUpload("a", 100 * 1024 * 1024);
    await assert.rejects(q.reservarUpload("a", 1), { statusCode: 429 });
    await q.reservarUpload("b", 1);
    await q.liberarUpload(lease);
    await assert.rejects(q.reservarUpload("a", 101 * 1024 * 1024), { statusCode: 429 });
    await q.reservarUpload("a", 1);
    db.avancar(180001);
    await q.reservarUpload("a", 1);
});
test("recibo transacional retorna o mesmo resultado, vincula usuário/operação/corpo e expira sem replay inseguro", async () => {
    const db = banco();
    let writes = 0;
    const input = {
        usuario: "a",
        operacao: "POST:/x",
        chave: `${db.now()}.${randomUUID()}`,
        hash: "corpo",
    };
    const execute = async () => ({ status: 201, body: { id: ++writes } });
    const responses = await Promise.all(
        Array.from({ length: 5 }, () => executarComRecibo(db, input, execute))
    );
    assert.equal(writes, 1);
    assert.equal(responses.filter((r) => r.replay).length, 4);
    await assert.rejects(executarComRecibo(db, { ...input, hash: "outro" }, execute), {
        statusCode: 409,
    });
    await executarComRecibo(db, { ...input, usuario: "b" }, execute);
    await executarComRecibo(db, { ...input, operacao: "POST:/y" }, execute);
    assert.equal(writes, 3);
    db.avancar(86400001);
    await assert.rejects(executarComRecibo(db, input, execute), { statusCode: 409 });
});
test("falha antes do commit não cria recibo; falha de confirmação é resultado incerto", async () => {
    const db = banco(),
        input = { usuario: "a", operacao: "x", chave: `${db.now()}.${randomUUID()}`, hash: "h" };
    await assert.rejects(
        executarComRecibo(db, input, async () => {
            throw new Error("rollback");
        })
    );
    const fake = {
        $transaction: async (fn) => {
            await db.$transaction(fn);
            throw new Error("commit desconectado");
        },
    };
    await assert.rejects(
        executarComRecibo(fake, input, async () => ({ status: 201, body: { id: "persistido" } })),
        (e) => e.resultadoIncerto
    );
    const replay = await executarComRecibo(db, input, () => assert.fail("não repetir"));
    assert.equal(replay.body.id, "persistido");
});
test("cliente transacional preserva savepoints e não altera cliente raiz fora do contexto", async () => {
    const commands = [],
        root = { marker: "raiz" },
        tx = { marker: "tx", $executeRawUnsafe: async (s) => commands.push(s) };
    const client = clienteComRecibo(root);
    assert.equal(client.marker, "raiz");
    await contextoRecibo.run({ tx, sequence: 0 }, async () => {
        assert.equal(client.marker, "tx");
        await assert.rejects(
            client.$transaction(async () => {
                throw new Error("único");
            })
        );
        await client.$transaction(async (current) => assert.equal(current, tx));
    });
    assert.ok(commands.includes("ROLLBACK TO SAVEPOINT recibo_1"));
    assert.ok(commands.includes("RELEASE SAVEPOINT recibo_2"));
});
test("configuração inválida falha na inicialização", () => {
    for (const value of ["0", "-1", "NaN", "2.5"])
        assert.throws(() => lerLimitesAdministrativos({ SEC_CONTEUDO_MINUTO: value }));
    assert.throws(() =>
        lerLimitesAdministrativos({ SEC_SENHA_ESPERA: 900, SEC_SENHA_ESPERA_MAX: 30 })
    );
});
test("Nginx mantém quotas específicas e opt-out sem compartilhar ingestão", () => {
    const s = readFileSync(new URL("../../infra/nginx.conf", import.meta.url), "utf8");
    assert.match(s, /DELETE:\/api\/metricas\/visualizacoes\/sessao" ""/);
    for (const path of ["/uploads/", "/api/uploads/", "/api/admin/feedback"])
        assert.ok(s.includes(`location ^~ ${path}`));
    assert.match(s, /zone=auth_logout/);
    assert.match(s, /zone=api_escrita/);
});
