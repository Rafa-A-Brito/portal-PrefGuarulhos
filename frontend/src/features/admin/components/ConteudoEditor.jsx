import useLimiteAdministrativo from "../../../hooks/useLimiteAdministrativo.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useAuth } from "../../../hooks/useAuth";
import { useErroModal } from "../../../hooks/useErroModal";
import {
  extrairMensagemDeErro,
  validarArquivoImagem,
} from "../../../services/adminApi";
import ImagemAdmin from "./ImagemAdmin";
import { RodapeEditor } from "./EditorModal";
import "./ConteudoEditor.css";

const MAX_FONTES = 50;

// Campos de cada recurso (limites e obrigatoriedade preservados de AdminConteudo).
const CAMPOS_EXPO = [
  ["titulo", "Título", true, 200],
  ["artista", "Artista", true, 200],
  ["local", "Local", true, 250],
  ["periodo", "Período", true, 200],
  ["bio", "Biografia", true, 20000, "textarea"],
  ["ctaSaibaMais", "Link para saber mais", false, 2000, "url"],
];
const CAMPOS_NOVIDADE = [
  ["titulo", "Título", true, 200],
  ["tag", "Tag", true, 100],
  ["data", "Data", true, 10, "date"],
  ["resumo", "Resumo", false, 2000, "textarea"],
  ["texto", "Texto", true, 20000, "textarea"],
  ["quando", "Quando", false, 250],
  ["local", "Local", false, 250],
  ["blocoDia", "Dia no bloco", false, 30],
  ["blocoMes", "Mês no bloco", false, 30],
  ["blocoLegenda", "Legenda do bloco", false, 150],
  ["ctaRotulo", "Texto do botão", false, 150],
  ["ctaUrl", "Link do botão", false, 2000, "url"],
];

let contadorFonte = 0;
const novaChave = () => `fonte-${++contadorFonte}`;

function formularioInicial(item = {}) {
  return {
    ...item,
    tipo: item.tipo || "NOTICIA",
    blocoDia: item.bloco?.dia || "",
    blocoMes: item.bloco?.mes || "",
    blocoLegenda: item.bloco?.legenda || "",
    ctaRotulo: item.cta?.rotulo || "",
    ctaUrl: item.cta?.url || "",
    fontes: (item.fontes ?? []).map((f) => ({ ...f, _k: novaChave() })),
    removerImagem: false,
  };
}

/**
 * Editor de conteúdo editorial (exposições, notícias e eventos). Notícias e
 * eventos são a mesma entidade Novidade, diferenciada pelo campo Tipo.
 * Usado no painel (AdminConteudo) e no portal público (ADMIN).
 *
 * Props:
 *  - tipo: "exposicoes" | "novidades" (configuração existente de cada recurso).
 *  - api: exposicoesAdminApi | novidadesAdminApi (conteudoApi).
 *  - id: UUID do registro, ou null para criar. O detalhe administrativo é lido
 *    somente ao montar.
 *  - rodapeAcoes / formId: fornecidos pelo EditorModal.
 *  - onSalvo({ id, criado, dados }): gravação confirmada (aguardado).
 *  - onIdentificacao({ titulo, tipo, status }): dados para o cabeçalho.
 *  - onCancelar / onBusyChange / onDirtyChange: política de fechamento.
 */
