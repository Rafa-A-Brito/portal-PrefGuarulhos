import { createHash } from "node:crypto";
import { contextoRecibo } from "../utils/transacaoRecibo.js";
import { limitesAdministrativos as config } from "../config/limitesAdministrativos.js";
import ConflictError from "../errors/ConflictError.js";

export function canonico(value) {
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map(canonico);
    if (value && typeof value === "object")
        return Object.fromEntries(
            Object.keys(value)
                .sort()
                .map((k) => [k, canonico(value[k])])
        );
    return value;
}
export const conflitoRecibo = () =>
    Object.assign(
        new ConflictError(
            "Chave de envio já utilizada com outros dados ou prazo expirado. Confira o resultado antes de iniciar outro envio."
        ),
        { code: "IDEMPOTENCY_CONFLICT" }
    );

export async function executarComRecibo(
    db,
    { usuario, operacao, chave, hash },
    executar,
    c = config
) {
    const id = createHash("sha256")
        .update(JSON.stringify([usuario, operacao, chave]))
        .digest("hex");
    const context = { sequence: 0, aposCommit: [] };
    let replay = false,
        callbackCompleted = false;
    try {
        const result = await db.$transaction(
            async (tx) => {
                context.tx = tx;
                await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${"recibo:" + id}, 0))`;
                const [clock] = await tx.$queryRaw`SELECT clock_timestamp() AS now`;
                const created = Number(chave.split(".")[0]);
                if (
                    created > +clock.now + 60000 ||
                    created < +clock.now - c.SEC_RECIBO_HORAS * 3600000
                )
                    throw conflitoRecibo();
                const [stored] =
                    await tx.$queryRaw`SELECT conteudo_hash, resposta, status FROM recibos_administrativos WHERE chave = ${id}`;
                if (stored) {
                    if (stored.conteudo_hash !== hash) throw conflitoRecibo();
                    replay = true;
                    return { body: stored.resposta, status: stored.status };
                }
                const response = await contextoRecibo.run(context, executar);
                const body = JSON.stringify(response.body);
                const expires = new Date(created + c.SEC_RECIBO_HORAS * 3600000);
                await tx.$executeRaw`INSERT INTO recibos_administrativos (chave, conteudo_hash, resposta, status, expira_em)
                VALUES (${id}, ${hash}, ${body}::jsonb, ${response.status}, ${expires})`;
                callbackCompleted = true;
                return response;
            },
            { maxWait: 3000, timeout: 20000 }
        );
        for (const cleanup of context.aposCommit) await cleanup();
        return { ...result, replay };
    } catch (error) {
        // O COMMIT pode ter sido confirmado sem a conexão receber a confirmação.
        if (callbackCompleted) error.resultadoIncerto = true;
        throw error;
    }
}
