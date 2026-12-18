// Somente testes HTTP legados que já substituem o banco de negócio.
// O controle real tem cenários próprios em sec1.test.js; não habilitar em produção.
export async function mockQuotasAdministrativas(t) {
    const { quotasAdministrativas: q } = await import("../src/middlewares/quotaAdministrativa.js");
    if (!q) return;
    for (const [name, result] of Object.entries({
        admitir: undefined,
        reservarUpload: { id: "fixture", token: "fixture" },
        liberarUpload: undefined,
        iniciarSenha: null,
        concluirSenha: 0,
    })) {
        const original = q[name];
        q[name] = async () => result;
        t.after(() => {
            q[name] = original;
        });
    }
}
