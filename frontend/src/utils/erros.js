/**
 * Utilitários do modal de erro (ErroModal).
 *
 * - ErroApp: erro "nosso" (validação, geocodificação, arquivo...), com um
 *   código próprio e uma mensagem segura para mostrar ao usuário.
 * - sanitizar: tira de um texto técnico o que nunca pode aparecer numa
 *   tela nem num print (tokens, senhas, chaves, query strings).
 * - normalizarErro: transforma QUALQUER coisa lançada (axios, Error,
 *   string...) num objeto padrão que o ErroModal sabe mostrar.
 *
 * Regra de ouro: a MENSAGEM é genérica e amigável (vai para o usuário); os
 * dados técnicos (código, origem, status, referência) servem para o dev
 * achar o problema a partir de um print.
 */

export class ErroApp extends Error {
  constructor(codigo, mensagemUsuario, detalhe = "") {
    super(detalhe || mensagemUsuario);
    this.name = "ErroApp";
    this.codigo = codigo;
    this.mensagemUsuario = mensagemUsuario;
  }
}

export function sanitizar(texto) {
  return String(texto ?? "")
    .replace(/Bearer\s+[\w.~+/=-]+/gi, "Bearer ***")
    .replace(
      /(senha|password|token|authorization|api[-_ ]?key)(["']?\s*[:=]\s*["']?)[^\s,"'&}]+/gi,
      "$1$2***",
    )
    .replace(/\?[^\s"')]+/g, "?…")
    .slice(0, 300);
}

export const MENSAGENS_HTTP = {
  400: "Os dados enviados não foram aceitos. Confira o formulário e tente novamente.",
  401: "Sua sessão expirou ou o acesso não foi reconhecido. Entre novamente.",
  403: "Sua conta não tem permissão para realizar esta ação.",
  404: "Não encontramos o que você procurava.",
  409: "Esses dados entram em conflito com algo que já existe.",
  413: "O arquivo enviado é grande demais.",
  415: "O formato ou o conteúdo do arquivo não foi aceito. Confira o arquivo e tente novamente.",
  429: "Muitas tentativas em pouco tempo. Aguarde um instante e tente de novo.",
};

const MENSAGEM_PADRAO =
  "Algo não saiu como esperado. Tente novamente em instantes.";

function gerarReferencia() {
  const tempo = Date.now().toString(36).slice(-4).toUpperCase();
  const sorte = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `E-${tempo}${sorte}`;
}

export function normalizarErro(
  err,
  { origem = "não informada", mensagem } = {},
) {
  const status = err?.response?.status ?? null;

  let codigo = "ERR-APP";
  let msgUsuario = MENSAGEM_PADRAO;
  let podeSerSubstituida = true;

  if (err?.prazoEspera) {
    codigo = "ERR-HTTP-429";
    const segundos = Math.max(1, Math.ceil((err.prazoEspera - Date.now()) / 1000));
    msgUsuario = `Limite desta operação atingido. Aguarde ${segundos < 60 ? `${segundos} segundos` : `${Math.ceil(segundos / 60)} minutos`} antes de tentar novamente. Os dados foram mantidos.`;
    podeSerSubstituida = false;
  } else if (err?.resultadoIncerto || err?.code === "WRITE_UNCERTAIN") {
    codigo = "ERR-RESULTADO-INCERTO";
    msgUsuario = "Não foi possível confirmar o resultado. Confira a lista antes de repetir. Para repetir o mesmo envio, mantenha os dados e o arquivo; nenhum reenvio será automático.";
    podeSerSubstituida = false;
  } else if (err?.code === "WRITE_PENDING") {
    codigo = "ERR-ENVIO-PENDENTE";
    msgUsuario = "Este envio já está em andamento. Aguarde a resposta.";
    podeSerSubstituida = false;
  } else if (err instanceof ErroApp) {
    codigo = err.codigo;
    msgUsuario = err.mensagemUsuario;
    podeSerSubstituida = false;
  } else if (err?.code === "AUTH_REFRESH_UNCERTAIN") {
    codigo = "ERR-RENOVACAO";
    msgUsuario =
      "Não foi possível confirmar a renovação. Saia e entre novamente para continuar.";
    podeSerSubstituida = false;
  } else if (err?.code === "ECONNABORTED") {
    codigo = "ERR-TIMEOUT";
    msgUsuario = "O servidor demorou demais para responder. Tente novamente.";
    podeSerSubstituida = false;
  } else if (err?.request && !err?.response) {
    codigo = "ERR-REDE";
    msgUsuario =
      "Não foi possível falar com o servidor. Confira sua conexão e tente novamente.";
    podeSerSubstituida = false;
  } else if (status) {
    codigo = `ERR-HTTP-${status}`;
    if (MENSAGENS_HTTP[status]) {
      msgUsuario = MENSAGENS_HTTP[status];
      podeSerSubstituida = false;
    } else if (status >= 500) {
      msgUsuario =
        "O servidor encontrou um problema. Tente novamente em instantes.";
    }
  }

  if (mensagem && podeSerSubstituida) msgUsuario = mensagem;

  const bruto =
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.response?.data?.erro ||
    err?.message ||
    String(err ?? "");

  return {
    id: gerarReferencia(),
    codigo,
    mensagem: msgUsuario,
    origem,
    status,
    quando: new Date().toISOString(),
    detalhe: sanitizar(bruto),
  };
}
