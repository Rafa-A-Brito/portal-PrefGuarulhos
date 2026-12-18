import { Link } from "react-router-dom";
import { MapPinIcon, ArrowRightIcon } from "@heroicons/react/24/outline";
import { CATEGORIA_META } from "../categoriaMeta";
import { classificarLocalizacao } from "./politicaLocalizacao";
import MetadataEditorial from "../../components/MetadataEditorial/MetadataEditorial";
import FavoritoButton from "../../components/FavoritoButton/FavoritoButton";
import VisitacaoPatrimonio from "../../components/VisitacaoPatrimonio/VisitacaoPatrimonio";
import SituacaoPatrimonio from "../patrimonio/SituacaoPatrimonio";
import ImagemPatrimonio from "../../components/ImagemPatrimonio";
import {
  classeCorCategoria,
  classesFotoPatrimonio,
} from "../patrimonio/cardPatrimonio";
import "../patrimonio/cardPatrimonio.css";
import "./PlaquetaCard.css";

export default function PlaquetaCard({ item }) {
  const meta = CATEGORIA_META[item.categoria];
  const Icon = meta?.Icon;
  const politica = classificarLocalizacao(item);

  return (
    <article
      className={`plaqueta plaqueta--catalogo ${classeCorCategoria(item)}`.trim()}
    >
      <figure className={classesFotoPatrimonio(item) || undefined}>
        <ImagemPatrimonio
          src={item.imagemPrincipal}
          alt={item.nome}
          loading="lazy"
        />
        <span className={`cat-badge cat-${item.categoria}`}>
          {Icon && <Icon className="badge-icon" aria-hidden="true" />}
          {meta?.label ?? item.categoria}
        </span>
        <FavoritoButton item={item} className="destaque-fav" />
        <VisitacaoPatrimonio item={item} />
      </figure>
      <div className="plaqueta-body">
        <MetadataEditorial item={item} />
        <h3>{item.nome}</h3>
        <SituacaoPatrimonio situacao={item.situacao} />
        <div className="bairro">
          <MapPinIcon className="inline-icon" aria-hidden="true" />
          <span>{politica.aviso || item.bairro}</span>
        </div>
        {politica.exibirEndereco && item.cep && (
          <span className="cep">{item.cep}</span>
        )}
        <p className="resumo">{item.resumo}</p>
        <Link
          className="verlink"
          to={`/patrimonios/${item.id}`}
          onClick={(e) => e.stopPropagation()}
        >
          Ver detalhes{" "}
          <ArrowRightIcon className="inline-icon-sm" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
