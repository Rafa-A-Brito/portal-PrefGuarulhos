import { useEffect, useRef, useState } from "react";
import { InformationCircleIcon } from "@heroicons/react/24/outline";
import {
  listarFeedback,
  resumirFeedback,
  detalharFeedback,
  erroFeedbackAdmin,
} from "../../../services/feedbackApi";
import {
  dataBr,
  dataHoraFeedback,
  filtrosFeedback,
  periodoFeedback,
  quantidadeFeedback,
  TIPOS,
} from "../feedbackDashboard";
import FeedbackDashboard from "../components/FeedbackDashboard";
import FiltrosFeedback from "../components/FiltrosFeedback";
import styles from "./AdminFeedback.module.css";

const TipoChip = ({ tipo }) => (
  <span className={styles.chip} data-tipo={tipo}>
    <i aria-hidden="true" />
    {TIPOS[tipo]}
  </span>
);
function Falha({ erro, repetir }) {
  return (
    <div role="alert" className={`${styles.estado} ${styles.estadoErro}`}>
      <p>{erro.mensagem}</p>
      {![401, 403, 404].includes(erro.status) && (
        <button className="btn-outline" type="button" onClick={repetir}>
          Tentar novamente
        </button>
      )}
    </div>
  );
}
function Detalhe({ id, fechar }) {
  const dialog = useRef(null),
    titulo = useRef(null);
  const [revisao, setRevisao] = useState(0),
    [resultado, setResultado] = useState(null);
  useEffect(() => {
    const modal = dialog.current,
      anterior = document.activeElement,
      overflow = document.body.style.overflow;
    modal.showModal();
    titulo.current.focus();
    document.body.style.overflow = "hidden";
    return () => {
      modal.close();
      document.body.style.overflow = overflow;
      if (anterior?.isConnected) anterior.focus();
    };
  }, []);
  useEffect(() => {
    const c = new AbortController();
    detalharFeedback(id, c.signal)
      .then((dados) => {
        if (!c.signal.aborted) setResultado({ revisao, dados });
      })
      .catch((e) => {
        if (!c.signal.aborted)
          setResultado({ revisao, erro: erroFeedbackAdmin(e) });
      });
    return () => c.abort();
  }, [id, revisao]);
  const carregando = resultado?.revisao !== revisao,
    r = !carregando && resultado.dados?.registro;
  function manterFoco(e) {
    if (e.key !== "Tab") return;
    const itens = [
        ...dialog.current.querySelectorAll(
          'button:not(:disabled), [tabindex="0"]',
        ),
      ],
      primeiro = itens[0],
      ultimo = itens.at(-1);
    if (
      e.shiftKey &&
      [primeiro, titulo.current].includes(document.activeElement)
    ) {
      e.preventDefault();
      ultimo?.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primeiro?.focus();
    }
  }
  return (
    <dialog
      ref={dialog}
      className={styles.modal}
      aria-labelledby="feedback-detalhe-titulo"
      onKeyDown={manterFoco}
      onCancel={(e) => {
        e.preventDefault();
        fechar();
      }}
    >
      <div className={styles.cabecalhoModal}>
        <h2 id="feedback-detalhe-titulo" tabIndex={-1} ref={titulo}>
          Detalhes do feedback
        </h2>
        <button className="btn-outline" type="button" onClick={fechar}>
          Fechar detalhes
        </button>
      </div>
      {carregando ? (
        <p role="status" className={styles.estado}>
          Carregando detalhe…
        </p>
      ) : resultado.erro ? (
        <Falha erro={resultado.erro} repetir={() => setRevisao((v) => v + 1)} />
      ) : !resultado.dados.disponivel ? (
        <p role="status" className={styles.estado}>
          Consulta de feedback desativada.
        </p>
      ) : (
        <>
          {resultado.dados.demonstracao && (
            <p className={styles.estado}>
              Demonstração: dados fictícios em memória, descartados ao
              reiniciar.
            </p>
          )}
          <dl className={styles.metadados}>
            <div>
              <dt>Data e hora · America/Sao_Paulo</dt>
              <dd>
                <time dateTime={r.createdAt}>
                  {dataHoraFeedback(r.createdAt)}
                </time>
              </dd>
            </div>
            <div>
              <dt>Tipo</dt>
              <dd>
                <TipoChip tipo={r.tipo} />
              </dd>
            </div>
          </dl>
          <h3>Comentário</h3>
          <div
            className={styles.mensagem}
            data-tipo={r.tipo}
            tabIndex={0}
            role="region"
            aria-label="Comentário completo"
          >
            {r.mensagem}
          </div>
        </>
      )}
    </dialog>
  );
}

