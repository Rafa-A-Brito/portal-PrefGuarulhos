import { useId, useRef, useState } from "react";

const ICONES = {
  historia: "História", tempo: "Tempo", arquitetura: "Arquitetura",
  importancia: "Importância", gente: "Pessoas", ensino: "Ensino",
  natureza: "Natureza", tradicao: "Tradição", fe: "Fé", musica: "Música",
  processo: "Processo", alerta: "Alerta", hoje: "Atualidade",
};

export default function ConteudoAcordeoes({ itens, onChange, novo, ocupado, children }) {
  const prefixo = useId();
  const adicionarRef = useRef(null);
  const [anuncio, setAnuncio] = useState("");
  const chave = (item) => item.id ?? item.chave;
  function focar(item, campo = "titulo") {
    requestAnimationFrame(() => {
      const alvo = item && document.getElementById(`${prefixo}-${chave(item)}-${campo}`);
      (alvo ?? adicionarRef.current)?.focus();
    });
  }
  function atualizar(indice, campo, valor) {
    onChange(itens.map((item, i) => i === indice ? { ...item, [campo]: valor } : item));
  }
  function adicionar() {
    const item = { chave: crypto.randomUUID(), titulo: "", texto: "", icone: null };
    onChange([...itens, item]);
    setAnuncio(`Seção ${itens.length + 1} adicionada. Preencha título e texto.`);
    focar(item);
  }
  function mover(indice, deslocamento) {
    const lista = [...itens];
    const destino = indice + deslocamento;
    [lista[indice], lista[destino]] = [lista[destino], lista[indice]];
    onChange(lista);
    setAnuncio(`Seção ${itens[indice].titulo || indice + 1} movida para a posição ${destino + 1}.`);
    focar(itens[indice], "cabecalho");
  }
  function remover(indice) {
    if (!window.confirm(`Remover a seção “${itens[indice].titulo || indice + 1}”? A remoção será gravada ao salvar.`)) return;
    const lista = itens.filter((_, i) => i !== indice);
    onChange(lista);
    setAnuncio("Seção removida da edição. Salve para confirmar a alteração.");
    focar(lista[indice] ?? lista.at(-1), "cabecalho");
  }
  return (
    <section className="admin-acordeoes admin-form-col-2" aria-labelledby={`${prefixo}-titulo`}>
      <h3 id={`${prefixo}-titulo`}>Conteúdo dos acordeões</h3>
      <p>História e Importância cultural são textos principais, exibidos antes das seções personalizadas. As duas origens podem ter títulos iguais. Remover uma não apaga a outra; textos idênticos são exibidos uma única vez na ficha pública.</p>
      <fieldset disabled={ocupado}>
        <legend>Textos principais</legend>
        {children}
      </fieldset>
      <fieldset disabled={ocupado || novo}>
        <legend>Seções personalizadas</legend>
        <p>Até 40 seções, com limite conjunto de 80 KB. Título de até 200 caracteres e texto de até 20.000 caracteres. Use uma linha em branco para separar parágrafos. As alterações são gravadas pelo botão Salvar.</p>
        {novo ? <p>Salve o patrimônio para habilitar as seções personalizadas.</p> : itens.length === 0 && <p>Nenhuma seção personalizada.</p>}
        <ol className="admin-acordeoes-lista">
          {itens.map((item, indice) => {
            const base = `${prefixo}-${chave(item)}`;
            const legado = item.icone && !Object.hasOwn(ICONES, item.icone);
            return (
              <li key={chave(item)}>
                <h4 id={`${base}-cabecalho`} tabIndex={-1}>Seção {indice + 1}{item.titulo ? ` — ${item.titulo}` : ""}</h4>
                <label htmlFor={`${base}-titulo`}>Título da seção {indice + 1}</label>
                <input id={`${base}-titulo`} required maxLength={200} value={item.titulo} onChange={(e) => atualizar(indice, "titulo", e.target.value)} />
                <label htmlFor={`${base}-texto`}>Texto da seção {indice + 1}</label>
                <textarea id={`${base}-texto`} required maxLength={20000} rows={5} value={item.texto} onChange={(e) => atualizar(indice, "texto", e.target.value)} />
                <label htmlFor={`${base}-icone`}>Ícone da seção {indice + 1}</label>
                <select id={`${base}-icone`} value={item.icone ?? ""} onChange={(e) => atualizar(indice, "icone", e.target.value || null)}>
                  <option value="">Padrão (livro)</option>
                  {legado && <option value={item.icone}>Original: {item.icone} (livro)</option>}
                  {Object.entries(ICONES).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
                </select>
                <div className="admin-acordeoes-acoes">
                  <button type="button" className="btn-outline" disabled={indice === 0} aria-label={`Mover seção ${indice + 1} para cima`} onClick={() => mover(indice, -1)}>Mover para cima</button>
                  <button type="button" className="btn-outline" disabled={indice === itens.length - 1} aria-label={`Mover seção ${indice + 1} para baixo`} onClick={() => mover(indice, 1)}>Mover para baixo</button>
                  <button type="button" className="btn-outline" aria-label={`Remover seção ${indice + 1}`} onClick={() => remover(indice)}>Remover</button>
                </div>
              </li>
            );
          })}
        </ol>
        <button ref={adicionarRef} type="button" className="btn-outline" disabled={itens.length >= 40} onClick={adicionar}>Adicionar seção</button>
      </fieldset>
      <p aria-live="polite" aria-atomic="true">{anuncio}</p>
    </section>
  );
}
