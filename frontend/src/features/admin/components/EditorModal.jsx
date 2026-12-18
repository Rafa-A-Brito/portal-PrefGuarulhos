import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowPathIcon, XMarkIcon } from "@heroicons/react/24/outline";
import "../admin.css";
import "../admin-extras.css";
import "./EditorModal.css";

const FOCAVEIS =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

const SELETOR_OUTRO_DIALOGO =
  '[role="dialog"], [role="alertdialog"], [aria-modal="true"]';

const AVISO_DESCARTAR_PADRAO =
  "Há alterações não salvas neste formulário. Fechar e descartá-las?";

const AVISO_OCUPADO = "Aguarde a gravação em andamento terminar para fechar.";

/**
 * Invólucro genérico dos editores administrativos (regiões, conteúdo,
 * usuários). Não conhece recurso nem API: recebe o que mostrar e as regras de
 * fechamento. Comportamento derivado do modal patrimonial homologado
 * (EditarPatrimonioModal), que permanece intacto.
 *
 * Props:
 *  - titulo / subtitulo / selo: cabeçalho permanente (título, identificação do
 *    registro e, opcionalmente, um selo de status).
 *  - tamanho: "sm" | "md" | "lg" — largura de acordo com a complexidade.
 *  - ocupado: gravação em andamento; impede fechar (X, Esc, Cancelar, fundo).
 *  - sujo: há alterações locais; pede confirmação antes de descartar.
 *  - avisoDescarte: texto extra no pedido de confirmação.
 *  - aviso: texto de status acessível (aria-live) acima do rodapé.
 *  - onFechar(): chamado quando o fechamento foi autorizado.
 *  - retornoFoco(): elemento que recebe o foco ao fechar; sem ele, volta ao
 *    elemento que tinha o foco ao abrir.
 *  - children: nó ou função ({ rodape, formId, solicitarFechar }) => nó.
 *    `rodape` é o elemento (fora da área rolável) para onde o editor leva
 *    Salvar/Cancelar por portal, mantendo-os no MESMO <form> pelo atributo
 *    `form`. `solicitarFechar` aplica a política única de fechamento.
 */
