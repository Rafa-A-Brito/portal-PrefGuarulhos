import useLimiteAdministrativo from "../../../hooks/useLimiteAdministrativo.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PlusIcon,
  PencilIcon,
  ArchiveBoxArrowDownIcon,
  CheckBadgeIcon,
} from "@heroicons/react/24/outline";
import { CATEGORIA_META } from "../../../features/categoriaMeta";
import { useAuth } from "../../../hooks/useAuth";
import { useErroModal } from "../../../hooks/useErroModal";
import { listarCategorias } from "../../../services/patrimoniosApi";
import * as adminApi from "../../../services/adminApi";
import EditarPatrimonioModal from "../components/EditarPatrimonioModal";

const ROTULO_STATUS = {
  RASCUNHO: "Rascunho",
  PUBLICADO: "Publicado",
  ARQUIVADO: "Arquivado",
};

// O formulário de criação/edição vive em components/PatrimonioEditor.jsx e é o
// mesmo usado no modal da página pública de detalhe (D3E). Aqui ele aparece
// dentro de EditarPatrimonioModal (o mesmo modal da ficha pública). Esta página
// cuida da lista, dos filtros/legenda, de publicar/arquivar e de abrir o modal.
export default function AdminPatrimonios() {
  const { usuario } = useAuth();
  const { mostrarErro } = useErroModal();
  const eAdmin = usuario?.perfil === "ADMIN";
  const podeEditar = (p) =>
    eAdmin || (usuario?.perfil === "EDITOR" && p.status === "RASCUNHO");

  const [patrimonios, setPatrimonios] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [avisoLista, setAvisoLista] = useState(null);

  // editor: null = fechado; senão { chave, idInicial, nome } (idInicial é
  // "novo" ou o UUID). `chave` força um modal novo a cada abertura.
  // `editandoIdRef` acompanha o UUID atual (muda quando um "novo" é criado) e
  // `gatilhoRef` o botão que abriu o modal, para devolver o foco ao fechar.
  const [editor, setEditor] = useState(null);
  const acaoRef = useRef(false);
  const esperaPublicacao = useLimiteAdministrativo("publicacao");
  const editandoIdRef = useRef(null);
  const gatilhoRef = useRef(null);
  const tabelaRef = useRef(null);
  const novoRef = useRef(null);
  const pedidoLista = useRef(0);
  const [acaoEmAndamento, setAcaoEmAndamento] = useState(null);
  const [erroAcao, setErroAcao] = useState(null);

  const ocupado = acaoEmAndamento !== null;

  const contagemPorCategoria = useMemo(
    () =>
      patrimonios.reduce((acc, p) => {
        acc[p.categoria] = (acc[p.categoria] || 0) + 1;
        return acc;
      }, {}),
    [patrimonios],
  );

  // `silencioso`: recarga depois de uma gravação. A tabela (e a posição da
  // rolagem) continuam na tela, sem "Carregando..."; se a recarga falhar, a
  // lista anterior é mantida e só um aviso é mostrado.
  const carregarPatrimonios = useCallback(
    async ({ silencioso = false } = {}) => {
      const pedido = ++pedidoLista.current;
      if (!silencioso) {
        setCarregando(true);
        setErro(null);
      }

      try {
        const [lista, cats] = await Promise.all([
          adminApi.listarPatrimoniosAdmin(),
          listarCategorias(),
        ]);
        if (pedido !== pedidoLista.current) return;
        setPatrimonios(lista);
        setCategorias(cats);
        setErro(null);
        setAvisoLista(null);
      } catch (err) {
        if (pedido !== pedidoLista.current) return;
        if (silencioso) {
          setAvisoLista(
            "As alterações foram gravadas, mas não foi possível atualizar a listagem. Recarregue a página para conferir.",
          );
        } else {
          setErro("Não foi possível carregar os patrimônios.");
        }
        mostrarErro(err, { origem: "AdminPatrimonios › carregar" });
      } finally {
        if (!silencioso) setCarregando(false);
      }
    },
    [mostrarErro],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregarPatrimonios();
    return () => {
      // Contador de pedidos, não um nó DOM: invalida também recargas recentes.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      pedidoLista.current++;
    };
  }, [carregarPatrimonios]);

  function abrirEditor(idInicial, nome, gatilho) {
    setErroAcao(null);
    editandoIdRef.current = idInicial;
    gatilhoRef.current = gatilho ?? null;
    setEditor((atual) => ({
      chave: (atual?.chave ?? 0) + 1,
      idInicial,
      nome,
    }));
  }

  function abrirNovo(evento) {
    if (ocupado || editor) return;
    abrirEditor("novo", undefined, evento.currentTarget);
  }

  function abrirEdicao(resumo, evento) {
    if (ocupado || editor) return;
    if (resumo.status && !podeEditar(resumo)) {
      setErroAcao("Editores só podem editar patrimônios em rascunho.");
      return;
    }
    // O editor busca o detalhe e revalida o status (rascunho x ADMIN).
    abrirEditor(resumo.uuid, resumo.nome, evento.currentTarget);
  }

  // Modal fechado. Se algo foi gravado na hora (criação, imagem, referência,
  // ligação) sem passar pelo Salvar final, a lista é atualizada em silêncio.
  function aoFecharModal({ atualizar } = {}) {
    setEditor(null);
    if (atualizar) void carregarPatrimonios({ silencioso: true });
  }

  // Para onde o foco volta ao fechar: o botão "Editar" da linha (estável
  // mesmo se a lista foi recarregada); senão o gatilho original; senão a
  // própria tabela ou o botão "Novo patrimônio".
  const resolverRetornoFoco = useCallback(() => {
    const livre = (el) => el && el.isConnected && !el.disabled;
    const id = editandoIdRef.current;
    const botaoLinha =
      id && id !== "novo"
        ? [
            ...(tabelaRef.current?.querySelectorAll("[data-editar-uuid]") ??
              []),
          ].find((el) => el.dataset.editarUuid === id)
        : null;
    return (
      [botaoLinha, gatilhoRef.current, tabelaRef.current, novoRef.current].find(
        livre,
      ) ?? null
    );
  }, []);

  // ===== Publicar / arquivar (somente ADMIN) =====

  async function mudarStatus(patrimonio, acao) {
    if (!eAdmin || ocupado || acaoRef.current || esperaPublicacao) return;
    const publicar = acao === "publicar";
    const confirmou = window.confirm(
      publicar
        ? `Publicar "${patrimonio.nome}"? Ele passa a aparecer no site público.`
        : `Arquivar "${patrimonio.nome}"? Ele deixa de aparecer no site público.`,
    );
    if (!confirmou) return;

    acaoRef.current = true;
    setAcaoEmAndamento(patrimonio.uuid);

    try {
      if (publicar) await adminApi.publicarPatrimonio(patrimonio.uuid);
      else await adminApi.arquivarPatrimonio(patrimonio.uuid);

      await carregarPatrimonios({ silencioso: true });
    } catch (err) {
      mostrarErro(err, {
        origem: `AdminPatrimonios › ${acao}`,
        mensagem: publicar
          ? "Não foi possível publicar. Confira se o cadastro está completo."
          : "Não foi possível arquivar o patrimônio.",
      });
    } finally {
      acaoRef.current = false;
      setAcaoEmAndamento(null);
    }
  }

  return (
    <div>
      <div className="admin-page-head admin-page-head-row">
        <div>
          <h1>Patrimônios</h1>
          <p>
            O site público mostra só os patrimônios publicados; novos cadastros
            começam como rascunho.
          </p>
        </div>

        <button
          type="button"
          className="btn-solid"
          ref={novoRef}
          disabled={ocupado || carregando}
          onClick={abrirNovo}
        >
          <PlusIcon width={16} height={16} />
          Novo patrimônio
        </button>
      </div>

      {erroAcao && (
        <p className="admin-form-erro" role="alert">
          {erroAcao}
        </p>
      )}

      {avisoLista && (
        <p className="admin-form-erro" role="alert">
          {avisoLista}
        </p>
      )}

      {editor && (
        <EditarPatrimonioModal
          key={editor.chave}
          uuid={editor.idInicial}
          nome={editor.nome}
          categorias={categorias.length > 0 ? categorias : undefined}
          onSalvo={() => carregarPatrimonios({ silencioso: true })}
          onCriado={() => carregarPatrimonios({ silencioso: true })}
          onIdChange={(id) => {
            editandoIdRef.current = id;
          }}
          onClose={aoFecharModal}
          retornoFoco={resolverRetornoFoco}
        />
      )}

      {/* Legenda: cada categoria tem a sua cor (veja admin-extras.css) */}
      <div className="admin-cat-legenda" aria-label="Legenda das categorias">
        {categorias.map((c) => (
          <span key={c.id} className="admin-cat" data-cat={c.slug}>
            {c.nome} · {contagemPorCategoria[c.slug] || 0}
          </span>
        ))}
      </div>

      {carregando ? (
        <p className="empty-state">Carregando patrimônios...</p>
      ) : erro ? (
        <p className="empty-state">{erro}</p>
      ) : (
        <div
          className="admin-patrimonios-tabela"
          ref={tabelaRef}
          role="region"
          aria-label="Lista de patrimônios"
          tabIndex={0}
          onFocusCapture={(evento) => {
            if (evento.target.matches("button")) {
              evento.target.scrollIntoView({
                block: "nearest",
                inline: "nearest",
              });
            }
          }}
        >
          <table className="admin-table admin-table--cards">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Categoria</th>
                <th>Bairro</th>
                <th>Status</th>
                <th aria-label="Ações" />
              </tr>
            </thead>
            <tbody>
              {patrimonios.length === 0 && (
                <tr>
                  <td colSpan={5}>Nenhum patrimônio cadastrado.</td>
                </tr>
              )}
              {patrimonios.map((p) => (
                <tr key={p.uuid} data-cat={p.categoria}>
                  <td>{p.nome}</td>
                  <td data-label="Categoria">
                    <span className="admin-cat" data-cat={p.categoria}>
                      {CATEGORIA_META[p.categoria]?.label ?? p.categoria}
                    </span>
                  </td>
                  <td data-label="Bairro">{p.bairro || "—"}</td>
                  <td data-label="Status">
                    <span className={`admin-status admin-status--${p.status}`}>
                      {ROTULO_STATUS[p.status] ?? p.status}
                    </span>
                  </td>
                  <td data-label="Ações">
                    <div className="admin-table-acoes">
                      <button
                        type="button"
                        aria-label={
                          podeEditar(p)
                            ? `Editar ${p.nome}`
                            : `Editar ${p.nome}: editores só podem editar rascunhos`
                        }
                        title={
                          podeEditar(p)
                            ? "Editar"
                            : "Editores só podem editar rascunhos"
                        }
                        data-editar-uuid={p.uuid}
                        disabled={!podeEditar(p) || ocupado}
                        onClick={(evento) => abrirEdicao(p, evento)}
                      >
                        <PencilIcon width={16} height={16} />
                      </button>

                      {eAdmin && p.status !== "PUBLICADO" && (
                        <button
                          type="button"
                          aria-label={`Publicar ${p.nome}`}
                          title="Publicar"
                          disabled={ocupado || !!esperaPublicacao}
                          onClick={() => mudarStatus(p, "publicar")}
                        >
                          <CheckBadgeIcon width={16} height={16} />
                        </button>
                      )}

                      {eAdmin && p.status !== "ARQUIVADO" && (
                        <button
                          type="button"
                          aria-label={`Arquivar ${p.nome}`}
                          title="Arquivar"
                          disabled={ocupado || !!esperaPublicacao}
                          onClick={() => mudarStatus(p, "arquivar")}
                        >
                          <ArchiveBoxArrowDownIcon width={16} height={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
