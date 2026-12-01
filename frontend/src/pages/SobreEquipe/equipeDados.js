// Pilares do projeto: histórico, ambiental e cultural. Cada um demonstra a importância do portal para a preservação da memória e da história de Guarulhos.

export const PILARES = [
  {
    id: "historico",
    cor: "azul",
    categoria: "Patrimônio Histórico",
    titulo: "Mapeamento e Catalogação",
    texto:
      "Catalogação dos bens históricos de Guarulhos, reunindo informações e a localização de cada patrimônio nos bairros da cidade.",
  },
  {
    id: "ambiental",
    cor: "verde",
    categoria: "Patrimônio Ambiental",
    titulo: "Acesso Aberto à Cidade",
    texto:
      "Interface pensada para estudantes, pesquisadores e moradores explorarem áreas de preservação e parques naturais com facilidade.",
  },
  {
    id: "cultural",
    cor: "laranja",
    categoria: "Patrimônio Religioso & Cultural",
    titulo: "Memória Compartilhada",
    texto:
      "Notícias, eventos e exposições que aproximam a comunidade da memória e da cultura de Guarulhos, além dos canais institucionais de contato.",
  },
];

// `perfil` define a cor do marcador da função; `fundo` é a cor do painel da foto (paleta oficial).
// `enquadramento` ajusta o recorte circular sem alterar o arquivo: x/y = posição do rosto na foto (%), zoom = recorte (1 = foto inteira).
export const LIDERANCA = [
  {
    id: "arthur-sinnhofer",
    nome: "Arthur Sinnhofer",
    funcao: "Gerente",
    perfil: "gerente",
    selo: "Gerência",
    fundo: "navy",
    foto: {
      src: "/equipe/arthur-sinnhofer.webp",
      enquadramento: { x: 45, y: 31, zoom: 1.2 },
      largura: 200,
      altura: 200,
    },
  },
  {
    id: "victor-augusto",
    nome: "Victor Augusto Santos Rodrigues",
    funcao: "Tech Lead / Squad Lead",
    perfil: "lider",
    selo: "Liderança Técnica",
    fundo: "verde",
    foto: {
      src: "/equipe/victor-augusto.webp",
      enquadramento: { x: 48, y: 29, zoom: 3.0 },
      largura: 800,
      altura: 800,
    },
  },
];

// Demais integrantes, em ordem alfabética.
export const INTEGRANTES = [
  {
    id: "ana-paula-siqueira",
    nome: "Ana Paula Siqueira",
    funcao: "Desenvolvedora Front-end",
    perfil: "dev",
    fundo: "azul",
    foto: {
      src: "/equipe/ana-paula.webp",
      enquadramento: { x: 59, y: 24, zoom: 2.6 },
      largura: 800,
      altura: 800,
    },
  },
  {
    id: "arthur-augusto-cavalcante",
    nome: "Arthur Augusto Cavalcante",
    iniciais: "AC",
    funcao: "Desenvolvedor Front-end",
    perfil: "dev",
    fundo: "laranja",
    foto: {
      src: "/equipe/arthur-augusto.webp",
      enquadramento: { x: 51, y: 24, zoom: 2.2 },
      largura: 800,
      altura: 800,
    },
  },
  {
    id: "eduardo-vilaronga-dias",
    nome: "Eduardo Vilaronga Dias",
    funcao: "Desenvolvedor Back-end",
    perfil: "dev",
    fundo: "laranjaEscuro",
    foto: {
      src: "/equipe/eduardo-vilaronga.webp",
      enquadramento: { x: 55, y: 34, zoom: 1.2 },
      largura: 800,
      altura: 800,
    },
  },
  {
    id: "enzo-bezerra-dutra",
    nome: "Enzo Bezerra Dutra",
    funcao: "Desenvolvedor Front-end",
    perfil: "dev",
    fundo: "verde",
    foto: {
      src: "/equipe/enzo-bezerra.webp",
      enquadramento: { x: 50, y: 49, zoom: 3.0 },
      largura: 460,
      altura: 460,
    },
  },
  {
    id: "fernando-de-carvalho-cardoso",
    nome: "Fernando De Carvalho Cardoso",
    funcao: "Desenvolvedor Full-stack",
    perfil: "dev",
    fundo: "azul",
    foto: {
      src: "/equipe/fernando-cardoso.webp",
      enquadramento: { x: 53, y: 41, zoom: 1.1 },
      largura: 800,
      altura: 800,
    },
  },
  {
    id: "henrique-bezerra-gimenes",
    nome: "Henrique Bezerra Gimenes",
    funcao: "Desenvolvedor Back-end",
    perfil: "dev",
    fundo: "oliva",
    foto: {
      src: "/equipe/henrique-bezerra.webp",
      enquadramento: { x: 37, y: 39, zoom: 3.2 },
      largura: 800,
      altura: 800,
    },
  },
  {
    id: "joao-victor-predeus-dos-santos-silva",
    nome: "João Victor Predeus dos Santos Silva",
    funcao: "Desenvolvedor Front-end",
    perfil: "dev",
    fundo: "amarelo",
    foto: {
      src: "/equipe/joao-victor.webp",
      enquadramento: { x: 49, y: 48, zoom: 1.25 },
      largura: 460,
      altura: 460,
    },
  },
  {
    id: "luiz-gustavo",
    nome: "Luiz Gustavo",
    funcao: "Administrador",
    perfil: "admin",
    fundo: "amarelo",
    foto: {
      src: "/equipe/luiz-gustavo.webp",
      enquadramento: { x: 49, y: 46, zoom: 1.05 },
      largura: 800,
      altura: 800,
    },
  },
  {
    id: "rafael-almeida-de-brito",
    nome: "Rafael Almeida de Brito",
    funcao: "Desenvolvedor Full-stack",
    perfil: "dev",
    fundo: "oliva",
    foto: {
      src: "/equipe/rafael-almeida.webp",
      enquadramento: { x: 68, y: 48, zoom: 1.3 },
      largura: 200,
      altura: 200,
    },
  },
];

export const TOTAL_INTEGRANTES = LIDERANCA.length + INTEGRANTES.length;

const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);

// Iniciais para a alternativa visual. Por padrão: primeira letra do primeiro nome e do segundo nome (sem partículas);
// o campo `iniciais` do integrante prevalece, como no protótipo ("AC" para Arthur Augusto Cavalcante).
export function iniciaisDe(nome) {
  const partes = nome
    .split(/\s+/)
    .filter((p) => p && !PARTICULAS.has(p.toLowerCase()));
  const letras = [partes[0], partes[1]].filter(Boolean).map((p) => p[0]);
  return letras.join("").toLocaleUpperCase("pt-BR");
}
