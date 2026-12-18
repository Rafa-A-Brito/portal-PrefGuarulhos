import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { XMarkIcon } from "@heroicons/react/24/outline";
// Somente a estrutura leve do modal entra no site público. O formulário
// completo é carregado sob demanda, mantendo o modal visível nesse período.
const PatrimonioEditor = lazy(() => import("./PatrimonioEditor"));
import "../admin.css";
import "../admin-extras.css";
import "./EditarPatrimonioModal.css";

const FOCAVEIS =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

const SELETOR_OUTRO_DIALOGO =
  '[role="dialog"], [role="alertdialog"], [aria-modal="true"]';

const AVISO_DESCARTAR =
  "Há alterações não salvas neste formulário. Fechar e descartá-las?\n\n" +
  "Imagens, referências, regiões e ligações já gravadas não são desfeitas ao fechar.";

const AVISO_PERSISTIDO =
  "Imagens, referências, regiões e ligações já gravadas não são desfeitas ao cancelar.";

const AVISO_OCUPADO =
  "Aguarde a gravação ou o envio em andamento terminar para fechar.";

/**
 * Modal de edição administrativa. Usa o MESMO PatrimonioEditor nos dois
 * fluxos: ficha pública (D3E, só ADMIN) e listagem administrativa (ADMIN, ou
 * EDITOR só em rascunhos). Quem monta decide a autorização; o editor revalida
 * o status ao carregar o detalhe.
 *
 * Props:
 *  - uuid: UUID real do patrimônio (a API admin não aceita slug) ou "novo".
 *    Com "novo" o modal cria o rascunho e continua aberto, no mesmo editor,
 *    para enviar imagens e referências (o editor não é remontado).
 *  - nome: texto de apoio no cabeçalho (patrimônio em edição).
 *  - categorias: opcional; se ausente o editor busca GET /categorias.
 *  - onSalvo({ uuid, dados }): chamado (e aguardado) depois que a gravação
 *    principal (PATCH) conclui; o modal fecha em seguida.
 *  - onCriado({ uuid, dados }): rascunho criado (POST). O modal segue aberto.
 *  - onIdChange(uuid): o "novo" passou a ser edição do UUID criado.
 *  - onClose({ atualizar }): modal fechado. `atualizar: true` quando algo foi
 *    gravado na hora (criação, imagem, referência, ligação) sem passar pelo
 *    Salvar final.
 *  - retornoFoco(): opcional; devolve o elemento que recebe o foco ao fechar.
 *    Sem ele, volta ao elemento que tinha o foco ao abrir.
 */
