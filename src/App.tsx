import { AdminAnalyticsCacheBoundary, adminAnalyticsCache, adminAnalyticsKeys } from "@/lib/admin-analytics-cache";
import { NativeBackButton } from "@/components/NativeBackButton";
import { NativePushBridge } from "@/components/NativePushBridge";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { lazy, Suspense, type ReactNode } from "react";
import { PortalAuthProvider } from "./contexts/PortalAuthContext";
import GA4RouteTracker from "./components/GA4RouteTracker";
import MetaRouteTracker from "./components/MetaRouteTracker";
import ScrollToTop from "./components/ScrollToTop";
import PortalLogin from "./pages/PortalLogin";
import { LEGACY_PUBLIC_LANDINGS, publicLandingDestination } from "./lib/public-landing";
const IndexV6 = lazy(() => import("./pages/IndexV6"));
const AppVisualPreview = lazy(() => import("./pages/AppVisualPreview"));
const Quiz = lazy(() => import("./pages/Quiz"));
const CheckoutV2 = lazy(() => import("./pages/CheckoutV2"));
const ThankYou = lazy(() => import("./pages/ThankYou"));
const Reactivation = lazy(() => import("./pages/Reactivation"));
const CancelSubscription = lazy(() => import("./pages/CancelSubscription"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const StartTrial = lazy(() => import("./pages/StartTrial"));
const TrialStarted = lazy(() => import("./pages/TrialStarted"));
const AdminMeditations = lazy(() => import("./pages/AdminMeditations"));
const AdminTests = lazy(() => import("./pages/AdminTests"));
const AdminInstances = lazy(() => import("./pages/AdminInstances"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminSettings = lazy(() => import("./pages/AdminSettings"));
const AdminPrevisao = lazy(() => import("./pages/AdminPrevisao"));
const AdminEngagement = lazy(() => import("./pages/AdminEngagement"));
const AdminMessages = lazy(() => import("./pages/AdminMessages"));
const AdminTemplates = lazy(() => import("./pages/AdminTemplates"));
const AdminEmails = lazy(() => import("./pages/AdminEmails"));
const AdminPopupPreview = lazy(() => import("./pages/AdminPopupPreview"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));
const AdminInstagram = lazy(() => import("./pages/AdminInstagram"));
const AdminSupport = lazy(() => import("./pages/AdminSupport"));
const AdminSupportKnowledge = lazy(() => import("./pages/AdminSupportKnowledge"));
const AdminSupportGaps = lazy(() => import("./pages/AdminSupportGaps"));
const AdminWhatsappRecovery = lazy(() => import("./pages/AdminWhatsappRecovery"));
const AdminSessions = lazy(() => import("./pages/AdminSessions"));
const AdminDegustacao = lazy(() => import("./pages/AdminDegustacao"));
const AdminLayout = lazy(() => import("./components/admin/AdminLayout"));
const UserGuide = lazy(() => import("./pages/UserGuide"));
const Episode = lazy(() => import("./pages/Episode"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
// O aplicativo instalado abre sempre por esta tela. Começar a baixá-la antes
// de o roteador terminar reduz a espera visual sem aumentar o trabalho das outras páginas.
const userPortalModule = window.location.pathname.startsWith("/meu-espaco")
  ? import("./pages/UserPortal")
  : null;
const UserPortal = lazy(() => userPortalModule ?? import("./pages/UserPortal"));
const PortalWhatsAppAccess = lazy(() => import("./pages/PortalWhatsAppAccess"));
const PortalAuthCallback = lazy(() => import("./pages/PortalAuthCallback"));
const DemoInviteAccess = lazy(() => import("./pages/DemoInviteAccess"));
const ReautorizarPix = lazy(() => import("./pages/ReautorizarPix"));
const PixTaster = lazy(() => import("./pages/PixTaster"));
const Degustacao = lazy(() => import("./pages/Degustacao"));
const Oracoes = lazy(() => import("./pages/Oracoes"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const Pagamento = lazy(() => import("./pages/Pagamento"));
const Movement = lazy(() => import("./pages/Movement"));
const MovementArea = lazy(() => import("./pages/MovementArea"));
const AdminMovement = lazy(() => import("./pages/AdminMovement"));
const NotFound = lazy(() => import("./pages/NotFound"));

const PortalRoute = ({ children }: { children: ReactNode }) => (
  <PortalAuthProvider>{children}</PortalAuthProvider>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

adminAnalyticsKeys.forEach(key => queryClient.setQueryDefaults([key], adminAnalyticsCache));

/**
 * Redireciona a raiz e as versões anteriores preservando query string e hash.
 * Sem isso o fbclid do anúncio é descartado e o Meta perde a atribuição
 * do clique (Landing Page Views zeradas).
 */
const RootRedirect = () => (
  <Navigate
    to={publicLandingDestination(window.location.search, window.location.hash)}
    replace
  />
);

// Checkout antigo desativado: mantinha eventos de Lead/InitiateCheckout no Meta
// sem registrar nada no nosso funil, criando divergência de números.
// Redireciona para o /v2/checkout preservando query e hash (fbclid, utm_*).
const LegacyCheckoutRedirect = () => (
  <Navigate
    to={`/v2/checkout${window.location.search}${window.location.hash}`}
    replace
  />
);

const App = () => (
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <AdminAnalyticsCacheBoundary />
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <NativeBackButton />
          <NativePushBridge />
          <ScrollToTop />
          <GA4RouteTracker />
          <MetaRouteTracker />
          <Suspense fallback={<div className="min-h-screen bg-background" aria-label="Abrindo Olá Aura" />}>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            {LEGACY_PUBLIC_LANDINGS.map(path => <Route key={path} path={path} element={<RootRedirect />} />)}
            <Route path="/v6" element={<IndexV6 />} />
            <Route path="/previa-app" element={<AppVisualPreview />} />
            <Route path="/quiz" element={<Quiz />} />
            <Route path="/checkout" element={<LegacyCheckoutRedirect />} />
            <Route path="/v2/checkout" element={<CheckoutV2 />} />
            <Route path="/v6/checkout" element={<CheckoutV2 />} />
            <Route path="/obrigado" element={<ThankYou />} />
            <Route path="/cancelar" element={<CancelSubscription />} />
            {/* Link do winback: mesma tela da oferta, com endereço que não fala em cancelar. */}
            <Route path="/reativar" element={<Reactivation />} />
            <Route path="/termos" element={<TermsOfService />} />
            <Route path="/privacidade" element={<PrivacyPolicy />} />
            <Route path="/experimentar" element={<StartTrial />} />
            <Route path="/trial-iniciado" element={<TrialStarted />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route element={<AdminLayout />}>
              <Route path="/admin/meditacoes" element={<AdminMeditations />} />
              <Route path="/admin/testes" element={<AdminTests />} />
              <Route path="/admin/instancias" element={<AdminInstances />} />
              <Route path="/admin/configuracoes" element={<AdminSettings />} />
              <Route path="/admin/previsao" element={<AdminPrevisao />} />
              <Route path="/admin/engajamento" element={<AdminEngagement />} />
              <Route path="/admin/mensagens" element={<AdminMessages />} />
              <Route path="/admin/templates" element={<AdminTemplates />} />
              <Route path="/admin/emails" element={<AdminEmails />} />
              <Route path="/admin/popup-preview" element={<AdminPopupPreview />} />
              <Route path="/admin/usuarios" element={<AdminUsers />} />
              <Route path="/admin/instagram" element={<AdminInstagram />} />
              <Route path="/admin/suporte" element={<AdminSupport />} />
              <Route path="/admin/suporte/conhecimento" element={<AdminSupportKnowledge />} />
              <Route path="/admin/suporte/gaps" element={<AdminSupportGaps />} />
              <Route path="/admin/whatsapp-inbox" element={<AdminWhatsappRecovery />} />
              <Route path="/admin/sessoes" element={<AdminSessions />} />
              <Route path="/admin/degustacao" element={<AdminDegustacao />} />
              <Route path="/admin/movimento" element={<AdminMovement />} />
            </Route>
            <Route path="/guia" element={<UserGuide />} />
            <Route path="/episodio/:id" element={<Episode />} />
            <Route path="/unsubscribe" element={<Unsubscribe />} />
            <Route path="/meu-espaco" element={<PortalRoute><UserPortal /></PortalRoute>} />
            <Route path="/meu-espaco/entrar" element={<PortalRoute><PortalLogin /></PortalRoute>} />
            <Route path="/meu-espaco/auth/callback" element={<PortalRoute><PortalAuthCallback /></PortalRoute>} />
            <Route path="/meu-espaco/acesso-whatsapp" element={<PortalRoute><PortalWhatsAppAccess /></PortalRoute>} />
            <Route path="/meu-espaco/convite-demo" element={<PortalRoute><DemoInviteAccess /></PortalRoute>} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/pagamento" element={<Pagamento />} />
            <Route path="/movimento" element={<Movement />} />
            <Route path="/movimento/area" element={<PortalRoute><MovementArea /></PortalRoute>} />
            <Route path="/reautorizar-pix" element={<ReautorizarPix />} />
            <Route path="/pix/:token" element={<PixTaster />} />
            <Route path="/degustacao" element={<Degustacao />} />
            <Route path="/teste-gratis" element={<Degustacao />} />
            <Route path="/oracoes" element={<Oracoes />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </HelmetProvider>
);

export default App;
