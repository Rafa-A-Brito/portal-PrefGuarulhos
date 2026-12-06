import { useCallback, useSyncExternalStore } from "react";
import {
  observarPrazo,
  segundosEscrita,
} from "../services/escritaAdministrativa.js";

export default function useLimiteAdministrativo(classe) {
  const subscribe = useCallback((fn) => observarPrazo(classe, fn), [classe]);
  const snapshot = useCallback(() => segundosEscrita(classe), [classe]);
  return useSyncExternalStore(subscribe, snapshot, () => 0);
}
