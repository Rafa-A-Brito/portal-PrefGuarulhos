import { AuthContext } from "../../src/context/AuthContextInstance";
import { ErroModalProvider } from "../../src/context/ErroModalContext";
import { administrador } from "./ui_admin_editores";
export function Provedores({
  children,
  usuario = administrador,
  carregando = false,
  atualizarUsuario = () => {},
}) {
  return (
    <AuthContext.Provider value={{ usuario, carregando, atualizarUsuario }}>
      <ErroModalProvider>{children}</ErroModalProvider>
    </AuthContext.Provider>
  );
}
