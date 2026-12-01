// Ensaio isolado: componentes reais, dados sintéticos, sem backend ou Google.
import assert from "node:assert/strict";
import path from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { abrirBrowser, pausa } from "./fixtures/browser_feedback.mjs";

const pasta = path.resolve("../reports/vis_final");
const temporarios = path.resolve("../.cache/vis_final");
const origem = "http://127.0.0.1:5198";
const codigoMarcador = await readFile("src/features/mapa/AdvancedMarker.jsx", "utf8");
const coresMarcadores = Object.fromEntries([...codigoMarcador.matchAll(/(\w+): "(#[\da-f]+)"/gi)].map(([, categoria, cor]) => [categoria, cor.toLowerCase()]));
const entrada = `import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import Inicio from '/src/pages/Inicio/Inicio.jsx';
import Mapa from '/src/pages/Mapa/Mapa.jsx';
import PlaquetaCard from '/src/features/mapa/PlaquetaCard.jsx';
import {PatrimoniosContext} from '/src/context/patrimoniosContextInstance';
import '/src/styles/global.css';
const categorias=['historico','arquitetonico','imaterial','ambiental','ferroviario','educacional','industrial'];
const itens=categorias.map((categoria,i)=>({id:String(i+1),nome:'Patrimônio de ensaio '+(i+1),categoria,bairro:'Centro',resumo:'Registro cultural para verificação visual.',imagemPrincipal:'/imagem-indisponivel.svg',situacao:i===0?'DEMOLIDO':'PRESERVADO',statusVisitacao:i===0?'SEM_VISITACAO_PUBLICA':i===1?'TEMPORARIAMENTE_FECHADO':i===2?'ACESSO_PARCIAL':'ABERTO'}));
const h=React.createElement;
function Ensaio(){const [selecionado,setSelecionado]=useState(itens[0]);const pagina=new URLSearchParams(location.search).get('pagina');return h(MemoryRouter,null,h(PatrimoniosContext.Provider,{value:{patrimonios:itens,selecionado,setSelecionado,categorias:Object.fromEntries(categorias.map(c=>[c,1]))}},pagina==='mapa'?h(Mapa):pagina==='catalogo'?h('div',{className:'container plaque-grid'},itens.map(item=>h(PlaquetaCard,{key:item.id,item}))):h(Inicio)));}
createRoot(document.getElementById('root')).render(h(Ensaio));`;
let servidor, browser;
const resultados = [];
await mkdir(pasta, { recursive: true });
try {
  servidor = await createServer({ configFile: false, envDir: false, logLevel: "error", cacheDir: path.join(temporarios, "vite"),
    server: { host: "127.0.0.1", port: 5198, strictPort: true },
    define: { "import.meta.env.VITE_GOOGLE_MAPS_API_KEY": '""' },
    plugins: [react(), { name: "ensaio-vis-final", resolveId(id) { if (id === "/ensaio.jsx") return "\0ensaio.jsx"; },
      load(id) { if (id === "\0ensaio.jsx") return entrada; },
      transform(code, id) {
        if (id.replaceAll("\\", "/").endsWith("/hooks/useGoogleMaps.js")) return "export const GOOGLE_MAPS_MAP_ID=''; export function useGoogleMaps(){return {configurado:false,pronto:false};}";
      },
      configureServer(server) { server.middlewares.use((req, res, next) => {
        if (!req.url.startsWith("/ensaio?")) return next();
        res.setHeader("Content-Type", "text/html");
        server.transformIndexHtml(req.url, '<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="/ensaio.jsx"></script></body></html>').then(html => res.end(html));
      }); } }],
  });
  await servidor.listen();
  browser = await abrirBrowser(temporarios);
  const { avaliar, navegar, largura, esperar } = browser;
  await browser.call("Network.setBlockedURLs", { urls: ["https://*", "http://localhost/*", "http://127.0.0.1:3333/*"] });
  async function registrar(nome) {
    await pausa(300);
    const dados = await avaliar(`(() => {
      const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
      const sobrepoe=(a,b)=>a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y;
      const painel=document.querySelector('.mapa-detail-panel'),legenda=document.querySelector('.mapa-legenda');
      const fotos=[...document.querySelectorAll('.foto-atenuada > img,img.foto-atenuada')];
      const imagens=[...document.querySelectorAll('.destaque-card img,.plaqueta img,.mapa-sidebar-item img,.mapa-detail-img')];
      const controles=[...document.querySelectorAll('.situacao-selo,.visitacao-selo,.favorito-btn,.verlink,.mapa-detail-actions a')];
      const fav=document.querySelector('.destaque-card .destaque-fav'),selo=document.querySelector('.destaque-card .visitacao-selo');
      const link=document.querySelector('.mapa-sidebar-vertodos');
      return {overflow:document.documentElement.scrollWidth>innerWidth, painel:painel&&rect(painel),legenda:legenda&&rect(legenda),colisao:painel&&legenda&&sobrepoe(rect(painel),rect(legenda)),
        fotos:fotos.map(e=>({opacity:getComputedStyle(e).opacity,filter:getComputedStyle(e).filter})),
        imagens:imagens.map(e=>({atenuada:e.matches('.foto-atenuada > img,img.foto-atenuada'),historica:e.matches('.foto-historica > img,img.foto-historica'),opacity:getComputedStyle(e).opacity,filter:getComputedStyle(e).filter})),
        controles:controles.map(e=>{let ok=true;for(let p=e;p;p=p.parentElement){const c=getComputedStyle(p);if(c.opacity!=='1'||c.filter!=='none')ok=false;}return ok;}),
        favorito:fav&&{...rect(fav),circulo:getComputedStyle(fav,'::before').width,icone:rect(fav.querySelector('svg')).w,colisao:selo&&sobrepoe(rect(fav),rect(selo))},
        cores:[...document.querySelectorAll('.mapa-legenda-item')].map(e=>({categoria:[...e.classList].find(c=>c.startsWith('cat-cor--')).slice(9),marcador:'#'+getComputedStyle(e.querySelector('.legenda-dot')).backgroundColor.match(/\\d+/g).map(n=>Number(n).toString(16).padStart(2,'0')).join(''),filete:getComputedStyle(e.querySelector('.mapa-legenda-filete')).backgroundColor,card:getComputedStyle(document.querySelector('.mapa-sidebar-item.'+[...e.classList].find(c=>c.startsWith('cat-cor--'))),'::before').backgroundColor})),
        link:link&&getComputedStyle(link).color};
    })()`);
    assert.equal(dados.overflow, false, nome + ': overflow');
    assert.ok(!dados.colisao, nome + ': painel/legenda');
    assert.ok(dados.fotos.length && dados.fotos.every(f => f.opacity === "0.7"), nome + ': fotos');
    assert.ok(dados.controles.every(Boolean), nome + ': controles intactos');
    for (const img of dados.imagens) {
      assert.equal(img.opacity, img.atenuada ? "0.7" : "1");
      assert.equal(img.filter, img.historica ? "grayscale(0.55)" : "none");
    }
    if (dados.favorito) {
      assert.equal(dados.favorito.w, 44); assert.equal(dados.favorito.h, 44);
      assert.equal(dados.favorito.circulo, "30px"); assert.equal(dados.favorito.icone, 14);
      assert.equal(dados.favorito.colisao, false);
    }
    assert.ok(dados.cores.every(c => c.filete === c.card));
    assert.ok(dados.cores.every(c => c.marcador === coresMarcadores[c.categoria]));
    if (dados.link) assert.equal(dados.link, "rgb(23, 107, 154)");
    const shot = await browser.call("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    await writeFile(path.join(pasta, nome + ".png"), Buffer.from(shot.data, "base64"));
    resultados.push({ nome, ...dados });
  }
  for (const width of [320, 390, 560, 768, 1024, 1440]) {
    await largura(width);
    for (const pagina of ["inicio", "catalogo", "mapa"]) {
      await navegar(origem + "/ensaio?pagina=" + pagina);
      await esperar("document.querySelector('.foto-atenuada')");
      if (pagina === "inicio") {
        await avaliar("document.querySelector('.destaques').scrollIntoView()");
        await avaliar("document.querySelector('.destaque-fav').click()");
        assert.equal(await avaliar("document.querySelector('.destaque-fav').getAttribute('aria-pressed')"), "true");
        await avaliar("document.querySelector('.destaque-fav').click()");
      }
      await registrar(pagina + "_" + width);
      if (pagina === "mapa") {
        await avaliar("document.querySelectorAll('.mockup-pin-card')[1].click()");
        await esperar("document.querySelector('.mapa-detail-body h3').textContent.endsWith('2')");
        // Simula apenas o retângulo geográfico, sem carregar serviços externos.
        await avaliar("(()=>{const e=document.querySelector('.map-wrapper');e.innerHTML='<div style=\"height:460px;background:#e7edf1\">Área geográfica simulada</div>';})()");
        await registrar("mapa_geometria_" + width);
      }
    }
  }
  assert.deepEqual(browser.erros, []);
  await writeFile(path.join(pasta, "resultado.json"), JSON.stringify({ resultados, erros: browser.erros }, null, 2));
  console.log(JSON.stringify({ cenarios: resultados.length, erros: browser.erros }));
} finally { await browser?.fechar(); await servidor?.close(); }
