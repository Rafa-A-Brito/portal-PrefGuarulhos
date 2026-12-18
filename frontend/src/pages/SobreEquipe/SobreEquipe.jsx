import { useState } from "react";
import styles from "./SobreEquipe.module.css";
import { PILARES, LIDERANCA, INTEGRANTES, TOTAL_INTEGRANTES, iniciaisDe } from "./equipeDados";

const COR_PILAR = { azul: styles.pontoAzul, verde: styles.pontoVerde, laranja: styles.pontoLaranja };
const COR_FUNDO = {
  navy: styles.fundoNavy,
  azul: styles.fundoAzul,
  verde: styles.fundoVerde,
  oliva: styles.fundoOliva,
  amarelo: styles.fundoAmarelo,
  laranja: styles.fundoLaranja,
  laranjaEscuro: styles.fundoLaranjaEscuro,
};
const COR_FUNCAO = { gerente: styles.funcaoGerente, lider: styles.funcaoLider, admin: styles.funcaoAdmin, dev: styles.funcaoDev };

// Centraliza o rosto no círculo com um recorte uniforme (sem distorcer); o deslocamento é limitado para a foto sempre cobrir o avatar.
function transformacaoAvatar({ x = 50, y = 50, zoom = 1 } = {}) {
  const z = Math.max(1, zoom);
  const limite = (z - 1) / 2;
  const deslocar = (foco) => Math.max(-limite, Math.min(limite, -(foco / 100 - 0.5) * z)) * 100;
  return `translate(${deslocar(x)}%, ${deslocar(y)}%) scale(${z})`;
}

// Avatar circular: foto com alternativa de iniciais (mesmo tamanho) quando não há foto ou a imagem falha ao carregar.
function PainelFoto({ membro }) {
  const [falhou, setFalhou] = useState(false);
  const { foto, nome } = membro;
  return (
    <div className={`${styles.painelFoto} ${COR_FUNDO[membro.fundo]}`}>
      {membro.selo && <span className={`${styles.selo} ${membro.perfil === "gerente" ? styles.seloGerencia : ""}`}>{membro.selo}</span>}
      {foto && !falhou ? (
        <span className={styles.avatar}>
          <img
            src={foto.src}
            width={foto.largura}
            height={foto.altura}
            alt={`Retrato de ${nome}`}
            style={{ transform: transformacaoAvatar(foto.enquadramento) }}
            decoding="async"
            onError={() => setFalhou(true)}
          />
        </span>
      ) : (
        <span className={`${styles.avatar} ${styles.iniciais}`} aria-hidden="true">{membro.iniciais ?? iniciaisDe(nome)}</span>
      )}
    </div>
  );
}

function CartaoMembro({ membro }) {
  return (
    <li className={`${styles.cartao} ${membro.perfil === "gerente" ? styles.cartaoGerencia : ""}`}>
      <PainelFoto membro={membro} />
      <div className={styles.corpo}>
        <span className={`${styles.funcao} ${COR_FUNCAO[membro.perfil]}`}>{membro.funcao}</span>
        <h3>{membro.nome}</h3>
      </div>
    </li>
  );
}

export default function SobreEquipe() {
  return (
    <div className={styles.pagina}>
      <div className={styles.hero}>
        <div className={styles.container}>
          <span className={styles.eyebrow}>Quem faz o portal</span>
          <h1>Preservando a memória e a história de Guarulhos através da tecnologia</h1>
          <p className={styles.lede}>
            O Portal do Patrimônio Cultural reúne, cataloga e aproxima a população dos bens históricos, ambientais e religiosos da cidade.
            Conheça os {TOTAL_INTEGRANTES} integrantes responsáveis pela gestão, liderança técnica e desenvolvimento da plataforma.
          </p>
        </div>
      </div>

      <section className={styles.pilares} aria-labelledby="sobre-pilares">
        <div className={styles.container}>
          <h2 id="sobre-pilares" className={styles.somenteLeitor}>Pilares do projeto</h2>
          <ul className={styles.gradePilares} role="list">
            {PILARES.map((p) => (
              <li key={p.id} className={styles.pilar}>
                <span className={styles.categoria}><span className={`${styles.ponto} ${COR_PILAR[p.cor]}`} aria-hidden="true" />{p.categoria}</span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.equipe} aria-labelledby="sobre-equipe">
        <div className={styles.container}>
          <div className={styles.cabecalhoSecao}>
            <div>
              <h2 id="sobre-equipe">Nossa Equipe</h2>
              <p>Gestão, liderança técnica e desenvolvimento do Portal do Patrimônio Cultural.</p>
            </div>
            <span className={styles.contagem}>{TOTAL_INTEGRANTES} Integrantes</span>
          </div>
          <ul className={styles.lideranca} role="list" aria-label="Gerência e liderança técnica">
            {LIDERANCA.map((m) => <CartaoMembro key={m.id} membro={m} />)}
          </ul>
          <ul className={styles.grade} role="list" aria-label="Demais integrantes, em ordem alfabética">
            {INTEGRANTES.map((m) => <CartaoMembro key={m.id} membro={m} />)}
          </ul>
        </div>
      </section>
    </div>
  );
}
