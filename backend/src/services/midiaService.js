import path from "node:path";
import { uploadCompartilhado } from "../utils/quarentenaUpload.js";
import prisma from "../config/prisma.js";
import {
    imagensPrincipais,
    auditSnapshot,
    registrarAuditoria,
    AUDIT_ACTIONS as A,
    AUDIT_ENTITIES as E,
} from "../utils/auditoria.js";
import { URL_PREFIXO } from "../config/storage.js";
import BadRequestError from "../errors/BadRequestError.js";
import BaseError from "../errors/BaseError.js";
import ForbiddenError from "../errors/ForbiddenError.js";
import NotFoundError from "../errors/NotFoundError.js";
import { caminhoArquivoUpload } from "../utils/arquivoUpload.js";
import {
    TIPOS_DOCUMENTO,
    TIPOS_IMAGEM,
    apagarArquivoGerenciado,
    detectarMimeReal,
    lerCabecalho,
    limparUploadAposFalha,
    moverParaQuarentena,
    restaurarDaQuarentena,
    registrarPendenciaArquivo,
} from "../utils/arquivos.js";

async function exigirPatrimonio(client, id) {
    const patrimonio = await client.patrimonio.findUnique({
        where: { id },
        select: { id: true, status: true },
    });

    if (!patrimonio) {
        const erro = new NotFoundError("Patrimônio não encontrado.");
        erro.code = "PATRIMONIO_NOT_FOUND";
        throw erro;
    }

    return patrimonio;
}

// EDITOR só altera mídia de rascunho; ADMIN altera em qualquer status.
function exigirPermissao(status, user) {
    if (user.role !== "ADMIN" && (user.role !== "EDITOR" || status !== "RASCUNHO")) {
        throw new ForbiddenError("Editor pode alterar mídias somente de rascunhos.");
    }
}

export async function bloquearEAutorizar(transaction, patrimonioId, user, imagem = false) {
    await transaction.$queryRaw`SELECT id FROM patrimonio WHERE id = ${patrimonioId}::uuid FOR UPDATE`;
    const patrimonio = await exigirPatrimonio(transaction, patrimonioId);
    if (!imagem) exigirPermissao(patrimonio.status, user);
    else if (!["ADMIN", "EDITOR"].includes(user.role)) throw new ForbiddenError();
}

// Converte a URL pública em caminho de disco. URL externa devolve null, o que
// garante que a API nunca apague arquivo que não gerencia.

// Confere a assinatura do arquivo que o multer já gravou.
async function validarConteudo(arquivo, tiposPermitidos) {
    const mimeReal = detectarMimeReal(await lerCabecalho(arquivo.path));

    if (!mimeReal || !tiposPermitidos[mimeReal] || mimeReal !== arquivo.mimetype) {
        const erro = new BaseError(
            "O conteúdo do arquivo não corresponde a um formato suportado.",
            415
        );
        erro.code = "UNSUPPORTED_MEDIA_TYPE";
        throw erro;
    }

    return mimeReal;
}

// O nome do arquivo é um UUID gerado pela API, então basename descarta qualquer
// resto de caminho e a URL nunca expõe diretório do computador.
function urlPublica(tipo, arquivo) {
    return `${URL_PREFIXO[tipo]}/${path.basename(arquivo.path)}`;
}

async function exigirMidia(client, model, where, mensagem, codigo) {
    const midia = await client[model].findFirst({ where });
    if (!midia) {
        const erro = new NotFoundError(mensagem);
        erro.code = codigo;
        throw erro;
    }
    return midia;
}

// --- Imagens -------------------------------------------------------------

