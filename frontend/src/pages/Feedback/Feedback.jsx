import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Navigate } from "react-router-dom";
import {
  HandThumbUpIcon,
  LightBulbIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon,
  PaperAirplaneIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon as AtencaoIcon,
  ClockIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/solid";
import {
  criarEnvioFeedback,
  enviarFeedback,
} from "../../services/feedbackPublicoApi";
import {
  feedbackAtivo,
  TIPOS_FEEDBACK,
  prepararFeedback,
  contarComentario,
  envioExpirou,
} from "../../utils/feedbackPublico";
import styles from "./Feedback.module.css";

const ICONES_TIPO = {
  ELOGIO: HandThumbUpIcon,
  SUGESTAO: LightBulbIcon,
  PROBLEMA: ExclamationTriangleIcon,
};
const DICAS_COMENTARIO = {
  ELOGIO: "O que funcionou bem para você?",
  SUGESTAO: "O que poderíamos melhorar ou incluir?",
  PROBLEMA: "O que não funcionou? Em qual página aconteceu?",
};
// Ícone de apoio visual da mensagem de status; a informação continua no texto.
const ESTADOS_ERRO = ["validacao", "rejeitado", "conflito", "aviso"];
const ESTADOS_ATENCAO = [
  "incerto",
  "limite",
  "servico",
  "expirado",
  "desativado",
];
function IconeStatus({ estado }) {
  const Icone =
    estado === "recebido"
      ? CheckCircleIcon
      : estado === "enviando"
        ? ClockIcon
        : ESTADOS_ERRO.includes(estado)
          ? ExclamationCircleIcon
          : ESTADOS_ATENCAO.includes(estado)
            ? AtencaoIcon
            : null;
  return Icone ? (
    <Icone
      className={styles.iconeStatus}
      width={24}
      height={24}
      aria-hidden="true"
    />
  ) : null;
}

function RotuloEnvio({ enviando, reenvio = false }) {
  const texto = reenvio ? "Reenviar o mesmo feedback" : "Enviar feedback";
  return (
    <span className={styles.rotuloEnvio}>
      <span className={styles.reservaEnvio} aria-hidden="true">
        <span className={styles.espacoIcone} />
        {texto}
      </span>
      <span>
        {enviando ? (
          <span className={styles.spinner} aria-hidden="true" />
        ) : (
          <PaperAirplaneIcon width={18} height={18} aria-hidden="true" />
        )}
        {enviando ? "Enviando..." : texto}
      </span>
    </span>
  );
}

// Notificação de sucesso: não modal, sem foco automático e sem anúncio próprio (a região role=status do formulário já anuncia).
const DURACAO_TOAST = 6000,
  SAIDA_TOAST = 220;
function NotificacaoSucesso({ demonstracao, aoFechar }) {
  const [saindo, setSaindo] = useState(false);
  const raiz = useRef(null),
    timer = useRef(null),
    saida = useRef(null),
    restante = useRef(DURACAO_TOAST),
    inicio = useRef(0);
  const sobre = useRef(false),
    foco = useRef(false),
    fechando = useRef(false),
    aoFecharRef = useRef(aoFechar);
  useEffect(() => {
    aoFecharRef.current = aoFechar;
  });
  const fechar = useCallback(() => {
    if (fechando.current) return;
    fechando.current = true;
    clearTimeout(timer.current);
    timer.current = null;
    const concluir = () => {
      saida.current = null;
      aoFecharRef.current(
        Boolean(raiz.current?.contains(document.activeElement)),
      );
    };
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      concluir();
      return;
    }
    setSaindo(true);
    saida.current = setTimeout(concluir, SAIDA_TOAST);
  }, []);
  const retomar = useCallback(() => {
    if (timer.current !== null || fechando.current) return;
    inicio.current = performance.now();
    timer.current = setTimeout(fechar, Math.max(restante.current, 0));
  }, [fechar]);
  const pausar = useCallback(() => {
    if (timer.current === null) return;
    restante.current = Math.max(
      0,
      restante.current - (performance.now() - inicio.current),
    );
    clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const avaliar = () => (sobre.current || foco.current ? pausar() : retomar());
  useEffect(() => {
    retomar();
    return () => {
      clearTimeout(timer.current);
      clearTimeout(saida.current);
      timer.current = null;
      saida.current = null;
    };
  }, [retomar]);
  useLayoutEffect(() => {
    const elemento = raiz.current,
      form = elemento.closest("form"),
      pagina = elemento.closest(".contato-pagina");
    let frame;
    const cruza = (a, b) =>
      b.width > 0 &&
      b.height > 0 &&
      a.left < b.right + 12 &&
      a.right > b.left - 12 &&
      a.top < b.bottom + 12 &&
      a.bottom > b.top - 12;
    const atualizar = () => {
      const caixa = form.getBoundingClientRect(),
        largura = Math.min(360, caixa.width);
      const altura = elemento.offsetHeight,
        viewport = window.visualViewport;
      const limite = document.documentElement.clientWidth || window.innerWidth;
      const topo = Math.max(
        caixa.top + 16,
        (document.querySelector(".navbar")?.getBoundingClientRect().bottom ??
          0) + 16,
      );
      // A faixa lateral termina junto ao formulário, sem avançar sobre os canais abaixo.
      const fim = Math.min(
        caixa.bottom - 16,
        Math.min(
          window.innerHeight,
          viewport ? viewport.height + viewport.offsetTop : window.innerHeight,
        ) - 24,
      );
      const candidato = {
        left: limite - 92 - largura,
        right: limite - 92,
        top: fim - altura,
        bottom: fim,
      };
      const focoAtual = document.activeElement;
      const obstaculos = [
        pagina?.querySelector(".contato-fab"),
        pagina?.querySelector(".contato-pop"),
        focoAtual && !elemento.contains(focoAtual)
          ? (focoAtual.closest("label") ?? focoAtual)
          : null,
      ].filter(Boolean);
      const livre =
        largura === 360 &&
        altura > 0 &&
        candidato.left >= caixa.right + 16 &&
        candidato.top >= topo &&
        !obstaculos.some((e) => cruza(candidato, e.getBoundingClientRect()));
      elemento.dataset.modo = livre ? "flutuante" : "inline";
      elemento.style.setProperty(
        "--toast-bottom",
        `${window.innerHeight - fim}px`,
      );
      // No fluxo, reserva espaço se uma superfície institucional cobrir esta linha.
      // Desconta a reserva anterior para não acumular deslocamento a cada medição.
      const reserva =
        parseFloat(elemento.style.getPropertyValue("--toast-desvio")) || 0;
      const atual = elemento.getBoundingClientRect();
      const linha = {
        left: atual.left,
        right: atual.right,
        top: atual.top - reserva,
        bottom: atual.bottom - reserva,
      };
      let desvio = 0;
      if (!livre) {
        for (const r of [
          pagina?.querySelector(".contato-fab"),
          pagina?.querySelector(".contato-pop"),
        ]
          .filter(Boolean)
          .map((e) => e.getBoundingClientRect())
          .sort((a, b) => a.top - b.top)) {
          if (cruza(linha, r)) {
            const passo = r.bottom + 16 - linha.top;
            desvio += passo;
            linha.top += passo;
            linha.bottom += passo;
          }
        }
      }
      elemento.style.setProperty("--toast-desvio", `${desvio}px`);
    };
    const agendar = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(atualizar);
    };
    atualizar();
    window.addEventListener("scroll", agendar, true);
    window.addEventListener("resize", agendar);
    window.visualViewport?.addEventListener("resize", agendar);
    window.visualViewport?.addEventListener("scroll", agendar);
    document.addEventListener("focusin", agendar);
    const tamanho =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(agendar);
    tamanho?.observe(form);
    tamanho?.observe(elemento);
    // Apenas filhos diretos da página (painel) e posição do FAB; não observa o corpo inteiro.
    let painelAtual;
    const observarPainel = () => {
      const atual = pagina?.querySelector(".contato-pop");
      if (atual && atual !== painelAtual)
        painel.observe(atual, { attributes: true, attributeFilter: ["style"] });
      painelAtual = atual;
      agendar();
    };
    const painel = new MutationObserver(observarPainel);
    if (pagina) painel.observe(pagina, { childList: true });
    const fab = pagina?.querySelector(".contato-fab");
    if (fab)
      painel.observe(fab, {
        attributes: true,
        attributeFilter: ["style", "aria-expanded"],
      });
    observarPainel();
    return () => {
      cancelAnimationFrame(frame);
      tamanho?.disconnect();
      painel.disconnect();
      window.removeEventListener("scroll", agendar, true);
      window.removeEventListener("resize", agendar);
      window.visualViewport?.removeEventListener("resize", agendar);
      window.visualViewport?.removeEventListener("scroll", agendar);
      document.removeEventListener("focusin", agendar);
    };
  }, []);
  const Icone = demonstracao ? InformationCircleIcon : CheckCircleIcon;
  return (
    <div
      ref={raiz}
      className={styles.toast}
      data-saindo={saindo ? "true" : undefined}
      data-demo={demonstracao ? "true" : undefined}
      role="group"
      aria-label={
        demonstracao ? "Notificação de demonstração" : "Notificação de envio"
      }
      onMouseEnter={() => {
        sobre.current = true;
        avaliar();
      }}
      onMouseLeave={() => {
        sobre.current = false;
        avaliar();
      }}
      onFocus={() => {
        foco.current = true;
        avaliar();
      }}
      onBlur={(e) => {
        foco.current = Boolean(raiz.current?.contains(e.relatedTarget));
        avaliar();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          fechar();
        }
      }}
    >
      <Icone
        className={styles.toastIcone}
        width={26}
        height={26}
        aria-hidden="true"
      />
      <div className={styles.toastTexto}>
        <p className={styles.toastTitulo}>
          {demonstracao
            ? "Demonstração concluída"
            : "Feedback enviado com sucesso!"}
        </p>
        <p>
          {demonstracao
            ? "Dados demonstrativos, apenas em memória; não houve gravação persistente."
            : "Agradecemos sua contribuição para melhorar o portal."}
        </p>
      </div>
      <button
        type="button"
        className={styles.toastFechar}
        aria-label="Fechar notificação"
        onClick={fechar}
      >
        <XMarkIcon width={20} height={20} aria-hidden="true" />
      </button>
    </div>
  );
}

