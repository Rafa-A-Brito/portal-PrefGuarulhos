import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import express from "express";

process.env.DATABASE_URL = "postgresql://unused:unused@127.0.0.1:1/sec1_unused";
process.env.JWT_SECRET = "sec-one-route-fixture-secret-with-32-characters";
const { default: routerAdministrativo } = await import("../src/routes/routerAdministrativo.js");
const { default: authorize } = await import("../src/middlewares/authorize.js");
const { default: errorHandler } = await import("../src/middlewares/errorHandler.js");
const { quotasAdministrativas: quotas } = await import("../src/middlewares/quotaAdministrativa.js");
const { erroQuota } = await import("../src/services/quotaAdministrativaService.js");
const { prismaRaiz } = await import("../src/config/prisma.js");
after(() => prismaRaiz.$disconnect());

test("inventário: toda rota de escrita tem classe ou exceção pública explícita", async () => {
    const excecoes = new Set([
        "authRoute.js:post:/login",
        "authRoute.js:post:/refresh",
        "authRoute.js:post:/logout",
        "feedbackRoute.js:post:/",
    ]);
    let writes = 0;
    for (const file of readdirSync(new URL("../src/routes/", import.meta.url)).filter((f) =>
        f.endsWith("Route.js")
    )) {
        if (file === "metricasRoute.js") continue; // router de fábrica, opt-out antes de ingestão, testado em metricasHttp.
        const module = await import(`../src/routes/${file}`);
        for (const router of new Set(Object.values(module).filter((v) => v?.stack))) {
            for (const layer of router.stack) {
                if (!layer.route) continue;
                for (const method of Object.keys(layer.route.methods).filter((m) =>
                    ["post", "put", "patch", "delete"].includes(m)
                )) {
                    const route = layer.route,
                        key = `${file}:${method}:${route.path}`;
                    if (excecoes.has(key)) continue;
                    assert.ok(
                        route.stack.some((l) => l.handle.classeQuota),
                        key
                    );
                    const quotaIndex = route.stack.findIndex((l) => l.handle.classeQuota);
                    assert.ok(
                        route.stack.every((l, i) => !l.handle.perfisAutorizados || i < quotaIndex),
                        `Autorização antes de quota: ${key}`
                    );
                    writes++;
                }
            }
        }
    }
    assert.ok(writes >= 30, `inventário incompleto: ${writes}`);
});
test("HTTP: autorização antes da quota, N+1 antes do efeito, status alternativo e falha segura", async (t) => {
    const original = quotas.admitir;
    let calls = [],
        count = 0,
        effects = 0;
    quotas.admitir = async (id, classes) => {
        calls.push({ id, classes });
        if (++count > 2) throw erroQuota(17, classes[0]);
    };
    t.after(() => {
        quotas.admitir = original;
    });
    const app = express(),
        router = routerAdministrativo();
    app.use(express.json());
    router.use((req, _res, next) => {
        req.user = { id: req.get("user") || "a", role: req.get("role") || "EDITOR" };
        next();
    });
    router.post("/", authorize("ADMIN"), (req, res) => {
        effects++;
        res.status(201).json({ success: true });
    });
    router.patch("/:id", authorize("ADMIN", "EDITOR"), (_req, res) => {
        effects++;
        res.json({ success: true });
    });
    app.use("/admin", router);
    app.use(errorHandler);
    const server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const url = `http://127.0.0.1:${server.address().port}/admin`;
    assert.equal((await fetch(url, { method: "POST" })).status, 403);
    assert.equal(calls.length, 0);
    for (let i = 0; i < 3; i++) {
        const response = await fetch(url, { method: "POST", headers: { role: "ADMIN" } });
        assert.equal(response.status, i < 2 ? 201 : 429);
        if (i === 2) {
            assert.equal(response.headers.get("retry-after"), "17");
            assert.equal((await response.json()).error.execution, "rejected");
        }
    }
    assert.equal(effects, 2);
    count = 0;
    calls = [];
    await fetch(url + "/id", {
        method: "PATCH",
        headers: { role: "ADMIN", "content-type": "application/json" },
        body: JSON.stringify({ status: "PUBLICADO" }),
    });
    assert.deepEqual(
        calls.map((c) => c.classes[0]),
        ["conteudo", "publicacao"]
    );
});
