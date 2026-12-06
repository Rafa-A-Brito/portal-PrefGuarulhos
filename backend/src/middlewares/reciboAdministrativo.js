import env from "../config/env.js";
import BadRequestError from "../errors/BadRequestError.js";
import { executarComRecibo, canonico } from "../services/reciboAdministrativoService.js";
import { removerArquivoUpload } from "../utils/arquivoUpload.js";
const production = env.MOCK_DATA
    ? null
    : {
          db: (await import("../config/prisma.js")).prismaRaiz,
          digest: (await import("../config/authSecurity.js")).securityDigest,
      };

export function reciboAdministrativo(handler) {
    return async (req, res, next) => {
        const chave = req.get("Idempotency-Key");
        // Clientes legados mantêm o contrato; a garantia requer a chave.
        if (!chave || !production || (req.method !== "POST" && !req.file)) {
            try {
                return await handler(req, res, next);
            } finally {
                if (res.destroyed) req.liberarQuotaUpload?.();
            }
        }
        if (!/^\d{13}\.[0-9a-f-]{36}$/i.test(chave))
            throw new BadRequestError("Chave de envio inválida.");
        const file = req.file;
        const hash = production.digest(
            "recibo-conteudo",
            JSON.stringify(
                canonico({
                    body: req.body,
                    file: file
                        ? {
                              hash: file.sha256,
                              size: file.size,
                              name: file.originalname,
                              field: file.fieldname,
                              mime: file.mimetype,
                          }
                        : null,
                })
            )
        );
        // URL canônica remove barra final; aliases de imagem convergem na montagem.
        const caminho = req.route.path.replace(/:([a-zA-Z0-9_]+)/g, (_, name) =>
            encodeURIComponent(req.validatedParams?.[name] ?? req.params[name])
        );
        const operacao =
            `${req.method}:${req.baseUrl.toLowerCase()}${caminho.toLowerCase()}`.replace(/\/$/, "");
        const json = res.json,
            statusInicial = res.statusCode;
        try {
            const result = await executarComRecibo(
                production.db,
                { usuario: req.user.id, operacao, chave, hash },
                async () => {
                    let body;
                    res.json = (value) => {
                        body = value;
                        return res;
                    };
                    await handler(req, res, next);
                    if (!body || res.statusCode < 200 || res.statusCode >= 300)
                        throw new Error("Resposta de recibo inválida.");
                    return { body, status: res.statusCode };
                }
            );
            res.json = json;
            if (result.replay && file) await removerArquivoUpload(file.url);
            req.uploadPersistido = true;
            res.setHeader("Idempotency-Replayed", String(result.replay));
            return res.status(result.status).json(result.body);
        } catch (error) {
            res.json = json;
            res.statusCode = statusInicial;
            req.uploadPersistido = !!error.resultadoIncerto;
            if (error.resultadoIncerto) res.setHeader("X-Execution-State", "uncertain");
            throw error;
        } finally {
            if (res.destroyed) req.liberarQuotaUpload?.();
        }
    };
}
