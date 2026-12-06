import useLimiteAdministrativo from "../../../hooks/useLimiteAdministrativo.js";
import { useEffect, useRef, useState } from "react";
import { RodapeEditor } from "./EditorModal";
import {
  atualizarRegiao,
  criarRegiao,
  erroRegiao,
} from "../../../services/regioesApi";
import "./RegiaoEditor.css";

const VAZIO = { nome: "", slug: "", descricao: "", ativo: true };
const ERROS_BLOQUEANTES = [401, 403, 404, 409];

function formularioDe(regiao) {
  if (!regiao) return VAZIO;
  return {
    nome: regiao.nome ?? "",
    slug: regiao.slug ?? "",
    descricao: regiao.descricao ?? "",
    ativo: regiao.ativo ?? true,
  };
}

/**
 * Formulário de região (criar / editar). Recebe o objeto da linha da
 * listagem: não existe GET de detalhe. Slug só é enviado na criação e é
 * imutável na edição. Ativar/inativar faz parte do mesmo PATCH.
 *
 * Props:
 *  - regiao: objeto da listagem, ou null para criar.
 *  - bloqueado: a página bloqueou novas escritas (catálogo precisa ser relido).
 *  - rodapeAcoes / formId: fornecidos pelo EditorModal.
 *  - onSalvo({ criada, dados }): gravação confirmada (aguardado).
 *  - onBloquear(status, mensagem): 401/403/404/409 — exige reler o catálogo antes de
 *    nova escrita; nunca repete a mesma escrita sozinho.
 *  - onCancelar / onBusyChange / onDirtyChange: política de fechamento.
 */
export default function RegiaoEditor({
  regiao = null,
  bloqueado: bloqueadoPagina = false,
  rodapeAcoes,
  formId,
  onSalvo,
  onBloquear,
  onCancelar,
  onBusyChange,
  onDirtyChange,
}) {
  const nova = !regiao;
  const [base] = useState(() => JSON.stringify(formularioDe(regiao)));
  const [dados, setDados] = useState(() => formularioDe(regiao));
  const [erro, setErro] = useState("");
  const espera = useLimiteAdministrativo("conteudo");
  const [salvando, setSalvando] = useState(false);
  const [travado, setTravado] = useState(false);
  const [gravado, setGravado] = useState(false);
  const envioRef = useRef(false);
  const montadoRef = useRef(true);
  const nomeRef = useRef(null);
  const bloqueado = bloqueadoPagina || travado || gravado;
  const sujo = !gravado && JSON.stringify(dados) !== base;

  useEffect(() => {
    montadoRef.current = true;
    nomeRef.current?.focus({ preventScroll: true });
    return () => {
      montadoRef.current = false;
    };
  }, []);
  useEffect(() => {
    onBusyChange?.(salvando);
  }, [salvando, onBusyChange]);
  useEffect(() => {
    onDirtyChange?.(sujo);
  }, [sujo, onDirtyChange]);

  const alterar = (campo, valor) =>
    setDados((atual) => ({ ...atual, [campo]: valor }));

  async function salvar(event) {
    event.preventDefault();
    if (espera) return;
    // Trava síncrona: um envio por vez, sem depender só de `disabled`.
    if (envioRef.current || bloqueado) return;
    envioRef.current = true;
    setSalvando(true);
    setErro("");
    let resposta;
    try {
      const corpo = {
        nome: dados.nome.trim(),
        descricao: dados.descricao.trim() || null,
        ativo: dados.ativo,
      };
      resposta = nova
        ? await criarRegiao({ ...corpo, slug: dados.slug.trim() })
        : await atualizarRegiao(regiao.id, corpo);
    } catch (error) {
      if (montadoRef.current) {
        const status = error.response?.status;
        const bloqueante = ERROS_BLOQUEANTES.includes(status);
        setErro(
          bloqueante
            ? `${erroRegiao(error)} Feche esta janela e use “Atualizar regiões” antes de tentar de novo.`
            : erroRegiao(error),
        );
        if (bloqueante) {
          setTravado(true);
          onBloquear?.(status, erroRegiao(error));
        }
        setSalvando(false);
      }
      envioRef.current = false;
      return;
    }
    // A escrita foi confirmada: nunca mais é reenviada por este formulário.
    if (!montadoRef.current) return;
    setGravado(true);
    try {
      await onSalvo?.({ criada: nova, dados: resposta });
    } finally {
      if (montadoRef.current) setSalvando(false);
    }
  }

  return (
    <>
      <form
        id={formId}
        className="admin-form editor-form regiao-form"
        onSubmit={salvar}
      >
        <fieldset className="editor-secao" disabled={salvando || bloqueado}>
          <legend>Identificação</legend>
          <label>
            <span className="editor-rotulo">Nome da região</span>
            <input
              ref={nomeRef}
              required
              maxLength={100}
              autoComplete="off"
              value={dados.nome}
              onChange={(e) => alterar("nome", e.target.value)}
            />
          </label>
          {nova ? (
            <label>
              <span className="editor-rotulo">Slug</span>
              <input
                required
                maxLength={120}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Use letras minúsculas, números e hífens, como em centro-historico."
                value={dados.slug}
                onChange={(e) => alterar("slug", e.target.value)}
                aria-describedby="ajuda-slug-regiao"
              />
            </label>
          ) : (
            <p className="regiao-slug-fixo">Slug: {dados.slug}</p>
          )}
          <p id="ajuda-slug-regiao" className="editor-ajuda">
            Identificador público com letras minúsculas, números e hífens.
            Permanece estável após criar.
          </p>
        </fieldset>

        <fieldset className="editor-secao" disabled={salvando || bloqueado}>
          <legend>Descrição</legend>
          <label>
            <span className="editor-rotulo">
              Descrição e referência documental
            </span>
            <textarea
              aria-label="Descrição e referência documental"
              maxLength={2000}
              rows={4}
              value={dados.descricao}
              onChange={(e) => alterar("descricao", e.target.value)}
            />
            <span className="editor-contador" aria-hidden="true">
              {dados.descricao.length}/2000
            </span>
          </label>
        </fieldset>

        <fieldset className="editor-secao" disabled={salvando || bloqueado}>
          <legend>Situação no catálogo</legend>
          <label className="editor-check">
            <input
              type="checkbox"
              checked={dados.ativo}
              onChange={(e) => alterar("ativo", e.target.checked)}
            />
            Região ativa
          </label>
          <p className="editor-ajuda">
            Inativar impede novas atribuições e preserva os vínculos existentes.
          </p>
        </fieldset>
      </form>

      <RodapeEditor
        alvo={rodapeAcoes}
        formId={formId}
        erro={erro}
        ocupado={salvando}
        salvando={salvando}
        desabilitarSalvar={!!espera || bloqueado}
        rotuloSalvar="Salvar região"
        rotuloCancelar={bloqueado && !salvando ? "Fechar" : "Cancelar"}
        onCancelar={onCancelar}
      />
    </>
  );
}
