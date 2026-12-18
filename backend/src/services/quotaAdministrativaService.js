import { randomUUID } from "node:crypto";
import { limitesAdministrativos as config } from "../config/limitesAdministrativos.js";
import BaseError from "../errors/BaseError.js";

export function erroQuota(retryAfter, classe) {
    return Object.assign(
        new BaseError("Limite desta operação atingido. Aguarde antes de tentar novamente.", 429),
        {
            code: "ADMIN_RATE_LIMITED",
            retryAfter: Math.max(1, Math.ceil(retryAfter)),
            classe,
            execution: "rejected",
        }
    );
}
export const quotaIndisponivel = () =>
    Object.assign(
        new BaseError("Proteção de escrita indisponível. Tente novamente mais tarde.", 503),
        { code: "QUOTA_UNAVAILABLE", execution: "rejected" }
    );

export function criarQuotasAdministrativas(db, c = config) {
    const regras = {
        conteudo: [
            [60, c.SEC_CONTEUDO_MINUTO],
            [3600, c.SEC_CONTEUDO_HORA],
        ],
        publicacao: [
            [60, c.SEC_PUBLICACAO_MINUTO],
            [3600, c.SEC_PUBLICACAO_HORA],
        ],
        exclusao: [
            [60, c.SEC_EXCLUSAO_MINUTO],
            [86400, c.SEC_EXCLUSAO_DIA],
        ],
        contas: [
            [60, c.SEC_CONTAS_MINUTO],
            [3600, c.SEC_CONTAS_HORA],
        ],
        senha: [
            [60, c.SEC_SENHA_MINUTO],
            [3600, c.SEC_SENHA_HORA],
        ],
        upload: [
            [60, c.SEC_UPLOAD_MINUTO],
            [3600, c.SEC_UPLOAD_HORA],
        ],
    };
    async function alterar(keys, fn) {
        try {
            return await db.$transaction(
                async (tx) => {
                    const estados = {};
                    for (const key of [...keys].sort()) {
                        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${"sec1:" + key}, 0))`;
                    }
                    const [clock] = await tx.$queryRaw`SELECT clock_timestamp() AS now`;
                    const now = +clock.now;
                    for (const key of keys) {
                        const rows =
                            await tx.$queryRaw`SELECT estado FROM quotas_administrativas WHERE chave = ${key}`;
                        estados[key] = rows[0]?.estado ?? {};
                    }
                    const result = fn(estados, now);
                    for (const key of keys) {
                        const state = JSON.stringify(estados[key]);
                        await tx.$executeRaw`INSERT INTO quotas_administrativas (chave, estado, expira_em)
                        VALUES (${key}, ${state}::jsonb, clock_timestamp() + interval '2 days')
                        ON CONFLICT (chave) DO UPDATE SET estado = EXCLUDED.estado, expira_em = EXCLUDED.expira_em`;
                    }
                    return result;
                },
                { maxWait: 3000, timeout: 5000 }
            );
        } catch (error) {
            if (error instanceof BaseError) throw error;
            throw quotaIndisponivel();
        }
    }
    function consumir(state, classe, now, regrasDaClasse, custo = 1) {
        const windows = state[classe] ?? [];
        const next = regrasDaClasse.map(([seconds, max], i) => {
            const w =
                windows[i]?.until > now ? windows[i] : { count: 0, until: now + seconds * 1000 };
            return { ...w, max };
        });
        const blocked = next.filter((w) => w.count + custo > w.max);
        if (blocked.length)
            throw erroQuota(Math.max(...blocked.map((w) => (w.until - now) / 1000)), classe);
        state[classe] = next.map(({ count, until }) => ({ count: count + custo, until }));
    }
    const usuario = (id) => `usuario:${id}`;
    function limparLeases(state, now) {
        state.leases = (state.leases ?? []).filter((l) => l.until > now);
    }
    return {
        admitir(id, classes) {
            return alterar([usuario(id)], (states, now) => {
                for (const classe of [...new Set(classes)]) {
                    if (!regras[classe]) throw new Error("Classe de escrita não cadastrada.");
                    consumir(states[usuario(id)], classe, now, regras[classe]);
                }
            });
        },
        reservarUpload(id, bytes) {
            const keys = [usuario(id), "upload:global"],
                token = randomUUID();
            return alterar(keys, (states, now) => {
                keys.forEach((key, i) => {
                    const s = states[key];
                    limparLeases(s, now);
                    const max = i ? c.SEC_UPLOAD_GLOBAL_CONCORRENCIA : c.SEC_UPLOAD_CONCORRENCIA;
                    if (s.leases.length >= max)
                        throw erroQuota(
                            (Math.min(...s.leases.map((l) => l.until)) - now) / 1000,
                            "upload"
                        );
                    consumir(
                        s,
                        "bytes",
                        now,
                        [[3600, i ? c.SEC_UPLOAD_GLOBAL_BYTES_HORA : c.SEC_UPLOAD_BYTES_HORA]],
                        bytes
                    );
                    s.leases.push({ token, until: now + 180000 });
                });
                return { id, token };
            });
        },
        liberarUpload({ id, token }) {
            return alterar([usuario(id), "upload:global"], (states) => {
                for (const s of Object.values(states))
                    s.leases = (s.leases ?? []).filter((l) => l.token !== token);
            });
        },
        iniciarSenha(id, sessionId) {
            return alterar([usuario(id)], (states, now) => {
                const s = states[usuario(id)];
                s.senhas = Object.fromEntries(
                    Object.entries(s.senhas ?? {}).filter(([, v]) => v.until > now)
                );
                const keys = ["conta", sessionId];
                const ticket = { id, keys, revision: {}, generation: {}, token: randomUUID() };
                for (const key of keys) {
                    const v = s.senhas[key] ?? {
                        revision: 0,
                        cleared: 0,
                        generation: randomUUID(),
                    };
                    if (v.blocked > now || v.busyUntil > now)
                        throw erroQuota(
                            (Math.max(v.blocked || 0, v.busyUntil || 0) - now) / 1000,
                            "senha"
                        );
                    ticket.revision[key] = v.revision;
                    ticket.generation[key] = v.generation;
                    s.senhas[key] = {
                        ...v,
                        token: ticket.token,
                        busyUntil: now + 60000,
                        until: now + 86400000,
                    };
                }
                return ticket;
            });
        },
        concluirSenha(ticket, correta) {
            return alterar([usuario(ticket.id)], (states, now) => {
                let retry = 0;
                for (const key of ticket.keys) {
                    const v = states[usuario(ticket.id)].senhas?.[key];
                    if (!v || v.generation !== ticket.generation[key]) continue;
                    if (correta) v.cleared = Math.max(v.cleared, ticket.revision[key]);
                    else v.revision++;
                    const failures = v.revision - v.cleared;
                    if (!correta && failures >= c.SEC_SENHA_FALHAS)
                        v.blocked =
                            now +
                            Math.min(
                                c.SEC_SENHA_ESPERA_MAX,
                                c.SEC_SENHA_ESPERA *
                                    2 ** Math.min(30, failures - c.SEC_SENHA_FALHAS)
                            ) *
                                1000;
                    if (correta && failures < c.SEC_SENHA_FALHAS) v.blocked = 0;
                    if (v.token === ticket.token) v.busyUntil = 0;
                    retry = Math.max(retry, Math.ceil(((v.blocked || 0) - now) / 1000));
                }
                return retry;
            });
        },
    };
}
