import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../hooks/useAuth";
import {
  exposicoesAdminApi,
  novidadesAdminApi,
} from "../../../services/conteudoApi";
import ConteudoEditor from "./ConteudoEditor";
import EditorModal from "./EditorModal";

const STATUS = {
  RASCUNHO: ["Rascunho", "editor-selo--alerta"],
  PUBLICADO: ["Publicado", "editor-selo--ok"],
  ARQUIVADO: ["Arquivado", ""],
};

function titulosDe(tipo, tipoNovidade, criando) {
  if (tipo === "exposicoes") {
    return criando ? "Nova exposição" : "Editar exposição";
  }
  if (tipoNovidade === "EVENTO") {
    return criando ? "Novo evento" : "Editar evento";
  }
  return criando ? "Nova notícia" : "Editar notícia";
}

/**
 * Modal de edição de conteúdo editorial, compartilhado pelo painel
 * administrativo e pelo portal público (ADMIN). Exposições, notícias e
 * eventos usam o mesmo ConteudoEditor; notícias e eventos são a mesma
 * entidade Novidade (diferenciada por tipo).
 *
 * Props:
 *  - tipo: "exposicoes" | "novidades".
 *  - id: UUID do registro, ou null para criar. O detalhe administrativo é lido
 *    somente quando o modal abre.
 *  - api: opcional; por padrão a API administrativa do recurso.
 *  - onSalvo({ id, criado, dados }): gravação confirmada; aguardado (é aqui que
 *    quem chamou relê a coleção) antes de fechar.
 *  - onClose({ salvo }): modal fechado.
 *  - retornoFoco(): elemento que recebe o foco ao fechar.
 */
export default function EditarConteudoModal({
  tipo,
  id = null,
  api,
  onSalvo,
  onClose,
  retornoFoco,
  onNaoPublicado,
}) {
  const { usuario, carregando } = useAuth();
  const [ocupado, setOcupado] = useState(false);
  const [sujo, setSujo] = useState(false);
  const [ident, setIdent] = useState({ titulo: "", tipo: null, status: "" });
  const criando = !id;
  const apiEfetiva =
    api ?? (tipo === "exposicoes" ? exposicoesAdminApi : novidadesAdminApi);

  const aoSalvar = useCallback(
    async (info) => {
      try {
        await onSalvo?.(info);
      } catch {
        // Falha ao atualizar a tela atrás do modal não desfaz nem repete a
        // gravação; quem chamou oferece apenas uma nova leitura.
      }
      onClose?.({ salvo: true, id: info.id });
    },
    [onSalvo, onClose],
  );

  const [rotuloStatus, classeStatus] = STATUS[ident.status] ?? [];

  useEffect(() => {
    if (ident.status && ident.status !== "PUBLICADO") onNaoPublicado?.();
  }, [ident.status, onNaoPublicado]);

  if (carregando || !["ADMIN", "EDITOR"].includes(usuario?.perfil)) return null;

  return (
    <EditorModal
      tamanho={tipo === "exposicoes" ? "md" : "lg"}
      titulo={titulosDe(tipo, ident.tipo, criando)}
      subtitulo={
        ident.titulo ||
        (criando
          ? tipo === "exposicoes"
            ? "Exposições do portal"
            : "Notícias e eventos do portal"
          : "Carregando…")
      }
      selo={
        rotuloStatus && (
          <span className={`editor-selo ${classeStatus}`}>{rotuloStatus}</span>
        )
      }
      ocupado={ocupado}
      sujo={sujo}
      avisoDescarte="Uma imagem escolhida e ainda não enviada também será descartada."
      onFechar={() => onClose?.({ salvo: false })}
      retornoFoco={retornoFoco}
    >
      {({ rodape, formId, solicitarFechar }) => (
        <ConteudoEditor
          tipo={tipo}
          api={apiEfetiva}
          id={id}
          rodapeAcoes={rodape}
          formId={formId}
          onSalvo={aoSalvar}
          onIdentificacao={setIdent}
          onCancelar={solicitarFechar}
          onBusyChange={setOcupado}
          onDirtyChange={setSujo}
        />
      )}
    </EditorModal>
  );
}
