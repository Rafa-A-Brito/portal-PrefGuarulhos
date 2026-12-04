import { useCallback, useState } from "react";
import {
  ShieldCheckIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import { useAuth } from "../../../hooks/useAuth";
import EditorModal from "./EditorModal";
import UsuarioEditor from "./UsuarioEditor";

const ROTULO_PERFIL = { ADMIN: "Administrador", EDITOR: "Editor" };

/**
 * Modal administrativo de usuários (somente ADMIN; a página já restringe).
 *
 * Props:
 *  - usuarioId: UUID do usuário, ou null para criar.
 *  - onSalvo({ criado, dados }): gravação confirmada; aguardado antes de fechar.
 *  - onClose({ salvo }): modal fechado.
 *  - retornoFoco(): elemento que recebe o foco ao fechar.
 */
export default function EditarUsuarioModal({
  usuarioId = null,
  onSalvo,
  onClose,
  retornoFoco,
}) {
  const { usuario, carregando } = useAuth();
  const [ocupado, setOcupado] = useState(false);
  const [sujo, setSujo] = useState(false);
  const [conta, setConta] = useState(null);
  const criando = !usuarioId;

  const aoSalvar = useCallback(
    async (info) => {
      try {
        await onSalvo?.(info);
      } catch {
        // Falha ao atualizar a listagem não desfaz nem repete a gravação.
      }
      onClose?.({ salvo: true });
    },
    [onSalvo, onClose],
  );

  const PerfilIcone =
    conta?.role === "ADMIN" ? ShieldCheckIcon : WrenchScrewdriverIcon;

  if (carregando || usuario?.perfil !== "ADMIN") return null;

  return (
    <EditorModal
      tamanho="sm"
      titulo={criando ? "Novo usuário" : "Editar usuário"}
      subtitulo={
        criando
          ? "Conta de acesso ao painel administrativo"
          : conta
            ? `${conta.nome}${conta.id === usuario?.id ? " (você)" : ""}`
            : "Carregando…"
      }
      selo={
        conta && (
          <>
            <span className="editor-selo editor-selo--info">
              <PerfilIcone width={12} height={12} aria-hidden="true" />
              {ROTULO_PERFIL[conta.role]}
            </span>
            <span
              className={`editor-selo ${conta.ativo ? "editor-selo--ok" : ""}`}
            >
              {conta.ativo ? "Ativo" : "Inativo"}
            </span>
          </>
        )
      }
      ocupado={ocupado}
      sujo={sujo}
      onFechar={() => onClose?.({ salvo: false })}
      retornoFoco={retornoFoco}
    >
      {({ rodape, formId, solicitarFechar }) => (
        <UsuarioEditor
          usuarioId={usuarioId}
          rodapeAcoes={rodape}
          formId={formId}
          onSalvo={aoSalvar}
          onIdentificacao={setConta}
          onCancelar={solicitarFechar}
          onBusyChange={setOcupado}
          onDirtyChange={setSujo}
        />
      )}
    </EditorModal>
  );
}
