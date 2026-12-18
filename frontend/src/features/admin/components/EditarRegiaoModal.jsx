import { useCallback, useState } from "react";
import EditorModal from "./EditorModal";
import RegiaoEditor from "./RegiaoEditor";

/**
 * Modal administrativo de regiões (somente ADMIN; a página já restringe).
 *
 * Props:
 *  - regiao: objeto da listagem, ou null para criar uma região.
 *  - bloqueado: catálogo bloqueado pela página (requer releitura).
 *  - onSalvo({ criada, dados }): gravação confirmada; aguardado antes de fechar.
 *  - onBloquear(status): falha que exige reler o catálogo.
 *  - onClose({ salvo }): modal fechado.
 *  - retornoFoco(): elemento que recebe o foco ao fechar.
 */
export default function EditarRegiaoModal({
  regiao = null,
  bloqueado = false,
  onSalvo,
  onBloquear,
  onClose,
  retornoFoco,
}) {
  const [ocupado, setOcupado] = useState(false);
  const [sujo, setSujo] = useState(false);
  const nova = !regiao;

  const aoSalvar = useCallback(
    async (info) => {
      try {
        await onSalvo?.(info);
      } catch {
        // Falha ao atualizar a tela atrás do modal não desfaz nem repete a
        // gravação; a página oferece apenas uma nova leitura.
      }
      onClose?.({ salvo: true });
    },
    [onSalvo, onClose],
  );

  return (
    <EditorModal
      tamanho="sm"
      titulo={nova ? "Nova região" : "Editar região"}
      subtitulo={
        nova ? "Catálogo de classificação dos patrimônios" : regiao.nome
      }
      selo={
        !nova && (
          <span
            className={`editor-selo ${regiao.ativo ? "editor-selo--ok" : ""}`}
          >
            {regiao.ativo ? "Ativa" : "Inativa"}
          </span>
        )
      }
      ocupado={ocupado}
      sujo={sujo}
      onFechar={() => onClose?.({ salvo: false })}
      retornoFoco={retornoFoco}
    >
      {({ rodape, formId, solicitarFechar }) => (
        <RegiaoEditor
          regiao={regiao}
          bloqueado={bloqueado}
          rodapeAcoes={rodape}
          formId={formId}
          onSalvo={aoSalvar}
          onBloquear={onBloquear}
          onCancelar={solicitarFechar}
          onBusyChange={setOcupado}
          onDirtyChange={setSujo}
        />
      )}
    </EditorModal>
  );
}