export default function EditarPatrimonioModal({
  uuid,
  nome,
  categorias,
  onSalvo,
  onCriado,
  onIdChange,
  onClose,
  retornoFoco,
}) {
  const tituloId = useId();
  const dialogRef = useRef(null);
  const backdropMouseDownRef = useRef(false);
  const ocupadoRef = useRef(false);
  const sujoRef = useRef(false);
  const remotoMudouRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const retornoFocoRef = useRef(retornoFoco);
  const [ocupado, setOcupado] = useState(false);
  const [remotoMudou, setRemotoMudou] = useState(false);
  const [tentouFecharOcupado, setTentouFecharOcupado] = useState(false);
  // Identidade atual: muda de "novo" para o UUID criado sem remontar o editor.
  const [idAtual, setIdAtual] = useState(uuid);
  const [nomeAtual, setNomeAtual] = useState(nome);
  // Elemento (fora da área rolável) que recebe Salvar/Cancelar do editor.
  const [rodapeEl, setRodapeEl] = useState(null);

  useEffect(() => {
    onCloseRef.current = onClose;
    retornoFocoRef.current = retornoFoco;
  });

  const fechar = useCallback(() => {
    onCloseRef.current?.({ atualizar: remotoMudouRef.current });
  }, []);

  // Fechar por botão / Esc / backdrop: nunca durante gravação ou upload e
  // sempre perguntando antes de descartar alterações locais.
  const solicitarFechar = useCallback(() => {
    if (document.querySelector('[role="alertdialog"]')) return;
    if (ocupadoRef.current) {
      setTentouFecharOcupado(true);
      return;
    }
    if (sujoRef.current && !window.confirm(AVISO_DESCARTAR)) return;
    fechar();
  }, [fechar]);

  const aoBusy = useCallback((valor) => {
    ocupadoRef.current = valor;
    setOcupado(valor);
    if (!valor) setTentouFecharOcupado(false);
  }, []);
  const aoSujo = useCallback((valor) => {
    sujoRef.current = valor;
  }, []);
  const aoRemoto = useCallback(() => {
    remotoMudouRef.current = true;
    setRemotoMudou(true);
  }, []);

  const aoMudarId = useCallback(
    (novoId) => {
      setIdAtual(novoId);
      onIdChange?.(novoId);
    },
    [onIdChange],
  );

  async function aoSalvar({ criado, uuid: salvoUuid, dados }) {
    if (criado) {
      // POST concluído: o rascunho existe. O modal continua aberto e o editor
      // segue montado (ele mesmo recarrega o detalhe e passa a editar o UUID).
      remotoMudouRef.current = true;
      setRemotoMudou(true);
      if (dados?.nome) setNomeAtual(dados.nome);
      try {
        await onCriado?.({ uuid: salvoUuid, dados });
      } catch {
        // Falha ao atualizar a listagem não desfaz nem repete a criação.
      }
      return;
    }
    try {
      await onSalvo?.({ uuid: salvoUuid, dados });
    } catch {
      // Falha ao atualizar a tela atrás do modal não desfaz a gravação.
    }
    remotoMudouRef.current = false; // quem chamou já foi atualizado
    fechar();
  }

  function aoCancelarEditor({ forcar } = {}) {
    if (forcar) fechar();
    else solicitarFechar();
  }

  // Foco, rolagem do fundo, Esc e contenção de foco.
  useEffect(() => {
    const gatilho = document.activeElement;
    const { body, documentElement: html } = document;
    const anterior = {
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
    };
    const rolagemY = window.scrollY;
    // Esconder a barra de rolagem não pode "puxar" o layout para o lado.
    const larguraBarra = window.innerWidth - html.clientWidth;
    if (larguraBarra > 0) {
      const atual = parseFloat(getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${atual + larguraBarra}px`;
    }
    body.style.overflow = "hidden";
    dialogRef.current?.focus();

    // O erro global pode estar dentro de #root. Bloqueia apenas os ramos
    // fora do diálogo prioritário, sem tornar seus ancestrais inertes.
    const bloqueados = new Map();
    const restaurarFundo = () => {
      for (const [el, anterior] of bloqueados) {
        if (anterior === null) el.removeAttribute("inert");
        else el.setAttribute("inert", anterior);
      }
      bloqueados.clear();
    };
    const bloquearFundo = () => {
      restaurarFundo();
      const permitido = document.querySelector('[role="alertdialog"]')
        ?.closest(".erro-modal-overlay") ?? dialogRef.current?.parentElement;
      if (!permitido) return;
      const visitar = (pai) => {
        for (const el of pai.children) {
          if (el === permitido || /^(SCRIPT|STYLE|LINK)$/.test(el.tagName)) continue;
          if (el.contains(permitido)) visitar(el);
          else {
            bloqueados.set(el, el.getAttribute("inert"));
            el.setAttribute("inert", "");
          }
        }
      };
      visitar(body);
    };
    bloquearFundo();
    const observador = new MutationObserver(bloquearFundo);
    observador.observe(body, { childList: true, subtree: true });

    // Outro diálogo (ex.: modal global de erro) tem prioridade sobre este.
    const emOutroDialogo = (alvo) => {
      const outro = alvo?.closest?.(SELETOR_OUTRO_DIALOGO);
      return Boolean(outro && outro !== dialogRef.current);
    };

    const focaveisDoModal = () =>
      [...(dialogRef.current?.querySelectorAll(FOCAVEIS) ?? [])].filter(
        (el) => !el.closest("[inert]") && el.getClientRects().length > 0,
      );

    function aoTeclar(e) {
      if (document.querySelector('[role="alertdialog"]')) return;
      if (emOutroDialogo(e.target)) return;

      if (e.key === "Escape") {
        e.preventDefault();
        solicitarFechar();
        return;
      }

      if (e.key !== "Tab" || !dialogRef.current) return;

      const focaveis = focaveisDoModal();
      const ativo = document.activeElement;

      if (focaveis.length === 0) {
        e.preventDefault();
        dialogRef.current.focus();
        return;
      }

      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      const dentro =
        dialogRef.current.contains(ativo) && ativo !== dialogRef.current;

      if (!dentro) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primeiro).focus();
      } else if (e.shiftKey && ativo === primeiro) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && ativo === ultimo) {
        e.preventDefault();
        primeiro.focus();
      }
    }

    // O foco nunca escapa para a página de fundo (clique em leitor de tela,
    // foco programático...). Outro diálogo global pode receber o foco.
    function aoFocar(e) {
      const alvo = e.target;
      if (!(alvo instanceof Element) || !dialogRef.current) return;
      const erro = document.querySelector('[role="alertdialog"]');
      if (erro) {
        if (!erro.contains(alvo)) erro.querySelector("button")?.focus();
        return;
      }
      if (dialogRef.current.contains(alvo) || emOutroDialogo(alvo)) return;
      (focaveisDoModal()[0] ?? dialogRef.current).focus({
        preventScroll: true,
      });
    }

    document.addEventListener("keydown", aoTeclar);
    document.addEventListener("focusin", aoFocar);

    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.removeEventListener("focusin", aoFocar);
      observador.disconnect();
      restaurarFundo();
      body.style.overflow = anterior.overflow;
      body.style.paddingRight = anterior.paddingRight;
      if (window.scrollY !== rolagemY) window.scrollTo(0, rolagemY);

      // Não rouba o foco de um diálogo global (erro) que esteja aberto.
      if (emOutroDialogo(document.activeElement)) return;
      if (document.querySelector('[role="alertdialog"]')) return;

      const preferido = retornoFocoRef.current?.();
      const alvo =
        preferido instanceof HTMLElement && preferido.isConnected
          ? preferido
          : gatilho;
      if (alvo instanceof HTMLElement && alvo.isConnected) {
        alvo.focus({ preventScroll: true });
      }
    };
  }, [solicitarFechar]);

  const criandoNovo = idAtual === "novo";
  const textoStatus = tentouFecharOcupado
    ? AVISO_OCUPADO
    : remotoMudou
      ? AVISO_PERSISTIDO
      : "";

  return createPortal(
    <div
      className="d3e-modal-backdrop"
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // Só fecha se o clique começou E terminou no fundo (arrastar texto
        // de um campo para fora do modal não deve fechá-lo).
        if (e.target === e.currentTarget && backdropMouseDownRef.current) {
          solicitarFechar();
        }
      }}
    >
      {/* .admin-shell traz os tokens e estilos do painel (botões, campos,
          ligações); a classe d3e-modal neutraliza o layout de tela cheia. */}
      <div
        ref={dialogRef}
        className="admin-shell d3e-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        tabIndex={-1}
      >
        <header className="d3e-modal-head">
          <div className="d3e-modal-titulos">
            <h2 id={tituloId}>
              {criandoNovo ? "Novo patrimônio" : "Editar patrimônio"}
            </h2>
            {nomeAtual && <p>{nomeAtual}</p>}
          </div>
          <button
            type="button"
            className="d3e-modal-fechar"
            aria-label="Fechar edição"
            aria-disabled={ocupado ? "true" : undefined}
            title={ocupado ? "Aguarde a operação terminar" : "Fechar (Esc)"}
            onClick={solicitarFechar}
          >
            <XMarkIcon width={20} height={20} aria-hidden="true" />
          </button>
        </header>

        {/* Única área com rolagem: o formulário e, depois dele, as ligações. */}
        <div className="d3e-modal-corpo">
          <Suspense
            fallback={
              <div className="d3e-modal-preparando" role="status">
                <p>Preparando editor…</p>
                <div className="d3e-modal-preparando-linhas" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            }
          >
            <PatrimonioEditor
              key={uuid}
              idInicial={uuid}
              categorias={categorias}
              semTitulo
              rolarAoAbrir={false}
              rodapeAcoes={rodapeEl}
              onSaved={aoSalvar}
              onIdChange={aoMudarId}
              onCancel={aoCancelarEditor}
              onBusyChange={aoBusy}
              onDirtyChange={aoSujo}
              onRemoteChange={aoRemoto}
            />
          </Suspense>
        </div>

        <p className="d3e-modal-status" role="status">
          {textoStatus}
        </p>

        {/* Rodapé permanente: Salvar/Cancelar (e o erro de validação) entram
            aqui por portal e continuam sendo do mesmo <form>. */}
        <div ref={setRodapeEl} className="d3e-modal-rodape" />
      </div>
    </div>,
    document.body,
  );
}