export default function EditorModal({
  titulo,
  subtitulo,
  selo,
  tamanho = "md",
  ocupado = false,
  sujo = false,
  avisoDescarte = "",
  aviso = "",
  onFechar,
  retornoFoco,
  children,
}) {
  const tituloId = useId();
  const formId = useId();
  const dialogRef = useRef(null);
  const backdropMouseDownRef = useRef(false);
  const retornoFocoRef = useRef(retornoFoco);
  const fecharRef = useRef(null);
  const [tentouFecharOcupado, setTentouFecharOcupado] = useState(false);
  const [rodapeEl, setRodapeEl] = useState(null);

  useEffect(() => {
    retornoFocoRef.current = retornoFoco;
  });

  // O aviso de "aguarde" some quando a gravação termina.
  if (!ocupado && tentouFecharOcupado) setTentouFecharOcupado(false);

  // Fechar por X / Esc / Cancelar / fundo: mesma política. Nunca durante a
  // gravação; pede confirmação antes de descartar alterações locais.
  const solicitarFechar = useCallback(() => {
    if (document.querySelector('[role="alertdialog"]')) return;
    if (ocupado) {
      setTentouFecharOcupado(true);
      return;
    }
    if (sujo) {
      const texto = [AVISO_DESCARTAR_PADRAO, avisoDescarte]
        .filter(Boolean)
        .join("\n\n");
      if (!window.confirm(texto)) return;
    }
    onFechar?.();
  }, [ocupado, sujo, avisoDescarte, onFechar]);

  useEffect(() => {
    fecharRef.current = solicitarFechar;
  }, [solicitarFechar]);

  // Foco, rolagem do fundo, fundo inerte, Esc e contenção de foco.
  useEffect(() => {
    const gatilho = document.activeElement;
    const { body, documentElement: html } = document;
    const anterior = {
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
    };
    const rolagemY = window.scrollY;
    const larguraBarra = window.innerWidth - html.clientWidth;
    if (larguraBarra > 0) {
      const atual = parseFloat(getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${atual + larguraBarra}px`;
    }
    body.style.overflow = "hidden";
    // O editor pode já ter focado o primeiro campo ao montar: não o roube.
    if (!dialogRef.current?.contains(document.activeElement))
      dialogRef.current?.focus({ preventScroll: true });

    // O erro global pode estar dentro de #root: bloqueia só os ramos fora do
    // diálogo prioritário, sem tornar inertes os ancestrais dele.
    const bloqueados = new Map();
    let erroAberto = false;
    let focoEditor = document.activeElement;
    const restaurarFundo = () => {
      for (const [el, valor] of bloqueados) {
        if (valor === null) el.removeAttribute("inert");
        else el.setAttribute("inert", valor);
      }
      bloqueados.clear();
    };
    const bloquearFundo = () => {
      restaurarFundo();
      const proprio = dialogRef.current?.parentElement;
      const erro = document
        .querySelector('[role="alertdialog"]')
        ?.closest(".erro-modal-overlay");
      if (!proprio) return;
      // Só o diálogo prioritário é interativo. O foco é restaurado após
      // remover inert, pois o cleanup do alerta pode ocorrer antes disso.
      const permitidos = erro ? [erro] : [proprio];
      const visitar = (pai) => {
        for (const el of pai.children) {
          if (
            permitidos.includes(el) ||
            /^(SCRIPT|STYLE|LINK)$/.test(el.tagName)
          )
            continue;
          if (permitidos.some((alvo) => el.contains(alvo))) visitar(el);
          else {
            bloqueados.set(el, el.getAttribute("inert"));
            el.setAttribute("inert", "");
          }
        }
      };
      visitar(body);
      if (
        erroAberto &&
        !erro &&
        !dialogRef.current.contains(document.activeElement)
      ) {
        const alvo =
          focoEditor?.isConnected && !focoEditor.matches(":disabled")
            ? focoEditor
            : dialogRef.current;
        alvo?.focus({ preventScroll: true });
      }
      erroAberto = Boolean(erro);
    };
    bloquearFundo();
    const observador = new MutationObserver(bloquearFundo);
    observador.observe(body, { childList: true, subtree: true });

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
        fecharRef.current?.();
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

    function aoFocar(e) {
      const alvo = e.target;
      if (!(alvo instanceof Element) || !dialogRef.current) return;
      const erro = document.querySelector('[role="alertdialog"]');
      if (erro) {
        if (!erro.contains(alvo)) erro.querySelector("button")?.focus();
        return;
      }
      if (dialogRef.current.contains(alvo)) {
        focoEditor = alvo;
        return;
      }
      if (emOutroDialogo(alvo)) return;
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
  }, []);

  const textoStatus = tentouFecharOcupado && ocupado ? AVISO_OCUPADO : aviso;

  return createPortal(
    <div
      className="editor-modal-backdrop"
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // Só fecha se o clique começou E terminou no fundo.
        if (e.target === e.currentTarget && backdropMouseDownRef.current) {
          solicitarFechar();
        }
      }}
    >
      {/* .admin-shell traz tokens e estilos do painel; a classe
          editor-modal redefine o layout de tela cheia dele. */}
      <div
        ref={dialogRef}
        className={`admin-shell editor-modal editor-modal--${tamanho}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        tabIndex={-1}
      >
        <header className="editor-modal-head">
          <div className="editor-modal-titulos">
            <h2 id={tituloId}>{titulo}</h2>
            {(subtitulo || selo) && (
              <p className="editor-modal-ident">
                {subtitulo && <span>{subtitulo}</span>}
                {selo}
              </p>
            )}
          </div>
          <button
            type="button"
            className="editor-modal-fechar"
            aria-label="Fechar edição"
            aria-disabled={ocupado ? "true" : undefined}
            title={ocupado ? "Aguarde a gravação terminar" : "Fechar (Esc)"}
            onClick={solicitarFechar}
          >
            <XMarkIcon width={20} height={20} aria-hidden="true" />
          </button>
        </header>

        {/* Única área com rolagem. */}
        <div className="editor-modal-corpo">
          {typeof children === "function"
            ? children({ rodape: rodapeEl, formId, solicitarFechar })
            : children}
        </div>

        <p className="editor-modal-status" role="status">
          {textoStatus}
        </p>

        {/* Rodapé permanente: Salvar/Cancelar entram aqui por portal. */}
        <div ref={setRodapeEl} className="editor-modal-rodape" />
      </div>
    </div>,
    document.body,
  );
}

/**
 * Ações do rodapé (Salvar / Cancelar) e erro de validação/gravação, levados
 * por portal ao rodapé permanente. Salvar pertence ao <form> do editor pelo
 * atributo `form`, então validação HTML nativa e Enter continuam funcionando.
 */
export function RodapeEditor({
  alvo,
  formId,
  erro,
  ocupado = false,
  salvando = false,
  mostrarSalvar = true,
  desabilitarSalvar = false,
  rotuloSalvar = "Salvar",
  rotuloSalvando = "Salvando…",
  rotuloCancelar = "Cancelar",
  salvarRef,
  onCancelar,
}) {
  if (!alvo) return null;
  return createPortal(
    <>
      {erro && (
        <p className="admin-form-erro editor-erro" role="alert">
          {erro}
        </p>
      )}
      <div className="admin-form-acoes editor-acoes">
        {mostrarSalvar && (
          <button
            ref={salvarRef}
            type="submit"
            form={formId}
            className="btn-solid"
            disabled={ocupado || desabilitarSalvar}
          >
            {salvando ? (
              <>
                <ArrowPathIcon width={16} height={16} className="icon-spin" />
                {rotuloSalvando}
              </>
            ) : (
              rotuloSalvar
            )}
          </button>
        )}
        <button
          type="button"
          className="btn-outline"
          disabled={ocupado}
          onClick={onCancelar}
        >
          {rotuloCancelar}
        </button>
      </div>
    </>,
    alvo,
  );
}
