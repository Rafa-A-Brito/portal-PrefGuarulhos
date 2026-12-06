import { z } from "zod";

const inteiro = (valor, max = 10000000000) =>
    z.coerce.number().int().min(1).max(max).default(valor);
export function lerLimitesAdministrativos(source = process.env) {
    const parsed = z
        .object({
            SEC_CONTEUDO_MINUTO: inteiro(60),
            SEC_CONTEUDO_HORA: inteiro(600),
            SEC_PUBLICACAO_MINUTO: inteiro(30),
            SEC_PUBLICACAO_HORA: inteiro(120),
            SEC_EXCLUSAO_MINUTO: inteiro(20),
            SEC_EXCLUSAO_DIA: inteiro(100),
            SEC_CONTAS_MINUTO: inteiro(10),
            SEC_CONTAS_HORA: inteiro(30),
            SEC_SENHA_MINUTO: inteiro(5),
            SEC_SENHA_HORA: inteiro(30),
            SEC_SENHA_FALHAS: inteiro(5, 100),
            SEC_SENHA_ESPERA: inteiro(30, 3600),
            SEC_SENHA_ESPERA_MAX: inteiro(900, 86400),
            SEC_UPLOAD_MINUTO: inteiro(10),
            SEC_UPLOAD_HORA: inteiro(100),
            SEC_UPLOAD_BYTES_HORA: inteiro(200 * 1024 * 1024),
            SEC_UPLOAD_GLOBAL_BYTES_HORA: inteiro(2 * 1024 * 1024 * 1024),
            SEC_UPLOAD_CONCORRENCIA: inteiro(2, 100),
            SEC_UPLOAD_GLOBAL_CONCORRENCIA: inteiro(8, 1000),
            SEC_UPLOAD_DISCO_LIVRE: inteiro(256 * 1024 * 1024),
            SEC_RECIBO_HORAS: inteiro(24, 168),
        })
        .safeParse(source);
    if (!parsed.success)
        throw new Error(
            `Limites administrativos inválidos: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`
        );
    const c = parsed.data;
    if (
        c.SEC_SENHA_ESPERA > c.SEC_SENHA_ESPERA_MAX ||
        c.SEC_UPLOAD_CONCORRENCIA > c.SEC_UPLOAD_GLOBAL_CONCORRENCIA ||
        c.SEC_UPLOAD_BYTES_HORA > c.SEC_UPLOAD_GLOBAL_BYTES_HORA
    )
        throw new Error("Limites administrativos incompatíveis.");
    return Object.freeze(c);
}
export const limitesAdministrativos = lerLimitesAdministrativos();
