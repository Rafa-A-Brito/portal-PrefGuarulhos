export const administrador = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  perfil: "ADMIN",
};
export const conteudo = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  titulo: "Memória da cidade",
  artista: "Artista local",
  local: "Centro",
  periodo: "Dezembro",
  bio: "Biografia",
  tipo: "NOTICIA",
  tag: "Cultura",
  data: "2026-12-04",
  resumo: "Resumo",
  texto: "Texto completo",
  fontes: [],
  bloco: { dia: "", mes: "", legenda: "" },
  status: "PUBLICADO",
};
export const regiao = {
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  nome: "Centro",
  slug: "centro",
  descricao: null,
  ativo: true,
};
export const conta = {
  id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  nome: "Pessoa",
  email: "pessoa@example.test",
  role: "EDITOR",
  ativo: true,
};
export function promessa() {
  let resolve, reject;
  const promise = new Promise((sim, nao) => {
    resolve = sim;
    reject = nao;
  });
  return { promise, resolve, reject };
}
