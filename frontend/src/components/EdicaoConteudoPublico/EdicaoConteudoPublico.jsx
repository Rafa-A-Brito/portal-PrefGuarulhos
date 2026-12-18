import {
  Suspense,
  createContext,
  lazy,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import { AuthContext } from "../../context/AuthContextInstance.js";
import "./EdicaoConteudoPublico.css";

// Só ADMIN chega a montar o editor: o chunk do formulário (e o CSS dele) nunca
// é carregado para visitantes.
const EditarConteudoModal = lazy(
  () => import("../../features/admin/components/EditarConteudoModal"),
);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const Contexto = createContext(null);

/**
 * Edição contextual de conteúdo no portal público (somente ADMIN).
 *
 * Uma sessão de edição por página: o provider guarda qual registro está
 * aberto e monta o MESMO modal/editor do painel administrativo, que lê o
 * detalhe administrativo por UUID somente quando abre. Depois de uma gravação
 * confirmada, relê a coleção pública correspondente em silêncio (sem voltar a
 * "carregando", sem perder rolagem/filtros/ordenação/hash). Se a releitura
 * falhar, a gravação NÃO é repetida: só se oferece nova leitura.
 *
 * Props:
 *  - recarregar: { novidades?, exposicoes? } — cada uma é a
 *    `recarregarSilencioso` de useConteudoPublico e resolve com
 *    { ok, itens }.
 *  - aoReconciliar({ recurso, id, ok, presente }): página pode ajustar estado
 *    local (ex.: âncora de hash que deixou de existir).
 */
export function EdicaoConteudoPublicaProvider({
  recarregar = {},
  remover = {},
  aoReconciliar,
  children,
}) {
  const { usuario, carregando } = useContext(AuthContext) ?? {};
  // Só depois de a sessão ser restaurada e somente para ADMIN.
  const elegivel = !carregando && usuario?.perfil === "ADMIN";
  const [sessao, setSessao] = useState(null);
  const [avisos, setAvisos] = useState({});
  const sessaoRef = useRef(null);
  const recarregarRef = useRef(recarregar);
  const removerRef = useRef(remover);
  const ativoRef = useRef(false);
  const leituraRef = useRef(0);
  const reconciliarRef = useRef(aoReconciliar);
  const temporizadorRef = useRef(null);

  useEffect(() => {
    sessaoRef.current = sessao;
    recarregarRef.current = recarregar;
    removerRef.current = remover;
    reconciliarRef.current = aoReconciliar;
  });
  useEffect(() => {
    const controle = leituraRef;
    ativoRef.current = elegivel;
    if (!elegivel) sessaoRef.current = null;
    return () => {
      ativoRef.current = false;
      controle.current++;
      clearTimeout(temporizadorRef.current);
    };
  }, [elegivel]);

  // A perda da sessão elimina a edição, inclusive se o perfil voltar depois.
  if (!elegivel && sessao) setSessao(null);

  const definirAviso = useCallback((recurso, aviso) => {
    setAvisos((atual) => ({ ...atual, [recurso]: aviso }));
  }, []);

  // Leitura (nunca escrita) da coleção pública depois de salvar.
  const sincronizar = useCallback(
    async (recurso, id, titulo) => {
      const leitura = ++leituraRef.current;
      const releitura = recarregarRef.current?.[recurso];
      if (!releitura) return { ok: true };
      let resultado;
      try {
        resultado = await releitura();
      } catch {
        resultado = { ok: false };
      }
      if (
        !ativoRef.current ||
        leitura !== leituraRef.current ||
        resultado.obsoleto
      )
        return { ok: false, obsoleto: true };
      clearTimeout(temporizadorRef.current);
      if (!resultado.ok) {
        definirAviso(recurso, { tipo: "falha", id, titulo });
      } else {
        const presente = resultado.itens.some((item) => item.id === id);
        reconciliarRef.current?.({ recurso, id, ok: true, presente });
        if (presente) {
          definirAviso(recurso, { tipo: "ok", id, titulo });
          temporizadorRef.current = setTimeout(
            () => definirAviso(recurso, null),
            6000,
          );
        } else {
          definirAviso(recurso, { tipo: "removido", id, titulo });
        }
      }
      return resultado;
    },
    [definirAviso],
  );

  const abrir = useCallback(
    ({ recurso, item, acionador, foco }) => {
      if (!ativoRef.current || sessaoRef.current) return;
      definirAviso(recurso, null);
      const nova = {
        recurso,
        id: item.id,
        titulo: item.titulo,
        acionador,
        foco: foco ?? recurso,
        chave: Date.now(),
      };
      sessaoRef.current = nova;
      setSessao(nova);
    },
    [definirAviso],
  );

  const reler = useCallback(
    (recurso) => {
      const aviso = avisos[recurso];
      if (aviso) return sincronizar(recurso, aviso.id, aviso.titulo);
    },
    [avisos, sincronizar],
  );

  // Onde o foco volta ao fechar: o acionador (se ainda existir), o botão do
  // mesmo registro depois da releitura ou o título da seção.
  const retornoFoco = useCallback(() => {
    const s = sessaoRef.current;
    if (!s) return null;
    if (s.acionador?.isConnected) return s.acionador;
    return (
      [...document.querySelectorAll("[data-edicao-id]")].find(
        (el) => el.dataset.edicaoId === s.id,
      ) ??
      document.querySelector(`[data-edicao-foco="${s.foco}"]`) ??
      null
    );
  }, []);

  const retirarNaoPublicado = useCallback(() => {
    const s = sessaoRef.current;
    if (!s || !ativoRef.current) return;
    removerRef.current?.[s.recurso]?.(s.id);
    reconciliarRef.current?.({
      recurso: s.recurso,
      id: s.id,
      ok: true,
      presente: false,
    });
  }, []);

  const valor = useMemo(
    () => ({ elegivel, abrir, avisos, reler }),
    [elegivel, abrir, avisos, reler],
  );

  return (
    <Contexto.Provider value={valor}>
      {children}
      {elegivel && sessao && (
        <Suspense fallback={null}>
          <EditarConteudoModal
            key={sessao.chave}
            tipo={sessao.recurso}
            id={sessao.id}
            onNaoPublicado={retirarNaoPublicado}
            onSalvo={(info) => {
              if (info.dados?.status && info.dados.status !== "PUBLICADO")
                retirarNaoPublicado();
              return sincronizar(sessao.recurso, sessao.id, sessao.titulo);
            }}
            onClose={() => setSessao(null)}
            retornoFoco={retornoFoco}
          />
        </Suspense>
      )}
    </Contexto.Provider>
  );
}

/**
 * Botão discreto de edição, irmão (nunca filho) dos links do conteúdo.
 * Não renderiza nada para visitantes, EDITOR, sessão ainda sendo restaurada,
 * conteúdo demonstrativo do fallback local ou registro sem UUID válido.
 * UUID é validação de identidade, não prova de origem: MOCK_DATA do backend
 * continua dependendo do isolamento do ambiente, sem novo campo no contrato.
 *
 * Props:
 *  - recurso: "novidades" | "exposicoes".
 *  - item: registro público (usa id, titulo, tipo, demonstracao).
 *  - foco: chave do título da seção que recebe o foco se o botão sumir.
 */
export function BotaoEditarConteudo({ recurso, item, foco, className = "" }) {
  const ctx = useContext(Contexto);
  if (!ctx?.elegivel || !item || item.demonstracao || !UUID.test(item.id ?? ""))
    return null;
  const natureza =
    recurso === "exposicoes"
      ? "exposição"
      : item.tipo === "EVENTO"
        ? "evento"
        : "notícia";
  return (
    <div className={`edicao-publica ${className}`.trim()}>
      <button
        type="button"
        className="edicao-publica-btn"
        data-edicao-id={item.id}
        aria-haspopup="dialog"
        aria-label={`Editar ${natureza}: ${item.titulo}`}
        title="Visível somente para administradores"
        onClick={(event) =>
          ctx.abrir({
            recurso,
            item,
            acionador: event.currentTarget,
            foco,
          })
        }
      >
        <PencilSquareIcon width={16} height={16} aria-hidden="true" />
        <span>Editar</span>
      </button>
    </div>
  );
}

/**
 * Aviso (somente ADMIN) sobre o resultado da última edição na coleção
 * `recurso`: salvo, retirado da página porque deixou de ser público, ou
 * gravado sem conseguir atualizar a visualização.
 */
export function AvisoEdicaoConteudo({ recurso }) {
  const ctx = useContext(Contexto);
  const aviso = ctx?.avisos?.[recurso];
  if (!ctx?.elegivel || !aviso) return null;
  if (aviso.tipo === "falha") {
    return (
      <div
        className="edicao-publica-aviso edicao-publica-aviso--alerta"
        role="alert"
      >
        <p>
          A alteração foi gravada, mas não foi possível atualizar esta página.
        </p>
        <button
          type="button"
          className="edicao-publica-btn"
          onClick={() => ctx.reler(recurso)}
        >
          Atualizar visualização
        </button>
      </div>
    );
  }
  return (
    <p className="edicao-publica-aviso" role="status">
      {aviso.tipo === "removido"
        ? `“${aviso.titulo}” foi salvo, mas deixou de estar disponível publicamente e foi retirado desta página.`
        : "Alterações salvas."}
    </p>
  );
}
