import { useCallback, useEffect, useState } from "react";
import { buscarPatrimonioPorId } from "../../services/patrimoniosApi";

/**
 * Consulta o detalhe público do patrimônio selecionado, que é onde vem
 * `raioProtecaoEntornoMetros` (a listagem não o seleciona).
 *
 * - Só consulta o id recebido; `null` encerra a consulta (nada selecionado,
 *   painel fechado, item fora dos filtros, lista indisponível).
 * - `buscarPatrimonioPorId` compartilha pedidos pendentes e não aceita
 *   AbortSignal: a resposta atrasada é descartada por "ciclo". Cada mudança
 *   de id (ou nova tentativa) abre um ciclo; o cleanup do efeito o encerra,
 *   inclusive na desmontagem. Uma resposta só é lida se pertencer ao ciclo
 *   atual, mesmo que o mesmo id volte a ser selecionado.
 * - Não grava nada no contexto compartilhado: a lista (e o enquadramento do
 *   mapa, que depende dela) não muda por causa da consulta.
 *
 * status: "inativo" | "carregando" | "erro" | "indisponivel" (404) |
 *         "carregado" (detalhe em `detalhe`).
 */
export function useRaioProtecaoEntorno(id) {
  const idConsulta = id || null;
  const [ciclo, setCiclo] = useState({ id: null, n: 0 });
  const [tentativa, setTentativa] = useState(0);
  const [resultado, setResultado] = useState(null);

  // Troca de id: novo ciclo já nesta renderização, sem expor o resultado antigo.
  let cicloAtual = ciclo;
  if (ciclo.id !== idConsulta) {
    cicloAtual = { id: idConsulta, n: ciclo.n + 1 };
    setCiclo(cicloAtual);
  }
  const { id: cicloId, n: cicloN } = cicloAtual;

  useEffect(() => {
    if (!cicloId) return undefined;
    let vigente = true;
    const concluir = (status, detalhe = null) => {
      if (vigente) setResultado({ n: cicloN, tentativa, status, detalhe });
    };
    let pedido;
    try {
      pedido = buscarPatrimonioPorId(cicloId);
    } catch {
      concluir("erro");
      return () => {
        vigente = false;
      };
    }
    Promise.resolve(pedido).then(
      (detalhe) => concluir(detalhe ? "carregado" : "indisponivel", detalhe),
      () => concluir("erro"),
    );
    return () => {
      vigente = false;
    };
  }, [cicloId, cicloN, tentativa]);

  const tentarNovamente = useCallback(
    () => setTentativa((valor) => valor + 1),
    [],
  );

  const atual =
    resultado && resultado.n === cicloN && resultado.tentativa === tentativa
      ? resultado
      : null;
  return {
    status: !cicloId ? "inativo" : (atual?.status ?? "carregando"),
    detalhe: atual?.detalhe ?? null,
    tentarNovamente,
  };
}
