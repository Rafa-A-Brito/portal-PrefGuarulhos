import env from "../config/env.js";
import ForbiddenError from "../errors/ForbiddenError.js";
import { criarQuotasAdministrativas } from "../services/quotaAdministrativaService.js";

// Demonstração explicitamente sem PostgreSQL; nunca evidência de persistência.
export const quotasAdministrativas = env.MOCK_DATA
    ? null
    : criarQuotasAdministrativas((await import("../config/prisma.js")).prismaRaiz);
export function quotaAdministrativa(classe) {
    const middleware = async (req, res, next) => {
        if (!req.user) throw new ForbiddenError();
        if (
            classe === "conteudo" &&
            /\/admin\/(exposicoes|novidades)$/i.test(req.baseUrl) &&
            ["PUBLICADO", "ARQUIVADO"].includes(req.body?.status) &&
            req.user.role !== "ADMIN"
        )
            throw new ForbiddenError();
        res.setHeader("X-Operation-Class", classe);
        await quotasAdministrativas?.admitir(req.user.id, [classe]);
        req.quotaAdministrativa = quotasAdministrativas;
        next();
    };
    middleware.classeQuota = classe;
    return middleware;
}
export async function quotaStatus(req, res, next) {
    if (req.body?.status && (req.method !== "POST" || req.body.status !== "RASCUNHO")) {
        if (req.body.status !== "RASCUNHO" && req.user.role !== "ADMIN") throw new ForbiddenError();
        res.setHeader("X-Operation-Class", "publicacao");
        await quotasAdministrativas?.admitir(req.user.id, ["publicacao"]);
    }
    next();
}
export async function quotaSenha(req, _res, next) {
    if (quotasAdministrativas) {
        req.tentativaSenha = await quotasAdministrativas.iniciarSenha(req.user.id, req.sessionId);
    }
    next();
}
