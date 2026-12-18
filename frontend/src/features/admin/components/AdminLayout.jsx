import AvisoLimite from "./AvisoLimite.jsx";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Squares2X2Icon,
  UsersIcon,
  BuildingLibraryIcon,
  MapPinIcon,
  PhotoIcon,
  NewspaperIcon,
  ArrowLeftIcon,
  ArrowLeftStartOnRectangleIcon,
  LockClosedIcon,
  ClockIcon,
  ChatBubbleLeftRightIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from "@heroicons/react/24/outline";
import { useAuth } from "../../../hooks/useAuth";
import "../admin.css";
import "../admin-extras.css";
// Acréscimos visuais do painel (cores dos ícones, selos de perfil e de
// categoria, upload). Vem DEPOIS do admin.css de propósito: em regras de
// mesma força, a última declarada vence.

// Classe usada por todos os links do menu para marcar o item ativo.
const classeAtiva = ({ isActive }) => (isActive ? "active" : "");

// Preferência de visualização da barra no desktop/tablet. O mobile tem estado
// próprio (só em memória) e nunca grava aqui.
const CHAVE_PREFERENCIA = "admin:barra-lateral";
// Mesmo ponto de corte do @media do admin.css (menu lateral → barra superior).
const CONSULTA_MOVEL = "(max-width: 720px)";

// Armazenamento pode estar bloqueado (navegação privada, política do
// navegador) ou cheio: nesses casos a preferência vale só nesta visita.
function lerPreferencia() {
  try {
    return window.localStorage.getItem(CHAVE_PREFERENCIA) === "recolhida";
  } catch {
    return false;
  }
}

function gravarPreferencia(recolhida) {
  try {
    window.localStorage.setItem(
      CHAVE_PREFERENCIA,
      recolhida ? "recolhida" : "expandida",
    );
  } catch {
    // Sem armazenamento: a barra continua funcionando normalmente.
  }
}

function assinarMovel(avisar) {
  if (typeof window.matchMedia !== "function") return () => {};
  const consulta = window.matchMedia(CONSULTA_MOVEL);
  if (!consulta) return () => {};
  if (consulta.addEventListener) {
    consulta.addEventListener("change", avisar);
    return () => consulta.removeEventListener("change", avisar);
  }
  consulta.addListener?.(avisar);
  return () => consulta.removeListener?.(avisar);
}

function lerMovel() {
  if (typeof window.matchMedia !== "function") return false;
  return Boolean(window.matchMedia(CONSULTA_MOVEL)?.matches);
}

const useEhMovel = () =>
  useSyncExternalStore(assinarMovel, lerMovel, () => false);

function focoVisivel(elemento) {
  try {
    return elemento.matches(":focus-visible");
  } catch {
    return true;
  }
}

/**
 * Dica com o nome do item no trilho recolhido. É um elemento único com
 * position: fixed (fora da barra, que rola e cortaria a dica) e puramente
 * visual: o nome acessível de cada item já existe no próprio link/botão.
 * Aparece ao passar o mouse ou ao focar pelo teclado e some com Esc, ao sair,
 * ao rolar ou quando a barra muda de estado.
 */
function DicaFlutuante({ raizRef, ativa, estado }) {
  const [dica, setDica] = useState(null);

  useEffect(() => {
    const raiz = raizRef.current;
    if (!ativa || !raiz) return undefined;

    const alvo = (e) =>
      e.target instanceof Element ? e.target.closest("[data-dica]") : null;
    const mostrar = (el) => {
      const caixa = el.getBoundingClientRect();
      setDica({
        texto: el.getAttribute("data-dica"),
        top: caixa.top + caixa.height / 2,
        left: caixa.right + 10,
      });
    };
    const esconder = () => setDica(null);

    const aoEntrar = (e) => {
      if (e.pointerType === "touch") return;
      const el = alvo(e);
      if (el) mostrar(el);
    };
    const aoSair = (e) => {
      const el = alvo(e);
      if (el && !el.contains(e.relatedTarget)) esconder();
    };
    const aoFocar = (e) => {
      const el = alvo(e);
      if (el && focoVisivel(el)) mostrar(el);
    };
    const aoDesfocar = (e) => {
      if (alvo(e)) esconder();
    };
    const aoTeclar = (e) => {
      if (e.key === "Escape") esconder();
    };

    raiz.addEventListener("pointerover", aoEntrar);
    raiz.addEventListener("pointerout", aoSair);
    raiz.addEventListener("focusin", aoFocar);
    raiz.addEventListener("focusout", aoDesfocar);
    raiz.addEventListener("scroll", esconder);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      raiz.removeEventListener("pointerover", aoEntrar);
      raiz.removeEventListener("pointerout", aoSair);
      raiz.removeEventListener("focusin", aoFocar);
      raiz.removeEventListener("focusout", aoDesfocar);
      raiz.removeEventListener("scroll", esconder);
      document.removeEventListener("keydown", aoTeclar);
      setDica(null);
    };
  }, [raizRef, ativa, estado]);

  if (!ativa || !dica) return null;
  return (
    <div
      className="admin-sidebar-dica"
      style={{ top: dica.top, left: dica.left }}
      aria-hidden="true"
    >
      {dica.texto}
    </div>
  );
}

