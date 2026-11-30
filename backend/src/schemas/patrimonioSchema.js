import { SituacaoPatrimonio, StatusPublicacao, StatusVisitacao } from "../config/prismaTypes.js";
import { z } from "zod";
import { regiaoSlugSchema } from "./regiaoSchema.js";

const optionalText = (max, message) => z.string().trim().min(1, message).max(max).optional();

const localizacaoFieldsSchema = z.strictObject({
    endereco: z.string().trim().min(1, "Informe o endereço.").max(250),
    numero: optionalText(30, "Informe um número válido."),
    complemento: optionalText(150, "Informe um complemento válido."),
    bairro: z.string().trim().min(1, "Informe o bairro.").max(100),
    cidade: z.string().trim().min(1, "Informe a cidade.").max(100).default("Guarulhos"),
    uf: z
        .string()
        .trim()
        .length(2, "A UF deve conter 2 caracteres.")
        .transform((uf) => uf.toUpperCase())
        .default("SP"),
    cep: z
        .string()
        .trim()
        .regex(/^\d{5}-?\d{3}$/, "Informe um CEP válido.")
        .transform((cep) => cep.replace(/^(\d{5})-?(\d{3})$/, "$1-$2"))
        .optional(),
    latitude: z
        .number()
        .min(-90, "A latitude mínima é -90.")
        .max(90, "A latitude máxima é 90.")
        .optional(),
    longitude: z
        .number()
        .min(-180, "A longitude mínima é -180.")
        .max(180, "A longitude máxima é 180.")
        .optional(),
});

export const localizacaoSchema = localizacaoFieldsSchema.superRefine((localizacao, context) => {
    const hasLatitude = localizacao.latitude !== undefined;
    const hasLongitude = localizacao.longitude !== undefined;

    if (hasLatitude !== hasLongitude) {
        context.addIssue({
            code: "custom",
            path: hasLatitude ? ["longitude"] : ["latitude"],
            message: "Informe latitude e longitude juntas.",
        });
    }
});

const createPatrimonioFieldsSchema = z.strictObject({
    raioProtecaoEntornoMetros: z
        .number()
        .positive()
        .max(999999999.999)
        .refine((value) => {
            const [mantissa, exponent = "0"] = String(value).toLowerCase().split("e");
            return (mantissa.split(".")[1]?.length ?? 0) - Number(exponent) <= 3;
        }, "Informe no máximo 3 casas decimais para o raio em metros.")
        .nullable()
        .optional(),
    regiaoId: z.uuid().nullable().optional(),
    numeroExibicao: z.number().int().min(1).max(2147483647).nullable().optional(),
    ordemExibicao: z.number().int().min(0).max(2147483647).nullable().optional(),
    nome: z.string().trim().min(1, "Informe o nome.").max(200),
    descricao: z.string().trim().min(1, "Informe a descrição."),
    descricaoResumida: z.string().trim().min(1, "Informe a descrição resumida.").max(500),
    categoriaId: z.uuid("Informe uma categoria válida."),
    historia: z.string().trim().min(1, "Informe uma história válida.").optional(),
    importanciaCultural: z
        .string()
        .trim()
        .min(1, "Informe uma importância cultural válida.")
        .optional(),
    categoriasAdicionais: z
        .array(z.uuid("Informe categorias adicionais válidas."))
        .max(6, "Informe no máximo 6 categorias adicionais.")
        .optional(),
    situacao: z.enum(Object.values(SituacaoPatrimonio)).default(SituacaoPatrimonio.NAO_INFORMADO),
    statusVisitacao: z.enum(Object.values(StatusVisitacao)).default(StatusVisitacao.NAO_INFORMADO),
    motivoRestricao: optionalText(2000, "Informe um motivo válido.").nullable(),
    previsaoReabertura: z.iso
        .date("Informe uma data real no formato YYYY-MM-DD.")
        .refine((value) => !value.startsWith("0000-"), "Informe um ano entre 0001 e 9999.")
        .nullable()
        .optional(),
    localizacao: localizacaoSchema.optional(),
});

export const createPatrimonioSchema = createPatrimonioFieldsSchema.superRefine((dados, context) => {
    const adicionais = dados.categoriasAdicionais ?? [];

    if (new Set(adicionais).size !== adicionais.length) {
        context.addIssue({
            code: "custom",
            path: ["categoriasAdicionais"],
            message: "Não repita categorias adicionais.",
        });
    }

    if (adicionais.includes(dados.categoriaId)) {
        context.addIssue({
            code: "custom",
            path: ["categoriasAdicionais"],
            message: "A categoria principal não deve estar entre as adicionais.",
        });
    }
});

