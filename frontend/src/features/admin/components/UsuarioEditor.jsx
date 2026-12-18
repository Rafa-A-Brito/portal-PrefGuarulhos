import useLimiteAdministrativo from "../../../hooks/useLimiteAdministrativo.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../../hooks/useAuth";
import { useErroModal } from "../../../hooks/useErroModal";
import * as adminApi from "../../../services/adminApi";
import ForcaSenha from "./ForcaSenha";
import { RodapeEditor } from "./EditorModal";
import "./UsuarioEditor.css";

const FORMULARIO_VAZIO = { nome: "", email: "", password: "", role: "EDITOR" };

/**
 * Formulário de usuário (criar / editar). Edição lê o usuário por UUID ao
 * montar. Senha só existe na criação; ativar/desativar continua na
 * listagem (PATCH dedicado). A própria conta não pode ser rebaixada.
 *
 * Props:
 *  - usuarioId: UUID do usuário, ou null para criar.
 *  - rodapeAcoes / formId: fornecidos pelo EditorModal.
 *  - onSalvo({ criado, dados }): gravação confirmada (aguardado).
 *  - onIdentificacao(usuario): dados carregados, para o cabeçalho do modal.
 *  - onCancelar / onBusyChange / onDirtyChange: política de fechamento.
 */
