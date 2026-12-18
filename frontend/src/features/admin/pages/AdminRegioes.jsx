import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useAuth } from "../../../hooks/useAuth";
import { listarRegioesAdmin, erroRegiao } from "../../../services/regioesApi";
const EditarRegiaoModal = lazy(() => import("../components/EditarRegiaoModal"));
import "./AdminRegioes.css";

// O formulário de criação/edição vive em components/RegiaoEditor.jsx e é
// exibido por EditarRegiaoModal. Esta página cuida do catálogo: consulta,
// busca, paginação, bloqueio após falhas e abertura do modal.
export default function AdminRegioes() {
  const { usuario } = useAuth();
  const admin = usuario?.perfil === "ADMIN";
  const [lista, setLista] = useState({
    itens: [],
    paginacao: { totalPaginas: 0 },
  });
  const [busca, setBusca] = useState("");
  const [consulta, setConsulta] = useState({ busca: "", pagina: 1 });
  const [versao, setVersao] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  // modal: null (fechado) ou { regiao, chave }. regiao null = nova região.
  const [modal, setModal] = useState(null);
  const [bloqueado, setBloqueado] = useState(false);
  const acionadorRef = useRef(null);
  const focoPendente = useRef(null);
  const listaRef = useRef(null);
  const novaRef = useRef(null);
  const atualizarRef = useRef(null);
  const buscaRef = useRef(null);
  // Gravação confirmada cuja releitura ainda não terminou: se a leitura falhar,
  // a mensagem diz que a gravação foi feita e só uma nova leitura é oferecida.
  const gravadoAguardaLeitura = useRef(false);

  useEffect(() => {
    if (!admin) return;
    const abort = new AbortController();
    listarRegioesAdmin(
      { ...consulta, busca: consulta.busca || undefined, limite: 20 },
      abort.signal,
    )
      .then((result) => {
        if (!abort.signal.aborted) {
          gravadoAguardaLeitura.current = false;
          setLista(result);
          setErro("");
          setBloqueado(false);
        }
      })
      .catch((error) => {
        if (!abort.signal.aborted) {
          setErro(
            gravadoAguardaLeitura.current
              ? "A região foi salva, mas não foi possível atualizar a lista. Use “Atualizar regiões” para reler o catálogo."
              : erroRegiao(error),
          );
          setBloqueado(true);
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) setCarregando(false);
      });
    return () => abort.abort();
  }, [consulta, versao, admin]);

  // Devolve o foco depois que o modal fechou e a lista terminou de recarregar
  // (os botões da linha ficam desabilitados enquanto carrega).
  useEffect(() => {
    if (modal || carregando || !focoPendente.current) return;
    const { id } = focoPendente.current;
    focoPendente.current = null;
    const botaoLinha = id
      ? [
          ...(listaRef.current?.querySelectorAll("[data-regiao-id]") ?? []),
        ].find((el) => el.dataset.regiaoId === id)
      : null;
    [
      botaoLinha,
      acionadorRef.current,
      bloqueado ? atualizarRef.current : null,
      novaRef.current,
      atualizarRef.current,
      buscaRef.current,
    ]
      .find((el) => el?.isConnected && !el.disabled)
      ?.focus();
  }, [modal, carregando, bloqueado, lista]);

  function carregar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  function abrirModal(regiao, acionador) {
    if (modal) return;
    acionadorRef.current = acionador;
    setSucesso("");
    setModal({ regiao, chave: (modal?.chave ?? 0) + 1 });
  }

  // Gravação confirmada: só aqui a lista é relida e a mensagem de sucesso
  // aparece. Falha da releitura nunca repete a escrita.
  function aoSalvarRegiao({ dados }) {
    gravadoAguardaLeitura.current = true;
    setSucesso("Região salva. Os vínculos existentes foram preservados.");
    focoPendente.current = { id: dados?.id ?? modal?.regiao?.id ?? null };
    carregar();
  }

  function aoFecharModal({ salvo } = {}) {
    if (!salvo) focoPendente.current = { id: modal?.regiao?.id ?? null };
    setModal(null);
  }

  if (!admin)
    return (
      <p role="alert">Somente ADMIN pode administrar o catálogo de regiões.</p>
    );
  return (
    <section className="admin-regioes" aria-labelledby="titulo-regioes">
      <header className="admin-page-head">
        <h1 id="titulo-regioes">Regiões</h1>
        <p>
          Catálogo de classificação dos patrimônios. Cadastre somente
          referências validadas documentalmente.
        </p>
      </header>
      <div className="admin-regioes-toolbar">
        <form
          className="admin-regioes-busca"
          onSubmit={(e) => {
            e.preventDefault();
            setCarregando(true);
            setConsulta({ busca: busca.trim(), pagina: 1 });
          }}
        >
          <label>
            Buscar região
            <input
              ref={buscaRef}
              type="search"
              placeholder="Nome ou parte do nome"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              maxLength={100}
            />
          </label>
          <button type="submit" className="btn-outline">
            Buscar
          </button>
        </form>
        <div className="admin-regioes-acoes">
          <button
            ref={novaRef}
            type="button"
            className="btn-solid"
            disabled={carregando || bloqueado}
            onClick={(event) => abrirModal(null, event.currentTarget)}
          >
            Nova região
          </button>
          <button
            ref={atualizarRef}
            type="button"
            className="btn-outline"
            onClick={carregar}
          >
            Atualizar regiões
          </button>
        </div>
      </div>
      {erro && <p role="alert">{erro}</p>}
      {sucesso && <p role="status">{sucesso}</p>}
      {carregando && <p role="status">Carregando regiões…</p>}
      {!carregando && !erro && lista.itens.length === 0 && (
        <p>Nenhuma região encontrada. O catálogo pode permanecer vazio.</p>
      )}
      <ul className="admin-regioes-lista" ref={listaRef}>
        {lista.itens.map((r) => (
          <li key={r.id}>
            <div className="admin-regioes-info">
              <h2>{r.nome}</h2>
              <p>
                <span className="admin-regioes-status" data-ativo={r.ativo}>
                  {r.ativo ? "Ativa" : "Inativa"}
                </span>{" "}
                <span>{r.slug}</span>
              </p>
              {r.descricao && <p>{r.descricao}</p>}
            </div>
            <button
              type="button"
              className="btn-outline"
              data-regiao-id={r.id}
              disabled={carregando || bloqueado}
              aria-label={`Editar região ${r.nome}`}
              onClick={(event) => abrirModal(r, event.currentTarget)}
            >
              Editar região
            </button>
          </li>
        ))}
      </ul>
      <nav aria-label="Paginação das regiões" className="admin-regioes-acoes">
        <button
          className="btn-outline"
          type="button"
          disabled={consulta.pagina <= 1 || carregando}
          onClick={() => {
            setCarregando(true);
            setConsulta({ ...consulta, pagina: consulta.pagina - 1 });
          }}
        >
          Anterior
        </button>
        <span>
          Página {consulta.pagina} de{" "}
          {Math.max(1, lista.paginacao.totalPaginas)}
        </span>
        <button
          className="btn-outline"
          type="button"
          disabled={
            consulta.pagina >= lista.paginacao.totalPaginas || carregando
          }
          onClick={() => {
            setCarregando(true);
            setConsulta({ ...consulta, pagina: consulta.pagina + 1 });
          }}
        >
          Próxima
        </button>
      </nav>

      {modal && (
        <Suspense fallback={<p role="status">Abrindo editor…</p>}>
          <EditarRegiaoModal
            key={modal.chave}
            regiao={modal.regiao}
            bloqueado={bloqueado}
            onSalvo={aoSalvarRegiao}
            onBloquear={(status, mensagem) => {
              setBloqueado(true);
              setErro(mensagem);
            }}
            onClose={aoFecharModal}
          />
        </Suspense>
      )}
    </section>
  );
}
