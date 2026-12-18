import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { ArrowPathIcon, CheckCircleIcon } from "@heroicons/react/24/outline";

import Navbar from "./components/Navbar/NavBar";
import Footer from "./components/Footer/Footer";
import ErrorBoundary from "./components/ErroModal/ErroBoundary";

import Inicio from "./pages/Inicio/Inicio";
import Mapa from "./pages/Mapa/Mapa";
import Patrimonios from "./pages/Patrimonios/Patrimonios";
import ConhecaMais from "./pages/ConhecaMais/ConhecaMais";
import PatrimonioDetalhe from "./pages/PatrimonioDetalhe/PatrimonioDetalhe";
import Contato from "./pages/Contato/Contato";
import Feedback from "./pages/Feedback/Feedback";
import NaoEncontrada from "./pages/NaoEncontrada/NaoEncontrada";
import SobreEquipe from "./pages/SobreEquipe/SobreEquipe";

import { PatrimoniosProvider } from "./context/PatrimoniosContext";
import { AuthProvider } from "./context/AuthContext";
import { ErroModalProvider } from "./context/ErroModalContext";
import { useAuth } from "./hooks/useAuth";
import { useOrientacaoPagina } from "./hooks/useOrientacaoPagina";

import RotaProtegida from "./features/admin/components/RotaProtegida";
import AdminLayout from "./features/admin/components/AdminLayout";
import LoginAdmin from "./features/admin/pages/LoginAdmin";
import AdminDashboard from "./features/admin/pages/AdminDashboard";
import AdminUsuarios from "./features/admin/pages/AdminUsuarios";
import AdminPatrimonios from "./features/admin/pages/AdminPatrimonios";
import AdminRegioes from "./features/admin/pages/AdminRegioes";
import AdminExposicoes from "./features/admin/pages/AdminExposicoes";
import AdminNovidades from "./features/admin/pages/AdminNovidades";
import ConhecaMaisDetalhes from "./pages/ConhecaMaisDetalhes/ConhecaMaisDetalhes";
import AdminSenha from "./features/admin/pages/AdminSenha";
import AdminAuditoria from "./features/admin/pages/AdminAuditoria";
import AdminFeedback from "./features/admin/pages/AdminFeedback";

// Tempo mínimo de cada etapa da transição, só para a tela não "piscar" quando
// a verificação termina rápido demais. O spinner NÃO depende de tempo fixo:
// ele gira até a verificação de verdade (AuthContext) terminar.
const TEMPO_MINIMO_CARREGANDO_MS = 900;
const TEMPO_VERIFICADO_MS = 1100;

/**
 * Tela de transição ao abrir o painel (/admin).
 *
 * - "pronto" vem da verificação real da sessão (AuthContext.carregando).
 *   Enquanto ela não termina, o ícone de carregamento continua girando.
 * - Quando a verificação termina (e o tempo mínimo passou), o ícone vira um
 *   "check" verde, a tela mostra o nome da pessoa e depois chama onConcluir.
 */
