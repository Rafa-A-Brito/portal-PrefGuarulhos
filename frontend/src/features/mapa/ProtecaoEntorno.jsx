import { useId } from "react";
import { ShieldCheckIcon } from "@heroicons/react/24/outline";

const ORIENTACAO =
  "Consulte a documentação oficial sobre as restrições aplicáveis ao entorno.";
const NOTA_REFERENCIA =
  "O raio é uma referência documental, não uma proibição absoluta de construção.";

/**
 * Seção "Proteção do entorno" do painel do patrimônio selecionado.
 * Só apresenta o que avaliarProtecaoEntorno decidiu; sem raio cadastrado
 * (ou sem consulta concluída) nunca afirma que inexistem restrições.
 */
export default function ProtecaoEntorno({
  protecao,
  exibir,
  onAlternar,
  onTentarNovamente,
}) {
  const id = useId();
  const { estado } = protecao;
  if (estado === "inativo") return null;

  const tituloId = `${id}-titulo`;
  const notaId = `${id}-nota`;

  let corpo;
  switch (estado) {
    case "carregando":
      corpo = (
        <p className="mapa-protecao-texto" role="status">
          Consultando o cadastro do raio de proteção…
        </p>
      );
      break;
    case "erro":
    case "indisponivel":
      corpo = (
        <>
          <p className="mapa-protecao-texto" role="alert">
            {estado === "erro"
              ? "Não foi possível consultar o raio de proteção agora."
              : "Os detalhes atuais deste patrimônio não estão disponíveis para consultar o raio."}
          </p>
          <p className="mapa-protecao-nota">
            Isso não indica que o raio não exista nem que não haja restrições.{" "}
            {ORIENTACAO}
          </p>
          <button
            type="button"
            className="mapa-protecao-tentar"
            onClick={onTentarNovamente}
          >
            Tentar novamente
          </button>
        </>
      );
      break;
    case "fora-do-filtro":
      corpo = (
        <p className="mapa-protecao-nota">
          O raio é consultado enquanto o patrimônio estiver entre os resultados
          filtrados do mapa. {ORIENTACAO}
        </p>
      );
      break;
    case "sem-cadastro":
      corpo = (
        <>
          <p className="mapa-protecao-texto">
            Nenhum raio de proteção do entorno cadastrado neste portal.
          </p>
          <p className="mapa-protecao-nota" id={notaId}>
            Isso não significa ausência de restrições. {ORIENTACAO}
          </p>
        </>
      );
      break;
    case "invalido":
      corpo = (
        <>
          <p className="mapa-protecao-texto">
            O cadastro traz um valor de raio que não pôde ser interpretado.
          </p>
          <p className="mapa-protecao-nota" id={notaId}>
            {ORIENTACAO}
          </p>
        </>
      );
      break;
    default: // "valido"
      corpo = (
        <>
          <p className="mapa-protecao-texto">
            Raio cadastrado:{" "}
            <strong className="mapa-protecao-raio">
              {protecao.raioFormatado}
            </strong>
          </p>
          {protecao.area ? (
            <button
              type="button"
              role="switch"
              aria-checked={exibir}
              aria-describedby={notaId}
              className="mapa-protecao-switch"
              onClick={onAlternar}
            >
              <span className="mapa-protecao-trilho" aria-hidden="true">
                <span className="mapa-protecao-botao" />
              </span>
              <span className="mapa-protecao-switch-texto">
                Exibir área no mapa
              </span>
              <span className="mapa-protecao-switch-estado" aria-hidden="true">
                {exibir ? "Visível" : "Oculta"}
              </span>
            </button>
          ) : (
            <p className="mapa-protecao-ressalva">{protecao.ressalva}</p>
          )}
          <p className="mapa-protecao-nota" id={notaId}>
            {protecao.area &&
              "Área indicativa em escala real: aproxime o mapa para vê-la. "}
            {NOTA_REFERENCIA} {ORIENTACAO}
          </p>
        </>
      );
  }

  return (
    <section
      className="mapa-protecao"
      data-estado={estado}
      aria-labelledby={tituloId}
    >
      <div className="mapa-protecao-cab">
        <span className="mapa-protecao-icone" aria-hidden="true">
          <ShieldCheckIcon width={18} height={18} />
        </span>
        <h4 id={tituloId}>Proteção do entorno</h4>
      </div>
      {corpo}
    </section>
  );
}
