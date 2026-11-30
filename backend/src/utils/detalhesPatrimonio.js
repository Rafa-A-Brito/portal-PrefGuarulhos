import { createHash, randomUUID } from "node:crypto";
import BadRequestError from "../errors/BadRequestError.js";
import ConflictError from "../errors/ConflictError.js";

export const iconesDetalhes = [
    "historia", "tempo", "arquitetura", "importancia", "gente", "ensino", "natureza",
    "tradicao", "fe", "musica", "processo", "alerta", "hoje",
];

// A ordem faz parte do conteúdo. Não depende do relógio nem de uma coluna nova.
export function versaoDetalhes(patrimonio) {
    const detalhes = [...(patrimonio.detalhes ?? [])]
        .sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id))
        .map(({ id, titulo, texto, icone, ordem }) => ({ id, titulo, texto, icone: icone ?? null, ordem }));
    return createHash("sha256").update(JSON.stringify({
        historia: patrimonio.historia ?? null,
        importanciaCultural: patrimonio.importanciaCultural ?? null,
        detalhes,
    })).digest("hex");
}

export function prepararDetalhes(current, data) {
    if (data.detalhes !== undefined && !data.detalhesVersao)
        throw new BadRequestError("Recarregue os acordeões antes de salvar: versão obrigatória.");
    if (data.detalhesVersao !== undefined && data.detalhesVersao !== versaoDetalhes(current)) {
        const error = new ConflictError("Os acordeões foram alterados por outra edição. Suas alterações locais foram mantidas. Reabra o editor para conferir a versão atual antes de salvar.");
        error.code = "DETALHES_CONFLICT";
        throw error;
    }
    if (data.detalhes === undefined) return undefined;
    const existentes = new Map((current.detalhes ?? []).map((item) => [item.id, item]));
    return data.detalhes.map((item, ordem) => {
        const anterior = item.id ? existentes.get(item.id) : null;
        if (item.id && !anterior)
            throw new BadRequestError("Seção não pertence a este patrimônio. Recarregue o editor.");
        const icone = item.icone ?? null;
        if (icone !== null && !iconesDetalhes.includes(icone) && anterior?.icone !== icone)
            throw new BadRequestError("Escolha um ícone disponível ou preserve o ícone original da seção.");
        return { id: item.id ?? randomUUID(), titulo: item.titulo, texto: item.texto, icone, ordem };
    });
}
