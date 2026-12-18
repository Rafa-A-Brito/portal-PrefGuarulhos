import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { identificarSugestao, sugerirPatrimonios } from "../../features/sugerirPatrimonios";
import "./BuscaPatrimonios.css";

export default function BuscaPatrimonios({ itens, value, onChange, onSelecionar,
  carregando = false, erro = null, ...inputProps }) {
  const id = useId();
  const input = useRef(null);
  const [abertoPara, setAbertoPara] = useState(null);
  const [ativa, setAtiva] = useState(null);
  const sugestoes = useMemo(() => carregando || erro ? [] : sugerirPatrimonios(itens, value),
    [itens, value, carregando, erro]);
  const aberto = abertoPara === value && value.trim().length >= 2;
  const indiceAtivo = ativa?.valor === value ? sugestoes.findIndex((item) => item.id === ativa.id) : -1;
  useLayoutEffect(() => {
    if (aberto && indiceAtivo >= 0) {
      document.getElementById(`${id}-opcao-${indiceAtivo}`)?.scrollIntoView?.({ block: "nearest" });
    }
  }, [aberto, indiceAtivo, id]);
  const mensagem = carregando ? "Carregando sugestões…" : erro
    ? "Sugestões indisponíveis. Você pode continuar a pesquisa."
    : sugestoes.length ? `${sugestoes.length} sugestões. Use as setas e Enter para selecionar.`
      : "Nenhuma sugestão encontrada. Você pode continuar a pesquisa.";
  function fechar() { setAbertoPara(null); setAtiva(null); }
  function selecionar(item) {
    fechar();
    input.current?.focus();
    onChange(item.nome);
    onSelecionar?.(item);
  }
  function teclado(event) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (["ArrowDown", "ArrowUp"].includes(event.key) && value.trim().length >= 2) {
      event.preventDefault();
      setAbertoPara(value);
      if (!sugestoes.length) return;
      const anterior = aberto ? indiceAtivo : -1;
      const proximo = event.key === "ArrowDown" ? (anterior + 1) % sugestoes.length
        : anterior <= 0 ? sugestoes.length - 1 : anterior - 1;
      setAtiva({ valor: value, id: sugestoes[proximo].id });
    } else if (event.key === "Enter") {
      if (aberto && indiceAtivo >= 0) {
        event.preventDefault();
        selecionar(sugestoes[indiceAtivo]);
      } else fechar(); // Enter livre mantém o submit/filtro original.
    } else if (event.key === "Escape" && aberto) {
      event.preventDefault(); event.stopPropagation(); fechar();
    } else if (event.key === "Tab") fechar();
  }
  return (
    <div className="busca-patrimonios" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) fechar();
    }}>
      <input {...inputProps} ref={input} type="text" role="combobox" autoComplete="off"
        value={value} aria-autocomplete="list" aria-expanded={aberto}
        aria-controls={aberto ? `${id}-lista` : undefined}
        aria-activedescendant={aberto && indiceAtivo >= 0 ? `${id}-opcao-${indiceAtivo}` : undefined}
        onFocus={() => setAbertoPara(value)} onKeyDown={teclado}
        onChange={(event) => { setAtiva(null); setAbertoPara(event.target.value); onChange(event.target.value); }} />
      {aberto && <div className="busca-patrimonios-popup">
        <p className="busca-patrimonios-mensagem">{mensagem}</p>
        <ul id={`${id}-lista`} role="listbox" aria-label="Sugestões de patrimônios" aria-busy={carregando}>
          {sugestoes.map((item, indice) => <li key={item.id} id={`${id}-opcao-${indice}`}
            role="option" aria-selected={indiceAtivo === indice}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => selecionar(item)}>
            <strong>{item.nome}</strong>
            {identificarSugestao(item) && <span>{identificarSugestao(item)}</span>}
          </li>)}
        </ul>
      </div>}
      <span className="busca-patrimonios-anuncio" aria-live="polite" aria-atomic="true">{aberto ? mensagem : ""}</span>
    </div>
  );
}
