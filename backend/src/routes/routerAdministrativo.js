import { Router } from "express";
import { quotaAdministrativa, quotaStatus } from "../middlewares/quotaAdministrativa.js";
import { reciboAdministrativo } from "../middlewares/reciboAdministrativo.js";

// Toda escrita registrada neste router recebe admissão, incluindo aliases e ordem.
export default function routerAdministrativo(grupo = "conteudo") {
    const router = Router();
    for (const method of ["post", "patch", "put", "delete"]) {
        const register = router[method].bind(router);
        router[method] = (path, ...handlers) => {
            const classe =
                grupo === "contas"
                    ? "contas"
                    : method === "delete"
                      ? "exclusao"
                      : /\/(publicar|arquivar)$/.test(path)
                        ? "publicacao"
                        : "conteudo";
            const pos = handlers.findLastIndex((h) => h.perfisAutorizados) + 1;
            handlers.splice(pos, 0, quotaAdministrativa(classe));
            const controller = handlers.pop();
            if (classe === "conteudo") handlers.push(quotaStatus);
            handlers.push(reciboAdministrativo(controller));
            return register(path, ...handlers);
        };
    }
    return router;
}