export default function AdminFeedback() {
  const [form, setForm] = useState(periodoFeedback);
  const [consulta, setConsulta] = useState(() => ({
    filtros: filtrosFeedback(periodoFeedback()),
    pagina: 1,
    revisao: 0,
  }));
  const [lista, setLista] = useState(null),
    [resumo, setResumo] = useState(null),
    [erroFiltro, setErroFiltro] = useState("");
  const [selecionado, setSelecionado] = useState(null),
    [agora, setAgora] = useState(Date.now);
  const filtroRef = useRef(null);
  const listaRef = useRef(null);
  useEffect(() => {
    const c = new AbortController(),
      { inicio, fim, tipo } = consulta.filtros;
    const filtros = { inicio, fim, ...(tipo && { tipo }) };
    listarFeedback(
      { ...filtros, pagina: consulta.pagina, limite: 20 },
      c.signal,
    )
      .then((dados) => {
        if (c.signal.aborted) return;
        if (
          dados.disponivel &&
          consulta.pagina > Math.max(1, dados.paginacao.totalPaginas)
        ) {
          setConsulta((q) =>
            q === consulta
              ? {
                  ...q,
                  pagina: Math.max(
                    1,
                    Math.min(10000, dados.paginacao.totalPaginas),
                  ),
                }
              : q,
          );
          return;
        }
        setLista({ consulta, dados });
      })
      .catch((e) => {
        if (!c.signal.aborted)
          setLista({ consulta, erro: erroFeedbackAdmin(e) });
      });
    return () => c.abort();
  }, [consulta]);
  useEffect(() => {
    const c = new AbortController();
    resumirFeedback(consulta.filtros, c.signal)
      .then((dados) => {
        if (!c.signal.aborted)
          setResumo({
            filtros: consulta.filtros,
            revisao: consulta.revisao,
            dados,
          });
      })
      .catch((e) => {
        if (!c.signal.aborted)
          setResumo({
            filtros: consulta.filtros,
            revisao: consulta.revisao,
            erro: erroFeedbackAdmin(e),
          });
      });
    return () => c.abort();
  }, [consulta.filtros, consulta.revisao]);
  useEffect(() => {
    const timer = setInterval(() => setAgora(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const carregandoLista = lista?.consulta !== consulta;
  const carregandoResumo =
    resumo?.filtros !== consulta.filtros ||
    resumo?.revisao !== consulta.revisao;
  const l = !carregandoLista && lista.dados,
    r = !carregandoResumo && resumo.dados;
  const erroAcesso = [lista, resumo].find(
    (e) =>
      e &&
      [401, 403].includes(e.erro?.status) &&
      (e.consulta === consulta ||
        (e.filtros === consulta.filtros && e.revisao === consulta.revisao)),
  )?.erro;
  const desativado = l?.disponivel === false || r?.disponivel === false;
  const erroComum =
    !carregandoLista &&
    !carregandoResumo &&
    lista.erro &&
    resumo.erro &&
    lista.erro.status === resumo.erro.status &&
    lista.erro.mensagem === resumo.erro.mensagem
      ? lista.erro
      : null;
  const atualizar = () => {
    setSelecionado(null);
    setConsulta((q) => ({ ...q, revisao: q.revisao + 1 }));
  };
  const antigo = [l, r].some(
    (d) => d?.disponivel && agora - Date.parse(d.meta.geradoEm) >= 300000,
  );
  const divergente =
    l?.disponivel && r?.disponivel && String(l.paginacao.total) !== r.total;
  function aplicar(e) {
    e.preventDefault();
    try {
      const filtros = filtrosFeedback(form);
      setErroFiltro("");
      setSelecionado(null);
      setConsulta({ filtros, pagina: 1, revisao: 0 });
    } catch (e) {
      setErroFiltro(e.message);
      filtroRef.current?.focus();
    }
  }
  function limpar() {
    const inicial = periodoFeedback();
    setForm(inicial);
    setErroFiltro("");
    setSelecionado(null);
    setConsulta({ filtros: filtrosFeedback(inicial), pagina: 1, revisao: 0 });
  }
  function paginar(pagina) {
    listaRef.current?.focus();
    setConsulta((q) => ({ ...q, pagina }));
  }
  return (
    <div className={styles.pagina}>
      <header className="admin-page-head">
        <h1>Feedback do portal</h1>
        <p>
          Consulte contribuições ainda retidas. Datas no formato brasileiro, no
          fuso America/Sao_Paulo.
        </p>
      </header>
      <FiltrosFeedback
        form={form}
        setForm={setForm}
        erro={erroFiltro}
        inputRef={filtroRef}
        aplicar={aplicar}
        limpar={limpar}
        atualizar={atualizar}
        exibirGranularidade={false}
      />
      <p className={styles.recorte}>
        Recorte aplicado: {dataBr(consulta.filtros.inicio)} a{" "}
        {dataBr(consulta.filtros.fim)} ·{" "}
        {TIPOS[consulta.filtros.tipo] || "Todos os tipos"}.
      </p>
      {erroAcesso ? (
        <Falha erro={erroAcesso} />
      ) : desativado ? (
        <p role="status" className={styles.estado}>
          <InformationCircleIcon width={22} height={22} aria-hidden="true" />
          Consulta de feedback desativada. Os dados não estão disponíveis.
        </p>
      ) : erroComum ? (
        <Falha erro={erroComum} repetir={atualizar} />
      ) : (
        <>
          {(l?.demonstracao || r?.demonstracao) && (
            <p role="status" className={styles.estado}>
              Demonstração: dados fictícios em memória, descartados ao
              reiniciar.
            </p>
          )}
          {(antigo || divergente) && (
            <p role="status" className={styles.estado}>
              Dados desatualizados ou consultados em instantes diferentes. Use
              “Atualizar dados” para consultar novamente.
            </p>
          )}
          {carregandoResumo ? (
            <p role="status" className={styles.estado}>
              Carregando resumo…
            </p>
          ) : resumo.erro ? (
            <Falha erro={resumo.erro} repetir={atualizar} />
          ) : (
            r?.disponivel && (
              <>
                <div className={styles.painel}>
                  <FeedbackDashboard dados={r} exibirGraficos={false} />
                  <p className={styles.nota}>
                    Resumo consultado em {dataHoraFeedback(r.meta.geradoEm)}.
                  </p>
                </div>
              </>
            )
          )}
          <section aria-labelledby="feedback-lista" className={styles.painel}>
            <h2 id="feedback-lista" ref={listaRef} tabIndex={-1}>
              Contribuições
            </h2>
            <p role="status" aria-atomic="true" className={styles.anuncio}>
              {l?.disponivel &&
                (l.itens.length === 0
                  ? "Lista atualizada: nenhum resultado nesta página."
                  : `Lista atualizada: ${quantidadeFeedback(String(l.paginacao.total))} contribuições; página atual: ${l.paginacao.pagina}, de ${quantidadeFeedback(String(l.paginacao.totalPaginas))}.`)}
            </p>
            {carregandoLista ? (
              <p role="status" className={styles.estado}>
                Carregando lista…
              </p>
            ) : lista.erro ? (
              <Falha erro={lista.erro} repetir={atualizar} />
            ) : (
              l?.disponivel && (
                <>
                  <p className={styles.nota}>
                    Lista consultada em {dataHoraFeedback(l.meta.geradoEm)}.
                    Lista e resumo são consultas independentes; podem refletir
                    novos envios ou expiração entre as leituras.
                  </p>
                  {l.itens.length === 0 ? (
                    <p className={styles.estado}>
                      Nenhum registro nesta página do recorte.
                    </p>
                  ) : (
                    <div
                      className={`${styles.rolagem} ${styles.rolagemLista}`}
                      tabIndex={0}
                      role="region"
                      aria-label="Lista de feedbacks"
                    >
                      <table className={`admin-table ${styles.lista}`}>
                        <caption>
                          Mais recentes primeiro, na ordem fornecida pelo
                          servidor
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Data e hora</th>
                            <th scope="col">Tipo</th>
                            <th scope="col">Detalhes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {l.itens.map((i) => (
                            <tr key={i.id}>
                              <td>
                                <time dateTime={i.createdAt}>
                                  {dataHoraFeedback(i.createdAt)}
                                </time>
                              </td>
                              <td>
                                <TipoChip tipo={i.tipo} />
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn-outline"
                                  aria-label={`Detalhes de ${TIPOS[i.tipo]} em ${dataHoraFeedback(i.createdAt)}`}
                                  onClick={() => setSelecionado(i.id)}
                                >
                                  Detalhes
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {l.paginacao.totalPaginas > 0 && (
                    <nav
                      className={styles.paginacao}
                      aria-label="Paginação de feedback"
                    >
                      <button
                        className="btn-outline"
                        disabled={consulta.pagina === 1}
                        onClick={() => paginar(consulta.pagina - 1)}
                      >
                        Anterior
                      </button>
                      <span>
                        Página {l.paginacao.pagina} de{" "}
                        {quantidadeFeedback(String(l.paginacao.totalPaginas))} ·{" "}
                        {quantidadeFeedback(String(l.paginacao.total))}{" "}
                        registros
                      </span>
                      <button
                        className="btn-outline"
                        disabled={
                          consulta.pagina >= l.paginacao.totalPaginas ||
                          consulta.pagina >= 10000
                        }
                        onClick={() => paginar(consulta.pagina + 1)}
                      >
                        Próxima
                      </button>
                    </nav>
                  )}
                </>
              )
            )}
          </section>
        </>
      )}
      {selecionado && !erroAcesso && !desativado && (
        <Detalhe
          key={selecionado}
          id={selecionado}
          fechar={() => setSelecionado(null)}
        />
      )}
    </div>
  );
}