function falhaPublica(error) {
  if (error.codigo === "AVISO_DESATUALIZADO")
    return {
      estado: "aviso",
      texto:
        "O aviso de privacidade mudou. O conteúdo foi preservado. Aguarde o aviso atualizado nesta página e revise-o antes de um novo envio.",
    };
  if (error.codigo === "CHAVE_REUTILIZADA")
    return {
      estado: "conflito",
      texto:
        "Não foi possível confirmar este envio: sua chave já está associada a outro conteúdo. Nenhuma nova chave será criada sem sua escolha.",
    };
  if (error.codigo === "ENVIO_EXPIRADO")
    return {
      estado: "expirado",
      texto:
        "A garantia de repetição de 24 horas terminou. A tentativa anterior pode ter sido recebida. Não reenviaremos automaticamente.",
    };
  if (error.codigo === "FEEDBACK_DESATIVADO")
    return {
      estado: "desativado",
      texto:
        "O recebimento de feedback está desativado. Seu comentário foi preservado; não há confirmação de recebimento.",
    };
  if (error.status === 429)
    return {
      estado: "limite",
      texto:
        "O limite temporário de envios foi atingido. Aguarde antes de tentar novamente; isso não garante que o serviço estará disponível.",
    };
  if (error.status === 400)
    return {
      estado: "rejeitado",
      texto:
        "O envio não foi aceito. Revise o tipo e os caracteres do comentário antes de uma nova tentativa.",
    };
  if (error.status === 413)
    return {
      estado: "rejeitado",
      texto:
        "O corpo do envio excedeu o limite permitido. Reduza o comentário antes de uma nova tentativa.",
    };
  if (error.status === 415)
    return {
      estado: "rejeitado",
      texto:
        "O formato do envio não foi aceito. O comentário foi preservado. Tente novamente após a atualização da página.",
    };
  if ([401, 403].includes(error.status))
    return {
      estado: "rejeitado",
      texto:
        "Este envio não foi autorizado pelo portal. O comentário foi preservado. Não é necessário fazer login para avaliar o portal.",
    };
  if (error.status >= 500)
    return {
      estado: "servico",
      texto:
        "O serviço de feedback está indisponível. Não foi possível confirmar o recebimento; a tentativa pode ter sido recebida.",
    };
  return {
    estado: "incerto",
    texto:
      "Não foi possível confirmar o recebimento. A tentativa pode ter sido recebida, mesmo se a conexão foi interrompida.",
  };
}