function AdminLoading({ pronto, nome, onConcluir }) {
  const [minimoPassou, setMinimoPassou] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => setMinimoPassou(true),
      TEMPO_MINIMO_CARREGANDO_MS,
    );
    return () => clearTimeout(timer);
  }, []);

  const verificado = pronto && minimoPassou;

  useEffect(() => {
    if (!verificado) return undefined;

    const timer = setTimeout(onConcluir, TEMPO_VERIFICADO_MS);
    return () => clearTimeout(timer);
  }, [verificado, onConcluir]);

  const primeiroNome = nome?.split(" ")[0];

  return (
    <div className="admin-transicao" role="status" aria-live="polite">
      <div className="admin-transicao-card">
        <img
          className="admin-transicao-logo"
          src="/logo_guarulhos.png"
          alt="Prefeitura de Guarulhos"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />

        <span className={`admin-transicao-icone${verificado ? " is-ok" : ""}`}>
          {verificado ? (
            <CheckCircleIcon width={36} height={36} />
          ) : (
            <ArrowPathIcon width={34} height={34} className="icon-spin" />
          )}
        </span>

        <h2>{verificado ? "Acesso verificado" : "Verificando seu acesso"}</h2>

        <p>
          {verificado
            ? `Olá${primeiroNome ? `, ${primeiroNome}` : ""}. Abrindo o painel…`
            : "Confirmando sua sessão no painel administrativo."}
        </p>

        <div className={`admin-transicao-barra${verificado ? " is-ok" : ""}`}>
          <span />
        </div>
      </div>
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  const { carregando: verificandoSessao, autenticado, usuario } = useAuth();

  // A transição aparece uma vez por entrada no painel (login ou recarga em
  // /admin). Antes ela dependia de location.key, que muda a cada navegação:
  // clicar em "Dashboard" no menu lateral repetia a tela cheia de ~2 s toda vez.
  const [transicaoVista, setTransicaoVista] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    // Saiu (ou a sessão expirou): no próximo login a transição volta a aparecer.
    if (!verificandoSessao && !autenticado) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTransicaoVista(false);
    }
  }, [verificandoSessao, autenticado]);

  const concluirTransicao = useCallback(() => setTransicaoVista(true), []);

  const emTransicao = location.pathname === "/admin" && !transicaoVista;
  useOrientacaoPagina(
    (location.pathname.startsWith("/admin") && verificandoSessao) ||
      (emTransicao && autenticado),
  );

  // Sem sessão (e já verificado), não há o que "validar": deixa a
  // RotaProtegida mandar a pessoa para o login em vez de mostrar a transição.
  if (emTransicao && (verificandoSessao || autenticado)) {
    return (
      <AdminLoading
        pronto={!verificandoSessao && autenticado}
        nome={usuario?.nome}
        onConcluir={concluirTransicao}
      />
    );
  }

  return (
    <Routes location={location}>
      {/* ===== Site público ===== */}

      <Route
        path="/*"
        element={
          <div className="app-container">
            <Navbar />

            <main className="app-main">
              <div key={location.pathname} className="page-transition">
                <Routes location={location}>
                  <Route path="/" element={<Inicio />} />

                  <Route path="/mapa" element={<Mapa />} />

                  <Route path="/patrimonios" element={<Patrimonios />} />

                  <Route
                    path="/patrimonios/:id"
                    element={<PatrimonioDetalhe />}
                  />

                  <Route path="/conheca-mais" element={<ConhecaMais />} />
                  <Route
                    path="/conheca-mais/detalhes"
                    element={<ConhecaMaisDetalhes />}
                  />

                  <Route path="/contato" element={<Contato />} />
                  <Route path="/feedback" element={<Feedback />} />
                  <Route path="/sobre-a-equipe" element={<SobreEquipe />} />

                  <Route path="*" element={<NaoEncontrada />} />
                </Routes>
              </div>
            </main>

            <Footer />
          </div>
        }
      />

      {/* ===== Área administrativa =====
         O backend tem dois perfis: ADMIN (tudo) e EDITOR (cria patrimônios
         e edita apenas rascunhos; não publica, não arquiva e não cria
         usuários). Aqui o guard só decide o que aparece na tela; quem
         impede de verdade é o authorize() do backend. */}

      <Route path="/admin/login" element={<LoginAdmin />} />

      <Route element={<RotaProtegida permissoes={["ADMIN", "EDITOR"]} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/patrimonios" element={<AdminPatrimonios />} />
          <Route path="/admin/exposicoes" element={<AdminExposicoes />} />
          <Route path="/admin/novidades" element={<AdminNovidades />} />
          <Route path="/admin/senha" element={<AdminSenha />} />

          <Route element={<RotaProtegida permissoes={["ADMIN"]} />}>
            <Route path="/admin/auditoria" element={<AdminAuditoria />} />
            <Route path="/admin/feedback" element={<AdminFeedback />} />
            <Route path="/admin/regioes" element={<AdminRegioes />} />
            <Route path="/admin/usuarios" element={<AdminUsuarios />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ErroModalProvider>
      <ErrorBoundary>
        <AuthProvider>
          <PatrimoniosProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </PatrimoniosProvider>
        </AuthProvider>
      </ErrorBoundary>
    </ErroModalProvider>
  );
}