/**
 * Link do menu. No trilho recolhido o texto continua no DOM (é o nome
 * acessível do link) e só fica escondido visualmente; `dica` liga a dica
 * flutuante com o mesmo nome.
 */
function ItemMenu({
  to,
  end,
  icone: Icone,
  rotulo,
  dica,
  className = classeAtiva,
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={className}
      data-dica={dica ? rotulo : undefined}
    >
      <Icone width={18} height={18} aria-hidden="true" />
      <span className="admin-sidebar-texto">{rotulo}</span>
    </NavLink>
  );
}

/**
 * Layout que toda página do painel admin usa por baixo: uma barra lateral
 * fixa com os links e, ao lado, o conteúdo de cada página (via Outlet, do
 * react-router). Assim cada página só precisa se preocupar com o próprio
 * conteúdo, sem repetir menu nem cabeçalho.
 *
 * Os links são agrupados por assunto e cada grupo tem uma cor da paleta
 * (ver .admin-sidebar-group--* no admin.css):
 *   Visão geral (azul) · Acervo (verde) · Conteúdo (laranja) · Gestão (oliva)
 *
 * A barra é retrátil:
 *  - desktop/tablet: expandida (240px) ou trilho recolhido (88px) que mantém
 *    os quatro grupos com título compacto, separador colorido, ícones e
 *    dicas. A escolha fica no localStorage (com tratamento de falha);
 *  - mobile: a barra superior recolhe/expande em fluxo, sem gaveta nem
 *    sobreposição. Estado próprio, não compartilhado com o desktop.
 * Alternar só muda atributos do contêiner: o <main>/<Outlet> não é remontado,
 * então formulários, filtros e consultas em andamento seguem intactos.
 */
