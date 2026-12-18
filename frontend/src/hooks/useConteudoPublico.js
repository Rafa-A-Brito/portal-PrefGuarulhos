import { useCallback, useEffect, useRef, useState } from "react";
import { extrairMensagemDeErro } from "../services/adminApi";

/**
 * Coleção pública de conteúdo (notícias/eventos/exposições).
 *
 * Além da carga inicial, expõe `recarregarSilencioso()`, usada depois que um
 * ADMIN salva pelo editor contextual: relê a coleção SEM voltar ao estado de
 * "carregando" e SEM descartar a lista atual se a leitura falhar (a página
 * pública não pode piscar nem perder rolagem, filtros ou ordenação).
 *
 * `recarregarSilencioso()` resolve com:
 *  - { ok: true, itens }  coleção atualizada;
 *  - { ok: false }        a leitura falhou (a lista anterior foi mantida e
 *                         `desatualizado` passa a ser true);
 *  - { ok: false, obsoleto: true } havia outra leitura mais recente.
 * Nunca lança nem repete escritas: só lê.
 */
export function useConteudoPublico(listar) {
  const [estado, setEstado] = useState({
    itens: [],
    carregando: true,
    erro: null,
    desatualizado: false,
  });
  const [tentativa, setTentativa] = useState(0);
  const requisicaoRef = useRef(0);
  const montadoRef = useRef(true);

  useEffect(() => {
    const controle = requisicaoRef;
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      controle.current++;
    };
  }, []);

  useEffect(() => {
    let ativo = true;
    const requisicao = ++requisicaoRef.current;
    listar().then(
      (itens) => {
        if (ativo && requisicao === requisicaoRef.current)
          setEstado({
            itens,
            carregando: false,
            erro: null,
            desatualizado: false,
          });
      },
      (error) => {
        if (ativo && requisicao === requisicaoRef.current)
          setEstado({
            itens: [],
            carregando: false,
            erro: extrairMensagemDeErro(error),
            desatualizado: false,
          });
      },
    );
    return () => {
      ativo = false;
    };
  }, [listar, tentativa]);

  function tentarNovamente() {
    setEstado({
      itens: [],
      carregando: true,
      erro: null,
      desatualizado: false,
    });
    setTentativa((n) => n + 1);
  }

  const recarregarSilencioso = useCallback(async () => {
    const requisicao = ++requisicaoRef.current;
    try {
      const itens = await listar();
      if (!montadoRef.current || requisicao !== requisicaoRef.current)
        return { ok: false, obsoleto: true };
      // O fallback DEV não confirma a leitura do registro que foi gravado.
      if (itens.some((item) => item.demonstracao)) {
        setEstado((atual) => ({ ...atual, desatualizado: true }));
        return { ok: false };
      }
      setEstado({ itens, carregando: false, erro: null, desatualizado: false });
      return { ok: true, itens };
    } catch {
      if (!montadoRef.current || requisicao !== requisicaoRef.current)
        return { ok: false, obsoleto: true };
      setEstado((atual) => ({ ...atual, desatualizado: true }));
      return { ok: false };
    }
  }, [listar]);

  const removerItem = useCallback((id) => {
    requisicaoRef.current++;
    setEstado((atual) => ({
      ...atual,
      itens: atual.itens.filter((item) => item.id !== id),
    }));
  }, []);

  return { ...estado, tentarNovamente, recarregarSilencioso, removerItem };
}
