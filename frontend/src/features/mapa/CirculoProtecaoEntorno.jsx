import { useEffect } from "react";
import { lerEstiloArea } from "./raioProtecaoMapa";

/**
 * Área de proteção do entorno: círculo nativo do Google Maps (raio em metros,
 * exatamente o cadastrado). Não renderiza DOM próprio.
 *
 * - `clickable: false`: não captura cliques nem arrasto; os marcadores
 *   (AdvancedMarkerElement) continuam recebendo `gmp-click`.
 * - Não mexe em zoom, centro nem bounds do mapa.
 * - Removido no cleanup: troca de seleção, ocultar a área, fechar o painel ou
 *   desmontar o mapa.
 */
export default function CirculoProtecaoEntorno({ map, centro, raioMetros }) {
  const { lat, lng } = centro;

  useEffect(() => {
    const maps = window.google?.maps;
    if (!map || !maps?.Circle) return undefined;
    const estilo = lerEstiloArea(map.getDiv?.());
    const circulo = new maps.Circle({
      map,
      center: { lat, lng },
      radius: raioMetros,
      clickable: false,
      draggable: false,
      editable: false,
      zIndex: 0,
      fillColor: estilo.preenchimento,
      fillOpacity: estilo.opacidade,
      strokeColor: estilo.contorno,
      strokeOpacity: 1,
      strokeWeight: 3,
      // O contorno fica por dentro: sua borda externa está no raio cadastrado.
      ...(maps.StrokePosition && { strokePosition: maps.StrokePosition.INSIDE }),
    });
    return () => {
      circulo.setMap(null);
    };
  }, [map, lat, lng, raioMetros]);

  return null;
}