export default function AdminLayout() {
  const { usuario, logout } = useAuth();
  const { pathname } = useLocation();
  const ehAdmin = usuario?.perfil === "ADMIN";
  const inicial = usuario?.nome?.trim()?.charAt(0)?.toUpperCase() || "?";

  const ehMovel = useEhMovel();
  const [desktopRecolhido, setDesktopRecolhido] = useState(lerPreferencia);
  const [movelRecolhido, setMovelRecolhido] = useState(false);
  const idCorpo = useId();
  const barraRef = useRef(null);

  const recolhido = ehMovel ? movelRecolhido : desktopRecolhido;
  const trilho = !ehMovel && desktopRecolhido;
  // A Dashboard é a única página que aproveita toda a largura liberada;
  // formulários e demais páginas mantêm largura de leitura (admin.css).
  const paginaAmpla = /^\/admin\/?$/.test(pathname);

  const sair = async () => {
    await logout();
  };

  const alternar = () => {
    if (ehMovel) {
      setMovelRecolhido(!movelRecolhido);
      return;
    }
    setDesktopRecolhido(!desktopRecolhido);
    gravarPreferencia(!desktopRecolhido);
  };

  const iconeAlternar = ehMovel ? (
    recolhido ? (
      <ChevronDownIcon width={20} height={20} aria-hidden="true" />
    ) : (
      <ChevronUpIcon width={20} height={20} aria-hidden="true" />
    )
  ) : recolhido ? (
    <ChevronDoubleRightIcon width={20} height={20} aria-hidden="true" />
  ) : (
    <ChevronDoubleLeftIcon width={20} height={20} aria-hidden="true" />
  );

  return (
    <div
      className="admin-shell"
      data-barra={desktopRecolhido ? "recolhida" : "expandida"}
      data-barra-movel={movelRecolhido ? "recolhida" : "expandida"}
    >
      <aside className="admin-sidebar" ref={barraRef}>
        <div className="admin-sidebar-topo">
          <div className="admin-sidebar-brand">
            <BuildingLibraryIcon width={22} height={22} aria-hidden="true" />
            <span className="admin-sidebar-texto">Painel Admin</span>
          </div>

          <button
            type="button"
            className="admin-sidebar-alternar"
            aria-expanded={!recolhido}
            aria-controls={idCorpo}
            aria-label={ehMovel ? "Menu de navegação" : "Barra lateral"}
            data-dica={
              ehMovel
                ? undefined
                : recolhido
                  ? "Expandir barra lateral"
                  : "Recolher barra lateral"
            }
            onClick={alternar}
          >
            {ehMovel && <span aria-hidden="true">Menu</span>}
            {iconeAlternar}
          </button>
        </div>

        <div
          className="admin-sidebar-corpo"
          id={idCorpo}
          hidden={ehMovel && movelRecolhido}
        >
          <nav className="admin-sidebar-nav" aria-label="Menu do painel">
            <section
              className="admin-sidebar-group admin-sidebar-group--visao"
              aria-labelledby="grp-visao"
            >
              <h2
                className="admin-sidebar-label admin-sidebar-label--abrev"
                id="grp-visao"
              >
                <span className="admin-sidebar-rotulo-cheio">Visão geral</span>
                <span className="admin-sidebar-rotulo-curto" aria-hidden="true">
                  Visão
                </span>
              </h2>
              <ItemMenu
                to="/admin"
                end
                icone={Squares2X2Icon}
                rotulo="Dashboard"
                dica={trilho}
              />
            </section>

            <section
              className="admin-sidebar-group admin-sidebar-group--acervo"
              aria-labelledby="grp-acervo"
            >
              <h2 className="admin-sidebar-label" id="grp-acervo">
                Acervo
              </h2>
              <ItemMenu
                to="/admin/patrimonios"
                icone={BuildingLibraryIcon}
                rotulo="Patrimônios"
                dica={trilho}
              />
              {ehAdmin && (
                <ItemMenu
                  to="/admin/regioes"
                  icone={MapPinIcon}
                  rotulo="Regiões"
                  dica={trilho}
                />
              )}
            </section>

            <section
              className="admin-sidebar-group admin-sidebar-group--conteudo"
              aria-labelledby="grp-conteudo"
            >
              <h2 className="admin-sidebar-label" id="grp-conteudo">
                Conteúdo
              </h2>
              <ItemMenu
                to="/admin/exposicoes"
                icone={PhotoIcon}
                rotulo="Exposições"
                dica={trilho}
              />
              <ItemMenu
                to="/admin/novidades"
                icone={NewspaperIcon}
                rotulo="Novidades"
                dica={trilho}
              />
            </section>

            {ehAdmin && (
              <section
                className="admin-sidebar-group admin-sidebar-group--gestao"
                aria-labelledby="grp-gestao"
              >
                <h2 className="admin-sidebar-label" id="grp-gestao">
                  Gestão
                </h2>
                <ItemMenu
                  to="/admin/usuarios"
                  icone={UsersIcon}
                  rotulo="Usuários"
                  dica={trilho}
                />
                <ItemMenu
                  to="/admin/auditoria"
                  icone={ClockIcon}
                  rotulo="Histórico de alterações"
                  dica={trilho}
                />
                <ItemMenu
                  to="/admin/feedback"
                  icone={ChatBubbleLeftRightIcon}
                  rotulo="Feedback do portal"
                  dica={trilho}
                />
              </section>
            )}
          </nav>

          <div className="admin-sidebar-footer">
            <div
              className="admin-sidebar-usuario"
              data-dica={
                trilho
                  ? `${usuario?.nome ?? ""} · ${ehAdmin ? "Administrador" : "Editor"}`
                  : undefined
              }
            >
              <span className="admin-sidebar-avatar" aria-hidden="true">
                {inicial}
              </span>
              <div className="admin-sidebar-usuario-info">
                <strong title={usuario?.nome}>{usuario?.nome}</strong>
                <span
                  className="admin-sidebar-usuario-email"
                  title={usuario?.email}
                >
                  {usuario?.email}
                </span>
                <span
                  className="admin-sidebar-perfil"
                  data-perfil={usuario?.perfil}
                >
                  {ehAdmin ? "Administrador" : "Editor"}
                </span>
              </div>
            </div>

            <div className="admin-sidebar-acoes">
              <ItemMenu
                to="/admin/senha"
                icone={LockClosedIcon}
                rotulo="Alterar senha"
                dica={trilho}
                className="admin-sidebar-sair"
              />
              <ItemMenu
                to="/"
                icone={ArrowLeftIcon}
                rotulo="Voltar ao site"
                dica={trilho}
                className="admin-sidebar-sair"
              />
              <button
                type="button"
                className="admin-sidebar-sair"
                data-dica={trilho ? "Sair" : undefined}
                onClick={sair}
              >
                <ArrowLeftStartOnRectangleIcon
                  width={18}
                  height={18}
                  aria-hidden="true"
                />
                <span className="admin-sidebar-texto">Sair</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      <DicaFlutuante
        raizRef={barraRef}
        ativa={!ehMovel}
        estado={desktopRecolhido}
      />

      <main
        className="admin-content"
        data-largura={paginaAmpla ? "ampla" : undefined}
      >
        <AvisoLimite />
        <Outlet />
      </main>
    </div>
  );
}
