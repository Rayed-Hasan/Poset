import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
const Layout = lazy(() => import('./components/layout/Layout'));
const PlanOverviewRouter = lazy(() => import('./pages/dashboard/PlanOverviewRouter'));
const Analytics = lazy(() => import('./pages/dashboard/Analytics'));
const ChannelsPage = lazy(() => import('./pages/dashboard/ChannelsPage'));
const ContactsPage = lazy(() => import('./pages/dashboard/ContactsPage'));
const CRMPage = lazy(() => import('./pages/dashboard/CRMPage'));
const Inbox = lazy(() => import('./pages/dashboard/Inbox'));
const Training = lazy(() => import('./pages/dashboard/Training'));
const Automation = lazy(() => import('./pages/dashboard/Automation'));
const Billing = lazy(() => import('./pages/dashboard/Billing'));
const Settings = lazy(() => import('./pages/dashboard/Settings'));
const Reports = lazy(() => import('./pages/dashboard/Reports'));

// Auth Pages
const Login = lazy(() => import('./pages/auth/Login'));
const Signup = lazy(() => import('./pages/auth/Signup'));
const QuickSetup = lazy(() => import('./pages/auth/QuickSetup'));
const CreateWorkspace = lazy(() => import('./pages/auth/CreateWorkspace'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
const AuthCallback = lazy(() => import('./pages/auth/AuthCallback'));
const MfaSetup = lazy(() => import('./pages/auth/MfaSetup'));
const MfaChallenge = lazy(() => import('./pages/auth/MfaChallenge'));
const InviteAccept = lazy(() => import('./pages/auth/InviteAccept'));

// Public Landing & Legal
const Landing = lazy(() => import('./pages/Landing'));
const PricingPage = lazy(() => import('./pages/Pricing'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const FeaturesPage = lazy(() => import('./pages/FeaturesPage'));
const BlogPage = lazy(() => import('./pages/BlogPage'));
const CareersPage = lazy(() => import('./pages/CareersPage'));
const RoadmapPage = lazy(() => import('./pages/RoadmapPage'));
const FAQPage = lazy(() => import('./pages/FAQPage'));
const PrivacyPolicy = lazy(() => import('./pages/legal/PrivacyPolicy'));
const TermsOfService = lazy(() => import('./pages/legal/TermsOfService'));
const CookiePolicy = lazy(() => import('./pages/legal/CookiePolicy'));
const FromInterakt = lazy(() => import('./pages/migrate/FromInterakt'));
const FromZoko = lazy(() => import('./pages/migrate/FromZoko'));

function RouteScrollManager() {
  const location = useLocation();
  const { pathname, hash } = location;

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }

    const raf = window.requestAnimationFrame(() => {
      const elementId = decodeURIComponent(hash.replace('#', ''));
      const target = document.getElementById(elementId);
      if (target) {
        target.scrollIntoView({ block: 'start' });
      }
    });

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [pathname, hash]);

  return null;
}


function RouteFallback() {
  return (
    <div className="min-h-screen bg-shell flex items-center justify-center">
      <div className="w-10 h-10 border-2 border-text-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function withSuspense(element) {
  return <Suspense fallback={<RouteFallback />}>{element}</Suspense>;
}

// =============================================================================
// Auth Guard — redirects to /login if not authenticated
// =============================================================================

function ProtectedRoute({ children }) {
  const { user, loading, workspaces, initialized, mfaEnabled, mfaVerified } = useAuthStore();
  const location = useLocation();

  if (loading || !initialized) {
    return (
      <div className="min-h-screen bg-shell flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-text-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-[13px] font-bold text-text-muted uppercase tracking-widest">
            Initializing
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If MFA is enabled but not verified in this session, redirect to challenge
  if (mfaEnabled && !mfaVerified && location.pathname !== '/auth/mfa/challenge') {
    return <Navigate to="/auth/mfa/challenge" state={{ from: location }} replace />;
  }

  // If user is logged in but has no workspaces, force them to quick setup
  // unless they are already there.
  if (workspaces.length === 0 && location.pathname !== '/quick-setup') {
    return <Navigate to="/quick-setup" replace />;
  }

  // If user has workspaces and is trying to go to quick setup, send them to dashboard
  if (workspaces.length > 0 && location.pathname === '/quick-setup') {
    return <Navigate to="/dashboard" replace />;
  }

  // Keep backward compatibility for /onboarding route
  if (workspaces.length > 0 && location.pathname === '/onboarding') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function GuestRoute({ children }) {
  const { user, loading, initialized } = useAuthStore();

  if (loading || !initialized) {
    return (
      <div className="min-h-screen bg-shell flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-text-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function GrowthRoute({ children, feature = 'growth_feature' }) {
  const { workspace, loading, initialized } = useAuthStore();

  if (loading || !initialized) {
    return (
      <div className="min-h-screen bg-shell flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-text-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Bypass plan restrictions in development
  if (import.meta.env.DEV) {
    return children;
  }

  const plan = workspace?.plan === 'pro' ? 'scale' : (workspace?.plan || 'starter');
  if (plan === 'starter') {
    return <Navigate to={`/dashboard/billing?upgrade=growth&feature=${feature}`} replace />;
  }

  return children;
}

// =============================================================================
// Auth Initializer — sets up Supabase auth listener at app root
// =============================================================================
function AuthInitializer({ children }) {
  const initialize = useAuthStore((s) => s.initialize);

  useEffect(() => {
    initialize();
  }, [initialize]);

  return children;
}

// =============================================================================
// App
// =============================================================================
function App() {
  return (
    <BrowserRouter>
      <AuthInitializer>
        <RouteScrollManager />
        <Routes>
          {/* Auth Routes — only accessible when logged out */}
          <Route path="/login" element={<GuestRoute>{withSuspense(<Login />)}</GuestRoute>} />
          <Route path="/signup" element={<GuestRoute>{withSuspense(<Signup />)}</GuestRoute>} />
          <Route path="/forgot-password" element={<GuestRoute>{withSuspense(<ForgotPassword />)}</GuestRoute>} />
          <Route path="/auth/reset-password" element={withSuspense(<ResetPassword />)} />
          <Route path="/auth/callback" element={withSuspense(<AuthCallback />)} />
          <Route path="/auth/mfa/setup" element={<ProtectedRoute>{withSuspense(<MfaSetup />)}</ProtectedRoute>} />
          <Route path="/auth/mfa/challenge" element={withSuspense(<MfaChallenge />)} />
          <Route path="/invite/:token" element={withSuspense(<InviteAccept />)} />
          <Route path="/quick-setup" element={<ProtectedRoute>{withSuspense(<QuickSetup />)}</ProtectedRoute>} />
          <Route path="/onboarding" element={<ProtectedRoute>{withSuspense(<CreateWorkspace />)}</ProtectedRoute>} />

          {/* Redirect root to dashboard */}
          {/* Public Routes */}
          <Route path="/" element={withSuspense(<Landing />)} />
          <Route path="/about" element={withSuspense(<AboutPage />)} />
          <Route path="/features" element={withSuspense(<FeaturesPage />)} />
          <Route path="/blog" element={withSuspense(<BlogPage />)} />
          <Route path="/careers" element={withSuspense(<CareersPage />)} />
          <Route path="/roadmap" element={withSuspense(<RoadmapPage />)} />
          <Route path="/faq" element={withSuspense(<FAQPage />)} />
          <Route path="/pricing" element={withSuspense(<PricingPage />)} />
          <Route path="/legal/privacy" element={withSuspense(<PrivacyPolicy />)} />
          <Route path="/legal/terms" element={withSuspense(<TermsOfService />)} />
          <Route path="/legal/cookie-policy" element={withSuspense(<CookiePolicy />)} />
          <Route path="/migrate/interakt" element={withSuspense(<FromInterakt />)} />
          <Route path="/migrate/zoko" element={withSuspense(<FromZoko />)} />

          
          {/* Dashboard Routes — protected */}
          <Route path="/dashboard" element={
            <ProtectedRoute>
              {withSuspense(<Layout />)}
            </ProtectedRoute>
          }>
            <Route index element={withSuspense(<PlanOverviewRouter />)} />
            <Route path="inbox" element={withSuspense(<Inbox />)} />
            <Route path="contacts" element={withSuspense(<ContactsPage />)} />
            <Route path="train" element={withSuspense(<Training />)} />
            <Route path="analytics" element={withSuspense(<Analytics />)} />
            <Route path="auto" element={<GrowthRoute feature="automation">{withSuspense(<Automation />)}</GrowthRoute>} />
            <Route path="crm" element={<GrowthRoute feature="crm">{withSuspense(<CRMPage />)}</GrowthRoute>} />
            <Route path="channels" element={withSuspense(<ChannelsPage />)} />
            <Route path="reports" element={<GrowthRoute feature="reports">{withSuspense(<Reports />)}</GrowthRoute>} />
            <Route path="billing" element={withSuspense(<Billing />)} />
            <Route path="settings" element={withSuspense(<Settings />)} />
          </Route>

          {/* 404 Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthInitializer>
    </BrowserRouter>
  );
}

export default App;