// Mantém links antigos funcionando; o único formulário público fica em Contato.
export default function Feedback() {
  return <Navigate to="/contato" replace />;
}

export function FormularioFeedback() {
  const [tipo, setTipo] = useState(""),
    [mensagem, setMensagem] = useState("");
  const [erros, setErros] = useState({}),
    [pendente, setPendente] = useState(null);
  const [resultado, setResultado] = useState({ estado: "pronto", texto: "" });
  const [confirmarEdicao, setConfirmarEdicao] = useState(false),
    [avisoMudou, setAvisoMudou] = useState(false);
  const [esperarAte, setEsperarAte] = useState(0),
    [agora, setAgora] = useState(Date.now);
  const [toast, setToast] = useState(null);
  const sequenciaToast = useRef(0);
  const ocupado = useRef(false),
    requisicao = useRef(null),
    montado = useRef(false);
  const tipoRef = useRef(null),
    mensagemRef = useRef(null),
    statusRef = useRef(null),
    decisaoRef = useRef(null);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      requisicao.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!pendente && esperarAte <= Date.now()) return;
    const timer = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pendente, esperarAte]);
  useEffect(() => {
    if (!["pronto", "validacao", "enviando"].includes(resultado.estado))
      statusRef.current?.focus();
  }, [resultado]);
  useEffect(() => {
    if (confirmarEdicao) decisaoRef.current?.focus();
  }, [confirmarEdicao]);

  const enviando = resultado.estado === "enviando";
  const reenviando = enviando && resultado.origem === "reenvio";
  const expirado =
    pendente &&
    !enviando &&
    (resultado.estado === "expirado" || envioExpirou(pendente, agora));
  const restante = Math.max(0, Math.ceil((esperarAte - agora) / 1000));
  const podeReenviar =
    pendente &&
    !expirado &&
    ["incerto", "limite", "servico"].includes(resultado.estado);
  const contador = contarComentario(mensagem);
  const nivelContador =
    contador > 2000 ? "excedido" : contador >= 1800 ? "alto" : "normal";
  const textoStatus = expirado
    ? falhaPublica({ codigo: "ENVIO_EXPIRADO" }).texto
    : resultado.texto;

  async function transmitir(envio, origem = "envio") {
    if (ocupado.current || Date.now() < esperarAte || !feedbackAtivo()) return;
    if (envioExpirou(envio)) {
      setResultado(falhaPublica({ codigo: "ENVIO_EXPIRADO" }));
      return;
    }
    ocupado.current = true;
    const controller = new AbortController();
    requisicao.current = controller;
    setToast(null);
    setResultado({ estado: "enviando", texto: "Enviando feedback…", origem });
    try {
      const r = await enviarFeedback(envio, { signal: controller.signal });
      if (!montado.current || requisicao.current !== controller) return;
      setPendente(null);
      setMensagem("");
      setTipo("");
      setErros({});
      setConfirmarEdicao(false);
      setResultado({
        estado: "recebido",
        texto: r.demonstracao
          ? "Demonstração: feedback recebido apenas em memória. São dados demonstrativos, descartados ao reiniciar; não houve gravação persistente no banco."
          : "Feedback recebido. Obrigado por ajudar a melhorar o portal.",
      });
      setToast({
        chave: ++sequenciaToast.current,
        demonstracao: Boolean(r.demonstracao),
      });
    } catch (error) {
      if (!montado.current || requisicao.current !== controller) return;
      const agora = Date.now();
      setAgora(agora);
      if (Number.isFinite(error.retryMs) && error.retryMs > 0)
        setEsperarAte(agora + error.retryMs);
      if (error.codigo === "AVISO_DESATUALIZADO") setAvisoMudou(true);
      setResultado(falhaPublica(error));
    } finally {
      if (requisicao.current === controller) {
        ocupado.current = false;
        requisicao.current = null;
      }
    }
  }
  function submeter(event) {
    event.preventDefault();
    if (
      ocupado.current ||
      pendente ||
      avisoMudou ||
      Date.now() < esperarAte ||
      !feedbackAtivo()
    )
      return;
    setToast(null);
    const validacao = prepararFeedback(tipo, mensagem);
    setErros(validacao.erros);
    if (Object.keys(validacao.erros).length) {
      setResultado({
        estado: "validacao",
        texto: "Revise os campos indicados antes de enviar.",
      });
      (validacao.erros.tipo ? tipoRef : mensagemRef).current?.focus();
      return;
    }
    try {
      const envio = criarEnvioFeedback(tipo, mensagem);
      setPendente(envio);
      setMensagem(envio.payload.mensagem);
      setAgora(Date.now());
      void transmitir(envio);
    } catch {
      setResultado({
        estado: "rejeitado",
        texto:
          "Não foi possível preparar um envio seguro. Use um navegador atualizado e tente novamente.",
      });
    }
  }
  function fecharToast(devolverFoco) {
    setToast(null);
    if (devolverFoco) statusRef.current?.focus({ preventScroll: true });
  }
  function voltarAEditar() {
    if (ocupado.current) return;
    setPendente(null);
    setConfirmarEdicao(false);
    setResultado({ estado: "pronto", texto: "" });
    mensagemRef.current?.focus();
  }

  return (
    <div className={styles.integrado}>
      <div className={styles.finalidade}>
        <h2>Sobre sua experiência</h2>
        <p>
          Envie um elogio, sugestão ou problema de uso. Este formulário não gera
          protocolo de atendimento e não substitui a Ouvidoria.
        </p>
        <p>
          Para denúncias, reclamações formais ou pedidos de atendimento,
          consulte os <a href="#canais-contato">canais de contato</a>.
        </p>
      </div>
      <form
        className="contato-form"
        onSubmit={submeter}
        noValidate
        aria-label="Avaliação do portal"
        aria-busy={enviando}
      >
        <fieldset
          className={styles.tipos}
          disabled={Boolean(pendente)}
          aria-describedby={
            erros.tipo
              ? "feedback-tipo-ajuda feedback-tipo-erro"
              : "feedback-tipo-ajuda"
          }
        >
          <legend>
            Tipo de feedback <span>(obrigatório)</span>
          </legend>
          <p id="feedback-tipo-ajuda" className={styles.ajuda}>
            Escolha a opção que melhor descreve seu comentário.
          </p>
          <div className={styles.opcoes}>
            {TIPOS_FEEDBACK.map((t, i) => {
              const Icone = ICONES_TIPO[t.valor];
              return (
                <label key={t.valor} data-tipo={t.valor}>
                  <input
                    ref={i === 0 ? tipoRef : undefined}
                    type="radio"
                    name="tipoFeedback"
                    value={t.valor}
                    checked={tipo === t.valor}
                    onChange={() => setTipo(t.valor)}
                    required
                    aria-invalid={Boolean(erros.tipo)}
                    aria-describedby={
                      erros.tipo ? "feedback-tipo-erro" : undefined
                    }
                  />
                  <span className={styles.icone} aria-hidden="true">
                    <Icone width={22} height={22} />
                  </span>
                  <span className={styles.rotuloTipo}>{t.rotulo}</span>
                  <span className={styles.marca} aria-hidden="true" />
                </label>
              );
            })}
          </div>
          {erros.tipo && (
            <p id="feedback-tipo-erro" className={styles.erro}>
              {erros.tipo}
            </p>
          )}
        </fieldset>
        <div className={styles.campo}>
          <label htmlFor="feedback-mensagem">
            Comentário <span>(obrigatório)</span>
          </label>
          <p id="feedback-mensagem-ajuda" className={styles.ajuda}>
            Não inclua senhas, documentos, dados sensíveis ou informações de
            outras pessoas.
          </p>
          <textarea
            ref={mensagemRef}
            id="feedback-mensagem"
            name="comentarioFeedback"
            rows={7}
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
            readOnly={Boolean(pendente)}
            required
            placeholder={
              DICAS_COMENTARIO[tipo] ?? "Escreva aqui o seu comentário"
            }
            aria-invalid={Boolean(erros.mensagem)}
            aria-describedby={`feedback-mensagem-ajuda feedback-contador${erros.mensagem ? " feedback-mensagem-erro" : ""}`}
          />
          <div className={styles.contagem}>
            <p
              id="feedback-contador"
              className={contador > 2000 ? styles.erro : styles.ajuda}
            >
              {contador.toLocaleString("pt-BR")} / 2.000 caracteres após a
              normalização.
            </p>
            <span
              className={styles.barra}
              data-nivel={nivelContador}
              aria-hidden="true"
            >
              <span style={{ width: `${Math.min(100, contador / 20)}%` }} />
            </span>
          </div>
          {erros.mensagem && (
            <p id="feedback-mensagem-erro" className={styles.erro}>
              {erros.mensagem}
            </p>
          )}
        </div>
        <aside className={styles.aviso} aria-labelledby="feedback-aviso-titulo">
          <div className={styles.avisoTopo}>
            <ShieldCheckIcon width={22} height={22} aria-hidden="true" />
            <h3 id="feedback-aviso-titulo">Privacidade — aviso provisório</h3>
          </div>
          <p>
            Texto para desenvolvimento, ainda sem aprovação institucional. O
            comentário é destinado à equipe administradora para melhorar o
            portal; não há promessa de resposta individual.
          </p>
          <p>
            A política técnica provisória prevê 180 dias para o comentário e 24
            horas para a confirmação do envio. O texto pode conter dados
            pessoais; não há garantia de anonimato absoluto.
          </p>
          <p className={styles.versao}>Versão do aviso: feedback-v1.</p>
        </aside>
        {avisoMudou && (
          <p className={`${styles.erro} ${styles.bloqueio}`}>
            Novos envios estão bloqueados nesta página até que o aviso
            atualizado esteja disponível. Seu comentário permanece somente nesta
            aba.
          </p>
        )}
        {(!pendente || (enviando && !reenviando)) && (
          <div className={styles.acaoEnvio}>
            <button
              className={styles.primario}
              type="submit"
              data-enviando={enviando ? "true" : undefined}
              disabled={enviando || avisoMudou || restante > 0}
            >
              <RotuloEnvio enviando={enviando} />
            </button>
          </div>
        )}
        <div
          className={styles.status}
          data-estado={expirado ? "expirado" : resultado.estado}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          tabIndex={-1}
          ref={statusRef}
        >
          {textoStatus && (
            <IconeStatus estado={expirado ? "expirado" : resultado.estado} />
          )}
          {textoStatus}
        </div>
        {toast && (
          <NotificacaoSucesso
            key={toast.chave}
            demonstracao={toast.demonstracao}
            aoFechar={fecharToast}
          />
        )}
        {restante > 0 && (
          <p className={styles.ajuda}>
            Aguarde pelo menos {restante} segundos antes de outra tentativa. A
            disponibilidade não é garantida.
          </p>
        )}
        {pendente && (
          <div className={styles.pendente}>
            <p>
              O comentário e a chave deste envio ficam apenas na memória desta
              página. Ao sair, fechar ou recarregar, você perde a possibilidade
              de repetir este envio com a mesma chave.
            </p>
            {(podeReenviar || reenviando) && (
              <button
                type="button"
                className={styles.primario}
                data-enviando={reenviando ? "true" : undefined}
                disabled={enviando || restante > 0}
                onClick={() => void transmitir(pendente, "reenvio")}
              >
                <RotuloEnvio enviando={reenviando} reenvio />
              </button>
            )}
            {enviando ? (
              <p>
                Aguarde a confirmação. Interromper a conexão não desfaz um
                possível recebimento.
              </p>
            ) : (
              <>
                <button
                  type="button"
                  className={styles.secundario}
                  onClick={() => setConfirmarEdicao(true)}
                >
                  {expirado
                    ? "Preparar uma nova submissão"
                    : "Editar ou abandonar esta tentativa"}
                </button>
                {confirmarEdicao && (
                  <section
                    className={styles.decisao}
                    aria-labelledby="feedback-decisao"
                  >
                    <h3 id="feedback-decisao" tabIndex={-1} ref={decisaoRef}>
                      A tentativa anterior pode ter sido recebida
                    </h3>
                    <p>
                      Ao continuar, você abandona a chave anterior e mantém o
                      comentário para revisão. Um novo envio só acontecerá se
                      você clicar novamente em “Enviar feedback” e poderá
                      duplicar a contribuição anterior.
                    </p>
                    <button
                      type="button"
                      className={styles.secundario}
                      onClick={voltarAEditar}
                    >
                      Entendi, voltar ao comentário
                    </button>
                    <button
                      type="button"
                      className={styles.secundario}
                      onClick={() => {
                        setConfirmarEdicao(false);
                        statusRef.current?.focus();
                      }}
                    >
                      Manter a tentativa atual
                    </button>
                  </section>
                )}
              </>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