const queryText = (max, message) => z.string().trim().min(1, message).max(max).optional();

export const listPatrimoniosQuerySchema = z.strictObject({
    regiao: regiaoSlugSchema.optional(),
    numeroExibicao: z
        .string()
        .regex(/^[1-9]\d*$/)
        .transform(Number)
        .pipe(z.number().int().min(1).max(2147483647))
        .optional(),
    busca: queryText(200, "Informe um termo de busca válido."),
    categoria: queryText(100, "Informe uma categoria válida."),
    situacao: z.enum(Object.values(SituacaoPatrimonio)).optional(),
    bairro: queryText(100, "Informe um bairro válido."),
    pagina: z.coerce.number().int().min(1).default(1),
    limite: z.coerce.number().int().min(1).max(100).default(20),
});

export const patrimonioSlugParamsSchema = z.strictObject({
    slug: z
        .string()
        .trim()
        .min(1)
        .max(220)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Informe um slug válido."),
});

export const adminListPatrimoniosQuerySchema = listPatrimoniosQuerySchema.extend({
    status: z.enum(Object.values(StatusPublicacao)).optional(),
});

export const patrimonioIdParamsSchema = z.strictObject({ id: z.uuid() });

const nonEmpty = (data) => Object.keys(data).length > 0;
export const detalhesSchema = z.array(z.strictObject({
    id: z.uuid().optional(),
    titulo: z.string().trim().min(1, "Informe o título da seção.").max(200),
    texto: z.string().trim().min(1, "Informe o texto da seção.").max(20000),
    icone: z.string().min(1).max(64).nullable().optional(),
})).max(40, "Informe no máximo 40 seções personalizadas.").superRefine((itens, context) => {
    if (Buffer.byteLength(JSON.stringify(itens), "utf8") > 80000)
        context.addIssue({ code: "custom", message: "As seções personalizadas excedem o limite conjunto de 80 KB." });
    const ids = itens.flatMap((item) => item.id ? [item.id] : []);
    if (new Set(ids).size !== ids.length)
        context.addIssue({ code: "custom", message: "Não repita IDs de seções." });
});
export const updatePatrimonioSchema = createPatrimonioFieldsSchema
    .partial()
    .extend({
        historia: createPatrimonioFieldsSchema.shape.historia.nullable(),
        importanciaCultural: createPatrimonioFieldsSchema.shape.importanciaCultural.nullable(),
        detalhes: detalhesSchema.optional(),
        detalhesVersao: z.string().regex(/^[a-f0-9]{64}$/).optional(),
        situacao: z.enum(Object.values(SituacaoPatrimonio)).optional(),
        statusVisitacao: z.enum(Object.values(StatusVisitacao)).optional(),
        localizacao: localizacaoFieldsSchema
            .partial()
            .extend({
                cidade: localizacaoFieldsSchema.shape.cidade.removeDefault().optional(),
                uf: localizacaoFieldsSchema.shape.uf.removeDefault().optional(),
                // Somente no update: null limpa as coordenadas (endereço alterado com a
                // geocodificação desligada). A faixa -90..90 / -180..180 continua valendo
                // para números. No cadastro (localizacaoSchema) null segue proibido.
                latitude: localizacaoFieldsSchema.shape.latitude.nullable(),
                longitude: localizacaoFieldsSchema.shape.longitude.nullable(),
            })
            .refine(nonEmpty, "Informe algum campo da localização.")
            .optional(),
    })
    .refine(nonEmpty, "Informe algum campo para atualizar.")
    .superRefine((dados, context) => {
        if (dados.detalhes !== undefined && dados.detalhesVersao === undefined)
            context.addIssue({ code: "custom", path: ["detalhesVersao"], message: "Informe a versão dos acordeões carregada pelo editor." });
        if (dados.detalhesVersao !== undefined && dados.detalhes === undefined &&
            dados.historia === undefined && dados.importanciaCultural === undefined)
            context.addIssue({ code: "custom", path: ["detalhesVersao"], message: "Envie a versão junto com o conteúdo dos acordeões." });
        if (
            dados.categoriasAdicionais &&
            new Set(dados.categoriasAdicionais).size !== dados.categoriasAdicionais.length
        ) {
            context.addIssue({
                code: "custom",
                path: ["categoriasAdicionais"],
                message: "Não repita categorias adicionais.",
            });
        }
        if (dados.categoriasAdicionais?.includes(dados.categoriaId)) {
            context.addIssue({
                code: "custom",
                path: ["categoriasAdicionais"],
                message: "A categoria principal não deve estar entre as adicionais.",
            });
        }
    });

export const statusPatrimonioSchema = z.strictObject({}).optional();
