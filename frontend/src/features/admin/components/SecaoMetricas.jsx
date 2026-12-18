import { Component, lazy, Suspense, useId, useState } from "react";
import {
  ChartBarSquareIcon,
  ChevronDownIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import styles from "./MetricasDashboard.module.css";

// Isola falhas de carregamento do módulo: o restante da Dashboard continua funcionando.
class LimiteMetricas extends Component {
  state = { erro: false };
  static getDerivedStateFromError() {
    return { erro: true };
  }
  render() {
    return this.state.erro ? (
      <div role="alert" className={`${styles.estado} ${styles.estadoErro}`}>
        <ExclamationTriangleIcon
          className={styles.estadoIcone}
          aria-hidden="true"
        />
        <div className={styles.estadoTexto}>
          <p>Não foi possível carregar a seção de visualizações.</p>
          <button
            type="button"
            className={styles.botao}
            onClick={this.props.repetir}
          >
            Tentar carregar seção novamente
          </button>
        </div>
      </div>
    ) : (
      this.props.children
    );
  }
}

function CarregandoSecao() {
  return (
    <div className={styles.estado} role="status">
      <span className={styles.giro} aria-hidden="true" />
      <p>Carregando seção de visualizações…</p>
    </div>
  );
}

// Seção independente e recolhida por padrão: o conteúdo (e o Recharts) só é carregado ao abrir.
export default function SecaoMetricas() {
  const id = useId();
  const tituloId = useId();
  const [aberta, setAberta] = useState(false);
  const [modulo, setModulo] = useState(() => ({
    Conteudo: lazy(() => import("./MetricasDashboard")),
    versao: 0,
  }));
  const { Conteudo, versao } = modulo;
  return (
    <section className={styles.secao} aria-labelledby={tituloId}>
      <header className={styles.cabecalho}>
        <span className={styles.iconeSecao} aria-hidden="true">
          <ChartBarSquareIcon />
        </span>
        <div className={styles.titulos}>
          <h2 id={tituloId}>Interesse do público</h2>
          <p>
            Visualizações de patrimônios registradas por participação opcional,
            separadas dos indicadores do acervo e do feedback.
          </p>
          <small>Os dados só são consultados quando a seção é aberta.</small>
        </div>
        <button
          type="button"
          className={`${styles.botao} ${styles.alternar}`}
          aria-expanded={aberta}
          aria-controls={id}
          onClick={() => setAberta((v) => !v)}
        >
          {aberta ? "Recolher visualizações" : "Consultar visualizações"}
          <ChevronDownIcon className={styles.seta} aria-hidden="true" />
        </button>
      </header>
      <div id={id}>
        {aberta && (
          <LimiteMetricas
            key={versao}
            repetir={() =>
              setModulo({
                Conteudo: lazy(() => import("./MetricasDashboard")),
                versao: versao + 1,
              })
            }
          >
            <Suspense fallback={<CarregandoSecao />}>
              <Conteudo />
            </Suspense>
          </LimiteMetricas>
        )}
      </div>
    </section>
  );
}