export async function createImagem(patrimonioId, metadados, arquivo, user) {
    if (!arquivo) throw new BadRequestError("Envie uma imagem no campo arquivo.");

    try {
        await exigirPatrimonio(prisma, patrimonioId);
        if (!["ADMIN", "EDITOR"].includes(user.role)) throw new ForbiddenError();
        await validarConteudo(arquivo, TIPOS_IMAGEM);

        return await prisma.$transaction(async (transaction) => {
            await bloquearEAutorizar(transaction, patrimonioId, user, true);
            // Desmarcar a principal anterior e marcar a nova na mesma transação
            // evita o estado intermediário com duas principais.
            const principaisSubstituidas = metadados.principal
                ? await imagensPrincipais(transaction, patrimonioId)
                : undefined;
            if (metadados.principal) {
                await transaction.patrimonioImagem.updateMany({
                    where: { patrimonioId, principal: true },
                    data: { principal: false },
                });
            }

            const created = await transaction.patrimonioImagem.create({
                data: { ...metadados, patrimonioId, url: urlPublica("imagem", arquivo) },
            });
            await registrarAuditoria(transaction, {
                userId: user.id,
                action: A.IMAGEM_CREATE,
                entity: E.IMAGEM,
                entityId: created.id,
                after: { ...created, principaisSubstituidas },
            });
            return created;
        });
    } catch (error) {
        // Se a gravação falhar, o arquivo recém-criado ficaria órfão no disco.
        await limparUploadAposFalha(arquivo.path, { origem: "criar_imagem", patrimonioId });
        throw error;
    }
}

export async function updateImagem(patrimonioId, imagemId, metadados, user) {
    await exigirPatrimonio(prisma, patrimonioId);
    if (!["ADMIN", "EDITOR"].includes(user.role)) throw new ForbiddenError();

    return prisma.$transaction(async (transaction) => {
        await bloquearEAutorizar(transaction, patrimonioId, user, true);
        // O filtro por patrimonioId garante que a mídia pertence ao patrimônio da URL.
        const before = auditSnapshot(
            E.IMAGEM,
            await exigirMidia(
                transaction,
                "patrimonioImagem",
                { id: imagemId, patrimonioId },
                "Imagem não encontrada.",
                "IMAGEM_NOT_FOUND"
            )
        );

        const principais =
            metadados.principal === true
                ? await imagensPrincipais(transaction, patrimonioId)
                : undefined;
        if (metadados.principal === true) {
            await transaction.patrimonioImagem.updateMany({
                where: { patrimonioId, principal: true, id: { not: imagemId } },
                data: { principal: false },
            });
        }

        const updated = await transaction.patrimonioImagem.update({
            where: { id: imagemId },
            data: metadados,
        });
        await registrarAuditoria(transaction, {
            userId: user.id,
            action: A.IMAGEM_UPDATE,
            entity: E.IMAGEM,
            entityId: imagemId,
            before: { ...before, principais },
            after: { ...updated, ...(principais && { principais: [imagemId] }) },
        });
        return updated;
    });
}

export async function deleteImagem(patrimonioId, imagemId, user) {
    if (user.role !== "ADMIN") throw new ForbiddenError();
    await exigirPatrimonio(prisma, patrimonioId);
    if (!["ADMIN", "EDITOR"].includes(user.role)) throw new ForbiddenError();

    return excluirMidiaComQuarentena(
        patrimonioId,
        imagemId,
        user,
        "patrimonioImagem",
        "Imagem não encontrada.",
        "IMAGEM_NOT_FOUND"
    );
}

// --- Documentos ----------------------------------------------------------

export async function createDocumento(patrimonioId, metadados, arquivo, user) {
    if (!arquivo) throw new BadRequestError("Envie um documento no campo arquivo.");

    try {
        const patrimonio = await exigirPatrimonio(prisma, patrimonioId);
        exigirPermissao(patrimonio.status, user);
        const mimeReal = await validarConteudo(arquivo, TIPOS_DOCUMENTO);

        return await prisma.$transaction(async (transaction) => {
            await bloquearEAutorizar(transaction, patrimonioId, user);
            const created = await transaction.patrimonioDocumento.create({
                data: {
                    ...metadados,
                    patrimonioId,
                    url: urlPublica("documento", arquivo),
                    mimeType: mimeReal,
                },
            });
            await registrarAuditoria(transaction, {
                userId: user.id,
                action: A.DOCUMENTO_CREATE,
                entity: E.DOCUMENTO,
                entityId: created.id,
                after: created,
            });
            return created;
        });
    } catch (error) {
        await limparUploadAposFalha(arquivo.path, { origem: "criar_documento", patrimonioId });
        throw error;
    }
}

