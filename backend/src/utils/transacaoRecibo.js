import { AsyncLocalStorage } from "node:async_hooks";

// Contexto exclusivo do recibo HTTP; quotas sempre usam o cliente raiz.
export const contextoRecibo = new AsyncLocalStorage();
export function clienteComRecibo(client) {
    return new Proxy(client, {
        get(target, prop) {
            const context = contextoRecibo.getStore();
            if (!context) return Reflect.get(target, prop);
            if (prop === "$transaction")
                return async (fn) => {
                    if (typeof fn !== "function")
                        throw new Error("Transação de recibo exige callback.");
                    // Savepoint mantém o retry de slug/UNIQUE dentro da transação externa.
                    const name = `recibo_${++context.sequence}`;
                    await context.tx.$executeRawUnsafe(`SAVEPOINT ${name}`);
                    try {
                        const result = await fn(context.tx);
                        await context.tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${name}`);
                        return result;
                    } catch (error) {
                        await context.tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${name}`);
                        throw error;
                    }
                };
            return Reflect.get(context.tx, prop);
        },
    });
}