export default function UsuarioEditor({
  usuarioId = null,
  rodapeAcoes,
  formId,
  onSalvo,
  onIdentificacao,
  onCancelar,
  onBusyChange,
  onDirtyChange,
}) {
  const criando = !usuarioId;
  const { usuario, atualizarUsuario, carregando: restaurando } = useAuth();
  const { mostrarErro } = useErroModal();
  const [carga, setCarga] = useState(criando ? "ok" : "carregando");
  const [atual, setAtual] = useState(null);
  const [form, setForm] = useState(FORMULARIO_VAZIO);
  const [base, setBase] = useState(JSON.stringify(FORMULARIO_VAZIO));
  const [erro, setErro] = useState("");
  const espera = useLimiteAdministrativo("contas");
  const [salvando, setSalvando] = useState(false);
  const [gravado, setGravado] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const envioRef = useRef(false);
  const montadoRef = useRef(true);
  const pedidoRef = useRef(0);
  const nomeRef = useRef(null);
  const salvarRef = useRef(null);
  const focarSalvarRef = useRef(false);
  const erroPendenteRef = useRef(null);
  const propriaConta = Boolean(atual) && atual.id === usuario?.id;
  const sujo = carga === "ok" && !gravado && JSON.stringify(form) !== base;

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

  // Leitura fresca por UUID. Respostas antigas ou posteriores ao fechamento
  // são descartadas.
  useEffect(() => {
    const controle = pedidoRef;
    if (!usuarioId) return;
    const pedido = ++pedidoRef.current;
    adminApi.buscarUsuario(usuarioId).then(
      (dados) => {
        if (!montadoRef.current || pedido !== pedidoRef.current) return;
        const inicial = {
          nome: dados.nome,
          email: dados.email,
          password: "",
          role: dados.role,
        };
        setAtual(dados);
        setForm(inicial);
        setBase(JSON.stringify(inicial));
        setCarga("ok");
        onIdentificacao?.(dados);
      },
      (error) => {
        if (!montadoRef.current || pedido !== pedidoRef.current) return;
        setCarga("erro");
        mostrarErro(error, { origem: "AdminUsuarios › editar" });
      },
    );
    return () => {
      controle.current++;
    };
  }, [usuarioId, tentativa, mostrarErro, onIdentificacao]);

  // Foco no primeiro campo quando o formulário aparece.
  useEffect(() => {
    if (carga === "ok") nomeRef.current?.focus({ preventScroll: true });
  }, [carga]);

  // Depois de uma falha de gravação, o foco volta ao Salvar já reabilitado e
  // só então o modal de erro global abre (ele devolve o foco ao Salvar).
  useEffect(() => {
    if (salvando || !focarSalvarRef.current) return;
    focarSalvarRef.current = false;
    salvarRef.current?.focus();
    const falha = erroPendenteRef.current;
    erroPendenteRef.current = null;
    if (falha) mostrarErro(falha, { origem: "AdminUsuarios › salvar" });
  }, [salvando, mostrarErro]);

  const alterar = useCallback(
    (campo, valor) => setForm((f) => ({ ...f, [campo]: valor })),
    [],
  );

  async function salvar(event) {
    event.preventDefault();
    if (espera) return;
    // Trava síncrona: um envio por vez; depois de gravado, nunca de novo.
    if (
      envioRef.current ||
      gravado ||
      carga !== "ok" ||
      restaurando ||
      usuario?.perfil !== "ADMIN"
    )
      return;
    setErro("");
    if (criando && Array.from(form.password).length < 12) {
      setErro("A senha deve ter pelo menos 12 caracteres.");
      return;
    }
    if (criando && new TextEncoder().encode(form.password).length > 72) {
      setErro("A senha deve ter no máximo 72 bytes.");
      return;
    }
    envioRef.current = true;
    setSalvando(true);
    let resposta;
    try {
      const dados = {
        nome: form.nome.trim(),
        email: form.email.trim(),
        role: propriaConta ? atual.role : form.role,
      };
      if (criando) {
        resposta = await adminApi.criarUsuario({
          ...dados,
          password: form.password,
        });
      } else {
        resposta = await adminApi.atualizarUsuario(atual.id, dados);
      }
    } catch (error) {
      if (montadoRef.current) {
        if ([400, 409].includes(error.response?.status)) {
          setErro(adminApi.extrairMensagemDeErro(error));
        } else {
          erroPendenteRef.current = error;
        }
        focarSalvarRef.current = true;
        setSalvando(false);
      }
      envioRef.current = false;
      return;
    }
    // Escrita confirmada: este formulário não a repete.
    if (!montadoRef.current) return;
    setGravado(true);
    if (!criando && resposta?.id === usuario?.id) atualizarUsuario(resposta);
    try {
      await onSalvo?.({ criado: criando, dados: resposta });
    } finally {
      if (montadoRef.current) setSalvando(false);
    }
  }

  if (carga === "carregando") {
    return (
      <>
        <div className="editor-carregando" role="status">
          <p>Carregando dados do usuário…</p>
          <div className="editor-carregando-linhas" aria-hidden="true">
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

  if (carga === "erro") {
    return (
      <>
        <div className="editor-estado" role="alert">
          <p>Não foi possível carregar os dados do usuário.</p>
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
        className="admin-form editor-form usuario-form"
        onSubmit={salvar}
      >
        <fieldset className="editor-secao" disabled={salvando || gravado}>
          <legend>Dados da conta</legend>
          <div className="editor-grid">
            <label>
              <span className="editor-rotulo">Nome</span>
              <input
                ref={nomeRef}
                required
                maxLength={100}
                autoComplete="off"
                value={form.nome}
                onChange={(e) => alterar("nome", e.target.value)}
              />
            </label>
            <label>
              <span className="editor-rotulo">E-mail</span>
              <input
                type="email"
                required
                maxLength={254}
                autoComplete="off"
                value={form.email}
                onChange={(e) => alterar("email", e.target.value)}
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="editor-secao" disabled={salvando || gravado}>
          <legend>Acesso ao painel</legend>
          {criando && (
            <div className="usuario-senha">
              <label>
                <span className="editor-rotulo">Senha</span>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Mínimo de 12 caracteres"
                  aria-describedby="forca-senha-usuario"
                  value={form.password}
                  onChange={(e) => alterar("password", e.target.value)}
                />
              </label>
              <ForcaSenha senha={form.password} id="forca-senha-usuario" />
            </div>
          )}
          <label>
            <span className="editor-rotulo">Perfil</span>
            <select
              value={form.role}
              disabled={propriaConta}
              aria-describedby={
                propriaConta ? "aviso-proprio-perfil" : undefined
              }
              onChange={(e) => alterar("role", e.target.value)}
            >
              <option value="EDITOR">Editor (edita rascunhos)</option>
              <option value="ADMIN">Administrador (acesso total)</option>
            </select>
          </label>
          {propriaConta && (
            <p id="aviso-proprio-perfil" className="editor-ajuda">
              Você não pode rebaixar o perfil da própria conta.
            </p>
          )}
          {criando ? (
            <p className="editor-ajuda">
              A conta nasce ativa. A situação (ativo/inativo) é alterada depois,
              na listagem.
            </p>
          ) : (
            <p className="editor-ajuda">
              A senha e a situação da conta não são alteradas aqui: ativar ou
              desativar fica na listagem e a troca de senha é feita por cada
              pessoa em “Alterar senha”.
            </p>
          )}
        </fieldset>
      </form>

      <RodapeEditor
        alvo={rodapeAcoes}
        formId={formId}
        erro={erro}
        ocupado={salvando}
        salvando={salvando}
        desabilitarSalvar={!!espera || gravado}
        salvarRef={salvarRef}
        rotuloSalvar={criando ? "Criar usuário" : "Salvar alterações"}
        onCancelar={onCancelar}
      />
    </>
  );
}
