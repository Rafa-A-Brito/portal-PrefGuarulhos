import { prazoRetryAfter } from "../utils/retryAfter.js";

const esperas = new Map(),
  pendentes = new Map(),
  listeners = new Set();
let sessaoAtiva = null;
const emitir = () => listeners.forEach((fn) => fn());
export const observarEscritas = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export function prazoEscrita(classe) {
  return esperas.get(classe) || 0;
}
export function segundosEscrita(classe) {
  return Math.max(0, Math.ceil((prazoEscrita(classe) - Date.now()) / 1000));
}
export function observarPrazo(classe, listener) {
  let timer;
  const update = () => {
    clearTimeout(timer);
    listener();
    if (segundosEscrita(classe)) timer = setTimeout(update, 1000);
  };
  const unsubscribe = observarEscritas(update);
  if (segundosEscrita(classe)) timer = setTimeout(update, 1000);
  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}
export function limparEscritas() {
  esperas.clear();
  pendentes.clear();
  sessaoAtiva = null;
  emitir();
}
if (typeof window !== "undefined")
  window.addEventListener("auth:session-ended", limparEscritas);

export function classeEscrita(config) {
  const url = config?.url || "",
    method = config?.method?.toLowerCase();
  if (
    !["post", "patch", "put", "delete"].includes(method) ||
    !/^\/?(?:admin(?:s|\/)|auth\/senha)/.test(url)
  )
    return null;
  if (/auth\/senha/.test(url)) return "senha";
  if (/^\/?admins(?:\/|$)/.test(url)) return "contas";
  if (method === "delete") return "exclusao";
  if (/\/(publicar|arquivar)$/.test(url)) return "publicacao";
  if (config.data instanceof FormData) return "upload";
  return "conteudo";
}
function erroLocal(config, code, message, status = 409) {
  return Object.assign(new Error(message), {
    config,
    code,
    response: {
      status,
      data: { message, error: { code, message, execution: "rejected" } },
      headers: {},
    },
  });
}
async function fingerprint(data) {
  const digest = async (value) =>
    Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", value)))
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
  const ordenar = (value) =>
    Array.isArray(value)
      ? value.map(ordenar)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.keys(value)
              .sort()
              .map((k) => [k, ordenar(value[k])]),
          )
        : value;
  let value = data;
  if (data instanceof FormData) {
    value = [];
    for (const [name, entry] of data.entries())
      value.push([
        name,
        entry instanceof Blob
          ? {
              name: entry.name,
              type: entry.type,
              size: entry.size,
              hash: await digest(await entry.arrayBuffer()),
            }
          : entry,
      ]);
    value.sort(([a], [b]) => a.localeCompare(b));
  } else if (typeof data === "string") {
    try {
      value = JSON.parse(data);
    } catch {
      /* Texto literal também é vinculado. */
    }
  }
  return digest(
    new TextEncoder().encode(JSON.stringify(ordenar(value ?? null))),
  );
}

export async function prepararEscrita(config, sessao) {
  const classe = classeEscrita(config);
  if (!classe || config.semCredenciais || !sessao?.token) return config;
  const scope = sessao.sessionId || sessao.token;
  if (sessaoAtiva !== scope) {
    limparEscritas();
    sessaoAtiva = scope;
  }
  const operation = `${scope}:${config.method}:${config.url}`;
  const until = prazoEscrita(classe);
  if (until > Date.now()) {
    const error = erroLocal(
      config,
      "ADMIN_RATE_LIMITED",
      "Aguarde antes de repetir esta operação.",
      429,
    );
    error.prazoEspera = until;
    throw error;
  }
  if (pendentes.has(operation))
    throw erroLocal(
      config,
      "WRITE_PENDING",
      "Este envio já está em andamento.",
    );
  const ticket = {};
  pendentes.set(operation, ticket);
  config.escrita = { classe, operation, ticket, scope };
  try {
    const precisaRecibo =
      config.method === "post" || config.data instanceof FormData;
    if (precisaRecibo) {
      const hash = await fingerprint(config.data);
      // A chave de storage usa somente digest; nunca persiste senha, token ou corpo.
      const storageKey =
        "sec1:" +
        (await fingerprint(
          `${sessao.user?.id || scope}:${config.method}:${config.url}`,
        ));
      let previous = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      if (previous && (previous.hash !== hash || previous.conflito)) {
        if (
          !window.confirm(
            "Há um envio anterior sem confirmação. Confira primeiro a lista e os arquivos: iniciar outro envio pode criar uma duplicata. Você já conferiu o resultado e deseja iniciar um novo envio com estes dados?",
          )
        )
          throw erroLocal(
            config,
            "WRITE_UNCERTAIN",
            "O envio anterior ainda precisa ser confirmado. Confira o resultado antes de enviar dados diferentes.",
          );
        previous = null;
      }
      const chave = previous?.chave || `${Date.now()}.${crypto.randomUUID()}`;
      sessionStorage.setItem(storageKey, JSON.stringify({ chave, hash }));
      config.headers["Idempotency-Key"] = chave;
      Object.assign(config.escrita, { storageKey, novo: !previous });
    }
    return config;
  } catch (error) {
    if (pendentes.get(operation) === ticket) pendentes.delete(operation);
    throw error;
  }
}

export function concluirEscrita(response, error) {
  const config = response?.config || error?.config,
    state = config?.escrita;
  if (!state) return;
  // Uma recusa local de duplo clique não libera a requisição original.
  if (pendentes.get(state.operation) === state.ticket)
    pendentes.delete(state.operation);
  if (state.scope !== sessaoAtiva) return;
  const status = response?.status || error?.response?.status;
  if (
    status === 409 &&
    state.storageKey &&
    error.response?.data?.error?.code === "IDEMPOTENCY_CONFLICT"
  ) {
    const previous = JSON.parse(
      sessionStorage.getItem(state.storageKey) || "null",
    );
    if (previous)
      sessionStorage.setItem(
        state.storageKey,
        JSON.stringify({ ...previous, conflito: true }),
      );
  }
  if (
    !error ||
    (status >= 400 && status < 500 && status !== 409 && status !== 429)
  ) {
    if (state.storageKey) sessionStorage.removeItem(state.storageKey);
  }
  if (status === 429) {
    if (state.novo && state.storageKey)
      sessionStorage.removeItem(state.storageKey);
    const headers = error.response.headers;
    const classe = headers?.["x-operation-class"] || state.classe;
    const until =
      error.prazoEspera ||
      prazoRetryAfter(String(headers?.["retry-after"] ?? "")) ||
      Date.now() + 60000;
    esperas.set(classe, Math.max(prazoEscrita(classe), until));
    error.prazoEspera = until;
    emitir();
  }
  if (error && (!status || status >= 500))
    error.resultadoIncerto =
      error.response?.data?.error?.execution !== "rejected";
}