export default function ConteudoEditor({
  tipo,
  api,
  id = null,
  rodapeAcoes,
  formId,
  onSalvo,
  onIdentificacao,
  onCancelar,
  onBusyChange,
  onDirtyChange,
}) {
  const novidade = tipo === "novidades";
  const criando = !id;
  const origem = novidade ? "Novidades" : "Exposições";
  const campos = novidade ? CAMPOS_NOVIDADE : CAMPOS_EXPO;
  const { usuario, carregando: restaurando } = useAuth();
  const autorizado =
    !restaurando && ["ADMIN", "EDITOR"].includes(usuario?.perfil);
  const { mostrarErro } = useErroModal();
  const [carga, setCarga] = useState(criando ? "ok" : "carregando");
  const [detalhe, setDetalhe] = useState(null);
  const [form, setForm] = useState(() => formularioInicial());
  const [base, setBase] = useState(() =>
    JSON.stringify(formularioInicial()).replace(/"_k":"[^"]*",?/g, ""),
  );
  const [arquivo, setArquivo] = useState(null);
  const [preview, setPreview] = useState("");
  const [fileKey, setFileKey] = useState(0);
  const [erro, setErro] = useState("");
  const espera = useLimiteAdministrativo("conteudo");
  const esperaUpload = useLimiteAdministrativo("upload");
  const [salvando, setSalvando] = useState(false);
  const [gravado, setGravado] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const envioRef = useRef(false);
  const montadoRef = useRef(true);
  const pedidoRef = useRef(0);
  const primeiroCampoRef = useRef(null);
  const salvarRef = useRef(null);
  const adicionarFonteRef = useRef(null);
  const focarSalvarRef = useRef(false);
  const erroPendenteRef = useRef(null);
  const focarFonteRef = useRef(null);

  const serializar = (f) => JSON.stringify(f).replace(/"_k":"[^"]*",?/g, "");
  const sujo =
    carga === "ok" &&
    !gravado &&
    (arquivo !== null || serializar(form) !== base);

  useEffect(() => {
    montadoRef.current = true;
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

  // Libera o object URL da prévia ao trocar/remover o arquivo e ao desmontar.
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  // Leitura administrativa por UUID, somente ao abrir. Respostas antigas ou
  // posteriores ao fechamento são descartadas.
  useEffect(() => {
    const controle = pedidoRef;
    if (!id) return;
    const pedido = ++pedidoRef.current;
    api.detalhe(id).then(
      (dados) => {
        if (!montadoRef.current || pedido !== pedidoRef.current) return;
        // O servidor continua sendo a autoridade; aqui só se evita abrir
        // para o EDITOR um registro que ele já não pode gravar.
        if (usuario?.perfil === "EDITOR" && dados.status !== "RASCUNHO") {
          setDetalhe(dados);
          setCarga("bloqueado");
          return;
        }
        const inicial = formularioInicial(dados);
        setDetalhe(dados);
        setForm(inicial);
        setBase(serializar(inicial));
        setArquivo(null);
        setPreview("");
        setFileKey((k) => k + 1);
        setCarga("ok");
      },
      (error) => {
        if (!montadoRef.current || pedido !== pedidoRef.current) return;
        setCarga("erro");
        mostrarErro(error, { origem });
      },
    );
    return () => {
      controle.current++;
    };
  }, [id, api, tentativa, usuario?.perfil, mostrarErro, origem]);

  // Cabeçalho do modal: título do registro, tipo e status.
  useEffect(() => {
    onIdentificacao?.({
      titulo: detalhe?.titulo ?? "",
      tipo: novidade ? form.tipo : null,
      status: detalhe?.status ?? "",
    });
  }, [detalhe, novidade, form.tipo, onIdentificacao]);

  useEffect(() => {
    if (carga === "ok")
      primeiroCampoRef.current?.focus({ preventScroll: true });
  }, [carga]);

  // Depois de uma falha de gravação, o foco volta ao Salvar já reabilitado e
  // só então o modal de erro global abre (ele devolve o foco ao Salvar).
  useEffect(() => {
    if (salvando || !focarSalvarRef.current) return;
    focarSalvarRef.current = false;
    salvarRef.current?.focus();
    const falha = erroPendenteRef.current;
    erroPendenteRef.current = null;
    if (falha) mostrarErro(falha, { origem });
  }, [salvando, mostrarErro, origem]);

  const alterar = useCallback(
    (nome, valor) => setForm((anterior) => ({ ...anterior, [nome]: valor })),
    [],
  );

  function selecionarImagem(event) {
    const nova = event.target.files?.[0] || null;
    const problema = nova && validarArquivoImagem(nova);
    if (problema) {
      setErro(problema);
      setArquivo(null);
      setPreview("");
      event.target.value = "";
      return;
    }
    setArquivo(nova);
    setPreview(nova ? URL.createObjectURL(nova) : "");
    setErro("");
    if (nova) alterar("removerImagem", false);
  }

  function alterarFonte(index, nome, valor) {
    setForm((f) => ({
      ...f,
      fontes: f.fontes.map((fonte, i) =>
        i === index ? { ...fonte, [nome]: valor } : fonte,
      ),
    }));
  }

  function adicionarFonte() {
    const chave = novaChave();
    focarFonteRef.current = chave;
    setForm((f) => ({
      ...f,
      fontes: [...f.fontes, { _k: chave, veiculo: "", assunto: "", url: "" }],
    }));
  }

  // Foco no primeiro campo da fonte recém-adicionada.
  useEffect(() => {
    if (!focarFonteRef.current) return;
    document
      .querySelector(`[data-fonte="${focarFonteRef.current}"] input`)
      ?.focus();
    focarFonteRef.current = null;
  }, [form.fontes.length]);

  function removerFonte(index) {
    setForm((f) => ({ ...f, fontes: f.fontes.filter((_, i) => i !== index) }));
    adicionarFonteRef.current?.focus();
  }

  async function salvar(event) {
    event.preventDefault();
    if (espera || (arquivo && esperaUpload)) return;
    // Trava síncrona: um envio por vez; depois de gravado, nunca de novo.
    if (
      envioRef.current ||
      gravado ||
      carga !== "ok" ||
      !autorizado ||
      (usuario?.perfil === "EDITOR" &&
        !criando &&
        detalhe?.status !== "RASCUNHO")
    )
      return;
    if (!novidade && criando && !arquivo) {
      setErro("Envie a imagem da exposição.");
      return;
    }
    if (
      novidade &&
      Boolean(form.ctaRotulo?.trim()) !== Boolean(form.ctaUrl?.trim())
    ) {
      setErro("Preencha o texto e o link do botão juntos.");
      return;
    }
    envioRef.current = true;
    setSalvando(true);
    setErro("");
    // Corpo montado campo a campo: nunca o objeto administrativo completo.
    const dados = Object.fromEntries(
      campos
        .filter(
          ([nome]) =>
            (!nome.startsWith("bloco") && !nome.startsWith("cta")) ||
            nome === "ctaSaibaMais",
        )
        .map(([nome]) => [nome, (form[nome] || "").trim()]),
    );
    if (novidade) {
      Object.assign(dados, {
        tipo: form.tipo,
        bloco: {
          dia: form.blocoDia.trim(),
          mes: form.blocoMes.trim(),
          legenda: form.blocoLegenda.trim(),
        },
        cta: form.ctaUrl?.trim()
          ? { rotulo: form.ctaRotulo.trim(), url: form.ctaUrl.trim() }
          : null,
        fontes: form.fontes.map((fonte) => ({
          veiculo: fonte.veiculo.trim(),
          assunto: (fonte.assunto || "").trim(),
          url: fonte.url.trim(),
        })),
        ...(form.removerImagem && !criando && { imagemUrl: null }),
      });
    }
    let resposta;
    try {
      resposta = criando
        ? await api.criar(dados, arquivo)
        : await api.atualizar(id, dados, arquivo);
    } catch (error) {
      if (montadoRef.current) {
        setErro(extrairMensagemDeErro(error));
        erroPendenteRef.current = error;
        focarSalvarRef.current = true;
        setSalvando(false);
      }
      envioRef.current = false;
      return;
    }
    // Escrita confirmada: este formulário não a repete. Falha posterior ao
    // atualizar a tela é problema de leitura, tratado por quem chamou.
    if (!montadoRef.current) return;
    setGravado(true);
    try {
      await onSalvo?.({
        id: resposta?.id ?? id,
        criado: criando,
        dados: resposta,
      });
    } finally {
      if (montadoRef.current) setSalvando(false);
    }
  }

  const imagem = arquivo ? preview : form.removerImagem ? "" : form.imagemUrl;
  const rotuloImagem =
    !novidade && criando ? "Imagem (obrigatória)" : "Imagem (opcional)";
  const campo = (nome) => campos.find(([n]) => n === nome);

  const renderCampo = (nome) => {
    const [, rotulo, obrigatorio, max, tipoCampo = "text"] = campo(nome);
    const comum = {
      "aria-label": rotulo,
      maxLength: max,
      value: form[nome] || "",
      onChange: (e) => alterar(nome, e.target.value),
    };
    const textarea = tipoCampo === "textarea";
    return (
      <label className={textarea ? "editor-col-2" : undefined}>
        <span className="editor-rotulo">{rotulo}</span>
        {textarea ? (
          <>
            <textarea
              rows={nome === "resumo" ? 3 : 6}
              required={
                obrigatorio || (nome === "resumo" && form.tipo === "NOTICIA")
              }
              {...comum}
            />
            <span className="editor-contador" aria-hidden="true">
              {(form[nome] || "").length}/{max}
            </span>
          </>
        ) : (
          <input
            ref={nome === "titulo" && !novidade ? primeiroCampoRef : undefined}
            type={tipoCampo}
            required={obrigatorio}
            {...comum}
          />
        )}
      </label>
    );
  };

  if (carga === "carregando") {
    return (
      <>
        <div className="editor-carregando" role="status">
          <p>Carregando dados do conteúdo…</p>
          <div className="editor-carregando-linhas" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
        <RodapeEditor
          alvo={rodapeAcoes}
          formId={formId}
          mostrarSalvar={false}
          onCancelar={onCancelar}
        />
      </>
    );
  }

  if (carga === "erro" || carga === "bloqueado") {
    return (
      <>
        <div className="editor-estado" role="alert">
          {carga === "erro" ? (
            <>
              <p>Não foi possível carregar os dados do conteúdo.</p>
              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  setCarga("carregando");
                  setTentativa((n) => n + 1);
                }}
              >
                Tentar novamente
              </button>
            </>
          ) : (
            <p>
              Editores só podem editar conteúdos em rascunho. Este conteúdo está{" "}
              {detalhe?.status === "ARQUIVADO" ? "arquivado" : "publicado"}.
            </p>
          )}
        </div>
        <RodapeEditor
          alvo={rodapeAcoes}
          formId={formId}
          mostrarSalvar={false}
          rotuloCancelar="Fechar"
          onCancelar={onCancelar}
        />
      </>
    );
  }

  return (
    <>
      <form
        id={formId}
        className="admin-form editor-form conteudo-form"
        onSubmit={salvar}
      >
        <fieldset className="conteudo-campos" disabled={salvando || gravado}>
          <legend className="conteudo-legend-oculta">Dados do conteúdo</legend>

          {novidade ? (
            <section className="editor-secao" aria-labelledby="cont-s-ident">
              <h3 id="cont-s-ident" className="editor-secao-titulo">
                Tipo e identificação
              </h3>
              <div className="editor-grid">
                <label>
                  <span className="editor-rotulo">Tipo</span>
                  <select
                    ref={primeiroCampoRef}
                    value={form.tipo}
                    onChange={(e) => alterar("tipo", e.target.value)}
                  >
                    <option value="NOTICIA">Notícia</option>
                    <option value="EVENTO">Evento</option>
                  </select>
                </label>
                {renderCampo("tag")}
                {renderCampo("data")}
                <div className="editor-col-2">{renderCampo("titulo")}</div>
              </div>
            </section>
          ) : (
            <section className="editor-secao" aria-labelledby="cont-s-ident">
              <h3 id="cont-s-ident" className="editor-secao-titulo">
                Identificação
              </h3>
              <div className="editor-grid">
                <div className="editor-col-2">{renderCampo("titulo")}</div>
                {renderCampo("artista")}
                {renderCampo("periodo")}
                <div className="editor-col-2">{renderCampo("local")}</div>
              </div>
            </section>
          )}

          <section className="editor-secao" aria-labelledby="cont-s-texto">
            <h3 id="cont-s-texto" className="editor-secao-titulo">
              {novidade ? "Conteúdo" : "Sobre a exposição"}
            </h3>
            <div className="editor-grid">
              {novidade ? (
                <>
                  {renderCampo("resumo")}
                  {renderCampo("texto")}
                </>
              ) : (
                renderCampo("bio")
              )}
            </div>
          </section>

          {novidade && (
            <section className="editor-secao" aria-labelledby="cont-s-onde">
              <h3 id="cont-s-onde" className="editor-secao-titulo">
                Quando e onde
              </h3>
              <p className="editor-secao-desc">
                Texto livre, exibido ao público (não é uma agenda estruturada).
              </p>
              <div className="editor-grid">
                {renderCampo("quando")}
                {renderCampo("local")}
              </div>
            </section>
          )}

          <section className="editor-secao" aria-labelledby="cont-s-img">
            <h3 id="cont-s-img" className="editor-secao-titulo">
              Imagem
            </h3>
            <label>
              <span className="editor-rotulo">{rotuloImagem}</span>
              <input
                key={fileKey}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={selecionarImagem}
                required={!novidade && criando}
              />
            </label>
            <p className="editor-ajuda">
              JPEG, PNG, WebP ou GIF, até 10 MB. Nada é enviado antes de salvar.
              {!novidade &&
                !criando &&
                " Sem novo arquivo, a imagem atual é mantida."}
            </p>
            {imagem && (
              <div className="conteudo-previa">
                <ImagemAdmin
                  src={imagem}
                  alt="Prévia da imagem"
                  style={{
                    maxWidth: "100%",
                    width: 280,
                    maxHeight: 220,
                    objectFit: "contain",
                  }}
                />
              </div>
            )}
            {novidade && form.imagemUrl && !arquivo && (
              <label className="editor-check">
                <input
                  type="checkbox"
                  checked={form.removerImagem}
                  onChange={(e) => alterar("removerImagem", e.target.checked)}
                />
                Remover imagem atual
              </label>
            )}
          </section>

          {novidade && (
            <section className="editor-secao" aria-labelledby="cont-s-bloco">
              <h3 id="cont-s-bloco" className="editor-secao-titulo">
                Bloco visual da data
              </h3>
              <p className="editor-secao-desc">
                Aparece no cartão da agenda e na lista de detalhes. Vazio, usa a
                data.
              </p>
              <div className="editor-grid">
                {renderCampo("blocoDia")}
                {renderCampo("blocoMes")}
                <div className="editor-col-2">
                  {renderCampo("blocoLegenda")}
                </div>
              </div>
            </section>
          )}

          {novidade && (
            <section className="editor-secao" aria-labelledby="cont-s-cta">
              <h3 id="cont-s-cta" className="editor-secao-titulo">
                Botão de ação (opcional)
              </h3>
              <p className="editor-secao-desc">
                Preencha o texto e o link juntos, ou deixe os dois vazios.
              </p>
              <div className="editor-grid">
                {renderCampo("ctaRotulo")}
                {renderCampo("ctaUrl")}
              </div>
            </section>
          )}

          {!novidade && (
            <section className="editor-secao" aria-labelledby="cont-s-cta">
              <h3 id="cont-s-cta" className="editor-secao-titulo">
                Link externo (opcional)
              </h3>
              <div className="editor-grid">
                <div className="editor-col-2">
                  {renderCampo("ctaSaibaMais")}
                </div>
              </div>
            </section>
          )}

          {novidade && (
            <section className="editor-secao" aria-labelledby="cont-s-fontes">
              <h3 id="cont-s-fontes" className="editor-secao-titulo">
                Fontes{" "}
                <span className="conteudo-fontes-qtd">
                  ({form.fontes.length}/{MAX_FONTES})
                </span>
              </h3>
              {form.fontes.length === 0 && (
                <p className="editor-ajuda">Nenhuma fonte adicionada.</p>
              )}
              {form.fontes.map((fonte, index) => (
                <div
                  className="conteudo-fonte"
                  key={fonte._k}
                  data-fonte={fonte._k}
                  role="group"
                  aria-label={`Fonte ${index + 1}`}
                >
                  <div className="editor-grid">
                    {[
                      ["veiculo", "Veículo", 200],
                      ["assunto", "Assunto", 500],
                      ["url", "URL", 2000],
                    ].map(([nome, rotulo, max]) => (
                      <label
                        key={nome}
                        className={nome === "url" ? "editor-col-2" : undefined}
                      >
                        <span className="editor-rotulo">{rotulo}</span>
                        <input
                          type={nome === "url" ? "url" : "text"}
                          required={nome !== "assunto"}
                          maxLength={max}
                          value={fonte[nome] || ""}
                          onChange={(e) =>
                            alterarFonte(index, nome, e.target.value)
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <button
                    className="btn-outline conteudo-fonte-remover"
                    type="button"
                    onClick={() => removerFonte(index)}
                  >
                    <TrashIcon width={16} height={16} aria-hidden="true" />
                    Remover fonte
                  </button>
                </div>
              ))}
              <button
                ref={adicionarFonteRef}
                className="btn-outline"
                type="button"
                disabled={form.fontes.length >= MAX_FONTES}
                onClick={adicionarFonte}
              >
                <PlusIcon width={16} height={16} aria-hidden="true" />
                Adicionar fonte
              </button>
            </section>
          )}
        </fieldset>
      </form>

      <RodapeEditor
        alvo={rodapeAcoes}
        formId={formId}
        erro={erro}
        ocupado={salvando}
        salvando={salvando}
        desabilitarSalvar={!!espera || (!!arquivo && !!esperaUpload) || gravado}
        salvarRef={salvarRef}
        onCancelar={onCancelar}
      />
    </>
  );
}
