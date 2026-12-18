import useLimiteAdministrativo from "../../../hooks/useLimiteAdministrativo.js";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  PlusIcon,
  ShieldCheckIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import { useErroModal } from "../../../hooks/useErroModal";
import { useAuth } from "../../../hooks/useAuth";
const EditarUsuarioModal = lazy(
  () => import("../components/EditarUsuarioModal"),
);
import * as adminApi from "../../../services/adminApi";

const ROTULO_PERFIL = { ADMIN: "Administrador", EDITOR: "Editor" };
const LIMITE = 20;

export default function AdminUsuarios() {
  const { mostrarErro } = useErroModal();
  const { usuario } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [paginacao, setPaginacao] = useState(null);
  const [pagina, setPagina] = useState(1);
  const [busca, setBusca] = useState("");
  const [filtros, setFiltros] = useState({ busca: "", role: "", ativo: "" });
  const [revisao, setRevisao] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erroLista, setErroLista] = useState(null);
  const [avisoSincronizacao, setAvisoSincronizacao] = useState(false);
  const [sucesso, setSucesso] = useState("");
  // modal: null (fechado) ou { usuarioId, chave }. usuarioId null = novo.
  const [modal, setModal] = useState(null);
  const [alterandoStatus, setAlterandoStatus] = useState(null);
  const ocupado = alterandoStatus !== null || modal !== null;
  const acionadorRef = useRef(null);
  const focoPendente = useRef(null);
  const silenciosoRef = useRef(false);
  const tabelaRef = useRef(null);
  const novoRef = useRef(null);
  const buscaRef = useRef(null);
  const esperaContas = useLimiteAdministrativo("contas");
  const statusRef = useRef(false);

  // Depois de fechar o modal e terminar a releitura, devolve o foco ao botão
  // Editar da conta (se ainda existir na lista), ao acionador, a "Novo
  // usuário" ou à busca.
  useEffect(() => {
    if (modal || carregando || atualizando || !focoPendente.current) return;
    const { id } = focoPendente.current;
    focoPendente.current = null;
    const botaoLinha = id
      ? [
          ...(tabelaRef.current?.querySelectorAll("[data-usuario-id]") ?? []),
        ].find((el) => el.dataset.usuarioId === id)
      : null;
    [botaoLinha, acionadorRef.current, novoRef.current, buscaRef.current]
      .find((el) => el?.isConnected && !el.disabled)
      ?.focus();
  }, [modal, carregando, atualizando, usuarios]);

  useEffect(() => {
    const controller = new AbortController();
    // Releitura silenciosa (depois de gravar): a tabela permanece na tela.
    const silencioso = silenciosoRef.current;
    silenciosoRef.current = false;
    const params = { pagina, limite: LIMITE };
    for (const [campo, valor] of Object.entries(filtros)) {
      if (valor !== "") params[campo] = valor;
    }
    adminApi
      .listarUsuarios(params, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        // Um filtro/status alterado pode remover o último item desta página.
        if (pagina > Math.max(1, data.paginacao.totalPaginas)) {
          silenciosoRef.current = silencioso;
          setPagina(Math.max(1, data.paginacao.totalPaginas));
          return;
        }
        setUsuarios(data.itens);
        setPaginacao(data.paginacao);
        setErroLista(null);
        setAvisoSincronizacao(false);
        setCarregando(false);
        setAtualizando(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (silencioso) {
          // A gravação já ocorreu: mantém a lista e oferece só nova leitura.
          setAvisoSincronizacao(true);
        } else {
          setErroLista(adminApi.extrairMensagemDeErro(err));
        }
        setCarregando(false);
        setAtualizando(false);
      });
    return () => controller.abort();
  }, [filtros, pagina, revisao]);

  function recarregar({ silencioso = false } = {}) {
    if (silencioso) {
      silenciosoRef.current = true;
      setAtualizando(true);
    } else {
      setCarregando(true);
      setErroLista(null);
    }
    setRevisao((atual) => atual + 1);
  }

  function filtrar(campo, valor) {
    setCarregando(true);
    setErroLista(null);
    setPagina(1);
    setFiltros((atuais) => ({ ...atuais, [campo]: valor }));
  }

  function mudarPagina(nova) {
    setCarregando(true);
    setPagina(nova);
  }

  function abrirModal(usuarioId, acionador) {
    if (modal) return;
    acionadorRef.current = acionador;
    setSucesso("");
    setModal({ usuarioId, chave: Date.now() });
  }

  // Gravação confirmada: só aqui a lista é relida. Falha da releitura nunca
  // repete a escrita; mostra aviso e oferece apenas nova leitura.
  function aoSalvarUsuario({ criado, dados }) {
    setSucesso(criado ? "Usuário criado." : "Usuário atualizado.");
    focoPendente.current = { id: dados?.id ?? modal?.usuarioId ?? null };
    recarregar({ silencioso: true });
  }

  function aoFecharModal({ salvo } = {}) {
    if (!salvo) focoPendente.current = { id: modal?.usuarioId ?? null };
    setModal(null);
  }

  async function alterarStatus(conta) {
    if (statusRef.current || esperaContas) return;
    if (conta.id === usuario?.id && conta.ativo) return;
    if (
      conta.ativo &&
      !window.confirm(
        `Desativar ${conta.nome}? Essa pessoa perderá o acesso ao painel imediatamente.`,
      )
    )
      return;
    statusRef.current = true;
    setAlterandoStatus(conta.id);
    setSucesso("");
    try {
      await adminApi.alterarStatusUsuario(conta.id, !conta.ativo);
      setSucesso("Situação do usuário atualizada.");
      recarregar({ silencioso: true });
    } catch (err) {
      mostrarErro(err, { origem: "AdminUsuarios › alterar status" });
    } finally {
      statusRef.current = false;
      setAlterandoStatus(null);
    }
  }

  return (
    <div className="admin-usuarios">
      <div className="admin-page-head admin-page-head-row">
        <div>
          <h1>Usuários</h1>
          <p>Gerencie os dados, o perfil e o acesso ao painel.</p>
        </div>
        <button
          type="button"
          className="btn-solid"
          ref={novoRef}
          onClick={(event) => abrirModal(null, event.currentTarget)}
          disabled={ocupado}
        >
          <PlusIcon width={16} height={16} /> Novo usuário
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
            onClick={() => recarregar({ silencioso: true })}
          >
            Atualizar lista
          </button>
        </div>
      )}
      <form
        className="admin-form"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          filtrar("busca", busca.trim());
        }}
      >
        <div className="admin-form-grid">
          <label>
            Buscar por nome ou e-mail
            <input
              ref={buscaRef}
              type="search"
              maxLength={254}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </label>
          <label>
            Perfil
            <select
              value={filtros.role}
              onChange={(e) => filtrar("role", e.target.value)}
            >
              <option value="">Todos os perfis</option>
              <option value="ADMIN">Administrador</option>
              <option value="EDITOR">Editor</option>
            </select>
          </label>
          <label>
            Situação
            <select
              value={filtros.ativo}
              onChange={(e) => filtrar("ativo", e.target.value)}
            >
              <option value="">Ativos e inativos</option>
              <option value="true">Ativo</option>
              <option value="false">Inativo</option>
            </select>
          </label>
        </div>
        <div className="admin-form-acoes">
          <button type="submit" className="btn-outline">
            Buscar
          </button>
        </div>
      </form>
      {carregando ? (
        <p role="status">Carregando usuários...</p>
      ) : erroLista ? (
        <div role="alert">
          <p>{erroLista}</p>
          <button type="button" className="btn-outline" onClick={recarregar}>
            Tentar novamente
          </button>
        </div>
      ) : usuarios.length === 0 ? (
        <p className="empty-state">Nenhum usuário encontrado.</p>
      ) : (
        <>
          <div className="admin-usuarios-tabela" ref={tabelaRef}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Perfil</th>
                  <th>Situação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((conta) => (
                  <tr key={conta.id}>
                    <td>
                      {conta.nome}
                      {conta.id === usuario?.id && " (você)"}
                    </td>
                    <td>{conta.email}</td>
                    <td>
                      <span
                        className={`admin-badge-perfil admin-badge-${conta.role === "ADMIN" ? "admin" : "tecnico"}`}
                      >
                        {conta.role === "ADMIN" ? (
                          <ShieldCheckIcon width={14} height={14} />
                        ) : (
                          <WrenchScrewdriverIcon width={14} height={14} />
                        )}
                        {ROTULO_PERFIL[conta.role]}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`admin-badge-perfil admin-usuario-${conta.ativo ? "ativo" : "inativo"}`}
                      >
                        {conta.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td>
                      <div className="admin-usuarios-acoes">
                        <button
                          type="button"
                          className="btn-outline"
                          data-usuario-id={conta.id}
                          disabled={ocupado}
                          onClick={(event) =>
                            abrirModal(conta.id, event.currentTarget)
                          }
                          aria-label={`Editar ${conta.nome}`}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={ocupado || !!esperaContas || conta.id === usuario?.id}
                          title={
                            conta.id === usuario?.id
                              ? "Você não pode desativar a própria conta."
                              : undefined
                          }
                          aria-label={`${conta.ativo ? "Desativar" : "Ativar"} ${conta.nome}`}
                          onClick={() => alterarStatus(conta)}
                        >
                          {alterandoStatus === conta.id
                            ? "Salvando..."
                            : conta.ativo
                              ? "Desativar"
                              : "Ativar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav
            className="admin-usuarios-paginacao"
            aria-label="Paginação de usuários"
          >
            <button
              type="button"
              className="btn-outline"
              disabled={pagina <= 1}
              onClick={() => mudarPagina(pagina - 1)}
            >
              Anterior
            </button>
            <span>
              Página {pagina} de {paginacao.totalPaginas} · {paginacao.total}{" "}
              usuários
            </span>
            <button
              type="button"
              className="btn-outline"
              disabled={pagina >= paginacao.totalPaginas}
              onClick={() => mudarPagina(pagina + 1)}
            >
              Próxima
            </button>
          </nav>
        </>
      )}
      {modal && (
        <Suspense fallback={<p role="status">Abrindo editor…</p>}>
          <EditarUsuarioModal
            key={modal.chave}
            usuarioId={modal.usuarioId}
            onSalvo={aoSalvarUsuario}
            onClose={aoFecharModal}
          />
        </Suspense>
      )}
    </div>
  );
}
