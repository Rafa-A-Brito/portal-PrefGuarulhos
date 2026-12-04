import assert from "node:assert/strict";
import app from "../../src/app.js";
import prisma from "../../src/config/prisma.js";
import { criarControleConta, loginAccounts } from "../../src/services/loginAccountService.js";

// Relógio exclusivo deste processo de teste, preservado após reiniciar a fixture.
let agora = Number(process.env.TEST_LOGIN_CLOCK);
assert.ok(Number.isSafeInteger(agora) && agora > 0);
Object.assign(loginAccounts, criarControleConta({ clock: () => new Date(agora) }));
const server = app.listen(0, "127.0.0.1", () => process.send({ port: server.address().port }));
process.on("message", message => {
    if (message === "stop") server.close(async () => { await prisma.$disconnect(); process.exit(0); });
    else {
        assert.ok(Number.isSafeInteger(message.agora) && message.agora >= agora);
        agora = message.agora;
        process.send({ agora });
    }
});
