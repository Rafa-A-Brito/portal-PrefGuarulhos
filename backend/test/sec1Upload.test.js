import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { Readable } from "node:stream";
import multipart from "../src/middlewares/multipart.js";

test("upload chunked reserva teto antes de ler bytes, calcula hash real e limpa excesso", async (t) => {
    const root = fileURLToPath(new URL("../../.cache/sec_1/uploads/", import.meta.url));
    await mkdir(root, { recursive: true });
    const dir = await mkdtemp(path.join(root, "upload-"));
    t.after(async () => {
        const relative = path.relative(root, dir);
        assert.ok(relative && !relative.startsWith("..") && !path.isAbsolute(relative));
        await rm(dir, { recursive: true, force: true });
    });
    const reservations = [],
        releases = [];
    const app = express();
    app.use((req, _res, next) => {
        req.user = { id: "a" };
        req.quotaAdministrativa = {
            admitir: async () => {},
            reservarUpload: async (id, bytes) => {
                reservations.push({ id, bytes, length: req.headers["content-length"] });
                return { id, token: "lease" };
            },
            liberarUpload: async (lease) => releases.push(lease),
        };
        next();
    });
    app.post(
        "/",
        multipart({
            maxFileSize: 5,
            overhead: 1024,
            selecionar: () => ({
                raiz: dir,
                pasta: dir,
                ext: ".txt",
                mime: "text/plain",
                limite: 5,
                url: "/fixture",
            }),
            validar: async () => {},
        }),
        async (req, res) => {
            const bytes = await readFile(req.file.path);
            assert.equal(req.file.sha256, createHash("sha256").update(bytes).digest("hex"));
            res.json({ sha256: req.file.sha256 });
        }
    );
    app.use((error, _req, res, _next) =>
        res.status(error.statusCode || 500).json({ message: error.message })
    );
    const server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const send = (text) =>
        fetch(`http://127.0.0.1:${server.address().port}`, {
            method: "POST",
            headers: { "content-type": "multipart/form-data; boundary=sec1" },
            duplex: "half",
            body: Readable.from([
                `--sec1\r\nContent-Disposition: form-data; name="arquivo"; filename="a.txt"\r\nContent-Type: text/plain\r\n\r\n`,
                text,
                "\r\n--sec1--\r\n",
            ]),
        });
    assert.equal((await send("hello")).status, 200);
    const before = await readdir(dir);
    assert.equal((await send("excedeu")).status, 413);
    assert.deepEqual(await readdir(dir), before);
    assert.deepEqual(
        reservations.map((r) => [r.bytes, r.length]),
        [
            [1029, undefined],
            [1029, undefined],
        ]
    );
    assert.equal(releases.length, 2);
});