export async function updateDocumento(patrimonioId, documentoId, metadados, user) {
    if (Object.hasOwn(metadados, "tipo"))
        throw new BadRequestError("O tipo da referencia nao pode ser alterado.");
    const patrimonio = await exigirPatrimonio(prisma, patrimonioId);
    exigirPermissao(patrimonio.status, user);

    return prisma.$transaction(async (transaction) => {
        await bloquearEAutorizar(transaction, patrimonioId, user);
        const before = auditSnapshot(
            E.DOCUMENTO,
            await exigirMidia(
                transaction,
                "patrimonioDocumento",
                { id: documentoId, patrimonioId },
                "Documento não encontrado.",
                "DOCUMENTO_NOT_FOUND"
            )
        );
        const updated = await transaction.patrimonioDocumento.update({
            where: { id: documentoId },
            data: metadados,
        });
        await registrarAuditoria(transaction, {
            userId: user.id,
            action: A.DOCUMENTO_UPDATE,
            entity: E.DOCUMENTO,
            entityId: documentoId,
            before,
            after: updated,
        });
        return updated;
    });
}

export async function deleteDocumento(patrimonioId, documentoId, user) {
    if (user.role !== "ADMIN") throw new ForbiddenError();
    const patrimonio = await exigirPatrimonio(prisma, patrimonioId);
    exigirPermissao(patrimonio.status, user);

    return excluirMidiaComQuarentena(
        patrimonioId,
        documentoId,
        user,
        "patrimonioDocumento",
        "Documento não encontrado.",
        "DOCUMENTO_NOT_FOUND"
    );
}

// Disco e banco não são atômicos. Restaura inclusive após falhas no commit.
// Limpeza definitiva da quarentena ocorre somente após confirmar a transação.
async function excluirMidiaComQuarentena(patrimonioId, midiaId, user, model, mensagem, codigo) {
    let arquivo, contexto, midia;
    try {
        midia = await prisma.$transaction(async (transaction) => {
            await bloquearEAutorizar(transaction, patrimonioId, user);
            const atual = await exigirMidia(
                transaction,
                model,
                { id: midiaId, patrimonioId },
                mensagem,
                codigo
            );
            const caminho = caminhoArquivoUpload(atual.url);
            contexto = { model, midiaId, patrimonioId, url: atual.url, caminhoOriginal: caminho };
            try {
                if (!(await uploadCompartilhado(transaction, atual.url)))
                    arquivo = await moverParaQuarentena(caminho);
            } catch (error) {
                registrarPendenciaArquivo(
                    "mover_quarentena",
                    { ...contexto, registroExcluido: false },
                    error
                );
                const erro = new BaseError(
                    "Não foi possível preparar a exclusão do arquivo da mídia.",
                    500
                );
                erro.code = "ARQUIVO_NAO_REMOVIDO";
                erro.cause = error;
                throw erro;
            }
            await transaction[model].delete({ where: { id: midiaId } });
            await registrarAuditoria(transaction, {
                userId: user.id,
                action: model === "patrimonioImagem" ? A.IMAGEM_DELETE : A.DOCUMENTO_DELETE,
                entity: model === "patrimonioImagem" ? E.IMAGEM : E.DOCUMENTO,
                entityId: midiaId,
                before: atual,
            });
            return atual;
        });
    } catch (error) {
        if (arquivo) {
            try {
                await restaurarDaQuarentena(arquivo);
            } catch (restauracaoError) {
                registrarPendenciaArquivo(
                    "restaurar_quarentena",
                    { ...contexto, caminhoQuarentena: arquivo.quarentena, registroExcluido: false },
                    restauracaoError
                );
            }
        }
        throw error;
    }

    if (arquivo) {
        try {
            await apagarArquivoGerenciado(arquivo.quarentena);
        } catch (error) {
            registrarPendenciaArquivo(
                "limpar_quarentena",
                { ...contexto, caminhoQuarentena: arquivo.quarentena, registroExcluido: true },
                error
            );
            return { ...midia, arquivoRemovido: false };
        }
    }
    // Arquivo ausente ou URL externa não impede a exclusão do registro.
    return { ...midia, arquivoRemovido: true };
}
