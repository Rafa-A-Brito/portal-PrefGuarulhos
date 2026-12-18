import useLimiteAdministrativo from "../../../hooks/useLimiteAdministrativo.js";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  PencilIcon,
  TrashIcon,
  CheckBadgeIcon,
  ArchiveBoxArrowDownIcon,
} from "@heroicons/react/24/outline";
import { useAuth } from "../../../hooks/useAuth";
import { useErroModal } from "../../../hooks/useErroModal";
import { extrairMensagemDeErro } from "../../../services/adminApi";
const EditarConteudoModal = lazy(() => import("./EditarConteudoModal"));

const STATUS = {
  RASCUNHO: "Rascunho",
  PUBLICADO: "Publicado",
  ARQUIVADO: "Arquivado",
};
// O formulário de criação/edição vive em ConteudoEditor.jsx (mesmo editor usado
// no portal público por ADMIN) e é exibido por EditarConteudoModal. Esta página
// cuida da lista, filtros, publicar/arquivar/excluir e da abertura do modal.
export default function AdminConteudo({ tipo, api }) {
  const novidade = tipo === "novidades";
  const titulo = novidade ? "Novidades" : "Exposições";
  const { usuario } = useAuth();
  const { mostrarErro } = useErroModal();
  const admin = usuario?.perfil === "ADMIN";
  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  // modal: null (fechado) ou { id, chave }. id null = novo conteúdo.
  const [modal, setModal] = useState(null);
  const [ocupadoAcao, setOcupadoAcao] = useState(false);
  const [avisoSincronizacao, setAvisoSincronizacao] = useState(false);
  const [sucesso, setSucesso] = useState("");
  const [filtro, setFiltro] = useState("");
  const [busca, setBusca] = useState("");
  const ocupado = ocupadoAcao || modal !== null;
  const acionadorRef = useRef(null);
  const buscaRef = useRef(null);
  const novoRef = useRef(null);
  const tabelaRef = useRef(null);
  const focoPendente = useRef(null);
  const leituraRef = useRef(0);
  const esperaPublicacao = useLimiteAdministrativo("publicacao");
  const esperaExclusao = useLimiteAdministrativo("exclusao");
  const acaoRef = useRef(false);

  // Depois de fechar o modal, devolve o foco ao botão Editar do registro (se
  // ainda estiver na lista), ao acionador, à busca ou a "Novo conteúdo".
  useEffect(() => {
    if (modal || ocupadoAcao || !focoPendente.current) return;
    const { id } = focoPendente.current;
    focoPendente.current = null;
    const botaoLinha = id
      ? [
          ...(tabelaRef.current?.querySelectorAll("[data-conteudo-id]") ?? []),
        ].find((el) => el.dataset.conteudoId === id)
      : null;
    [botaoLinha, acionadorRef.current, buscaRef.current, novoRef.current]
      .find((el) => el?.isConnected && !el.matches(":disabled"))
      ?.focus();
  }, [modal, ocupadoAcao, itens]);

  // `silencioso`: releitura depois de gravar. A tabela permanece na tela; se a
  // leitura falhar, a gravação já foi feita e só é oferecida nova leitura.
  const carregar = useCallback(
    async ({ silencioso = false } = {}) => {
      const leitura = ++leituraRef.current;
      try {
        const lista = await api.listar();
        if (leitura !== leituraRef.current) return false;
        setItens(lista);
        setErro("");
        setAvisoSincronizacao(false);
        return true;
      } catch (error) {
        if (leitura !== leituraRef.current) return false;
        if (silencioso) setAvisoSincronizacao(true);
        else setErro(extrairMensagemDeErro(error));
        return false;
      } finally {
        if (leitura === leituraRef.current) setCarregando(false);
      }
    },
    [api],
  );
  useEffect(() => {
    const controle = leituraRef;
    const leitura = ++leituraRef.current;
    api.listar().then(
      (lista) => {
        if (leitura === leituraRef.current) {
          setItens(lista);
          setErro("");
          setCarregando(false);
        }
      },
      (error) => {
        if (leitura === leituraRef.current) {
          setErro(extrairMensagemDeErro(error));
          setCarregando(false);
        }
      },
    );
    return () => {
      controle.current++;
    };
  }, [api]);

  function abrirModal(id, acionador) {
    if (modal) return;
    acionadorRef.current = acionador;
    setSucesso("");
    setModal({ id, chave: Date.now() });
  }

  // Gravação confirmada: só aqui a lista é relida.
  async function aoSalvar({ id }) {
    setSucesso("Conteúdo salvo.");
    focoPendente.current = { id };
    await carregar({ silencioso: true });
  }

  function aoFechar({ salvo } = {}) {
    if (!salvo) focoPendente.current = { id: modal?.id ?? null };
    setModal(null);
  }
  async function executar(acao, item) {
    if (acaoRef.current || (acao === "excluir" ? esperaExclusao : esperaPublicacao)) return;
    if (
      !window.confirm(
        `${{ publicar: "Publicar", arquivar: "Arquivar", excluir: "Excluir definitivamente" }[acao]} “${item.titulo}”?`,
      )
    )
      return;
    acaoRef.current = true;
    setOcupadoAcao(true);
    setSucesso("");
    try {
      await api[acao](item.id);
      setSucesso("Operação concluída.");
      await carregar({ silencioso: true });
    } catch (error) {
      mostrarErro(error, { origem: titulo });
    } finally {
      acaoRef.current = false;
      setOcupadoAcao(false);
    }
  }
  const visiveis = itens.filter(
    (item) =>
      (!filtro || item.status === filtro) &&
      item.titulo.toLocaleLowerCase().includes(busca.toLocaleLowerCase()),
  );
  return (
    <div>
      <div className="admin-page-head admin-page-head-row">
        <div>
          <h1>{titulo}</h1>
          <p>Cadastre, revise e publique o conteúdo do portal.</p>
        </div>
        <button
          ref={novoRef}
          className="btn-solid"
          type="button"
          disabled={ocupado}
          onClick={(event) => abrirModal(null, event.currentTarget)}
        >
          Novo conteúdo
        </button>
      </div>
      {sucesso && <p role="status">{sucesso}</p>}
      {avisoSincronizacao && (
        <div role="alert">
          <p>
            A alteração foi gravada, mas não foi possível atualizar a lista.
          </p>
          <button
            type="button"
            className="btn-outline"
            onClick={() => carregar({ silencioso: true })}
          >
            Atualizar lista
          </button>
        </div>
      )}
      <div className="admin-form admin-form-grid">
        <label>
          Buscar título
          <input
            ref={buscaRef}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </label>
        <label>
          Status
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(STATUS).map(([valor, label]) => (
              <option key={valor} value={valor}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {carregando ? (
        <p role="status">Carregando…</p>
      ) : erro ? (
        <div role="alert">
          <p>{erro}</p>
          <button className="btn-outline" onClick={carregar}>
            Tentar novamente
          </button>
        </div>
      ) : !visiveis.length ? (
        <p className="empty-state">Nenhum conteúdo encontrado.</p>
      ) : (
        <div style={{ overflowX: "auto" }} ref={tabelaRef}>
          <table className="admin-table admin-table--cards">
            <thead>
              <tr>
                <th>Título</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((item) => (
                <tr key={item.id}>
                  <td>{item.titulo}</td>
                  <td data-label="Status">
                    <span
                      className={`admin-status admin-status--${item.status}`}
                    >
                      {STATUS[item.status]}
                    </span>
                  </td>
                  <td data-label="Ações">
                    <div className="admin-table-acoes">
                      {(admin || item.status === "RASCUNHO") && (
                        <button
                          type="button"
                          data-conteudo-id={item.id}
                          disabled={ocupado}
                          title="Editar"
                          aria-label={`Editar ${item.titulo}`}
                          onClick={(event) =>
                            abrirModal(item.id, event.currentTarget)
                          }
                        >
                          <PencilIcon width={18} />
                        </button>
                      )}
                      {admin && (
                        <>
                          <button
                            type="button"
                            disabled={ocupado || !!esperaPublicacao || item.status === "PUBLICADO"}
                            title="Publicar"
                            aria-label={`Publicar ${item.titulo}`}
                            onClick={() => executar("publicar", item)}
                          >
                            <CheckBadgeIcon width={18} />
                          </button>
                          <button
                            type="button"
                            disabled={ocupado || !!esperaPublicacao || item.status === "ARQUIVADO"}
                            title="Arquivar"
                            aria-label={`Arquivar ${item.titulo}`}
                            onClick={() => executar("arquivar", item)}
                          >
                            <ArchiveBoxArrowDownIcon width={18} />
                          </button>
                          <button
                            type="button"
                            disabled={ocupado || !!esperaExclusao}
                            title="Excluir"
                            aria-label={`Excluir ${item.titulo}`}
                            onClick={() => executar("excluir", item)}
                          >
                            <TrashIcon width={18} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal && (
        <Suspense fallback={<p role="status">Abrindo editor…</p>}>
          <EditarConteudoModal
            key={modal.chave}
            tipo={tipo}
            api={api}
            id={modal.id}
            onSalvo={aoSalvar}
            onClose={aoFechar}
          />
        </Suspense>
      )}
    </div>
  );
}
