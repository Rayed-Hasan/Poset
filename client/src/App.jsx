import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Layout from './components/layout/Layout';
import PlanOverviewRouter from './pages/dashboard/PlanOverviewRouter';
import Analytics from './pages/dashboard/Analytics';
import ChannelsPage from './pages/dashboard/ChannelsPage';
import ContactsPage from './pages/dashboard/ContactsPage';
import CRMPage from './pages/dashboard/CRMPage';
import Inbox from './pages/dashboard/Inbox';
import Training from './pages/dashboard/Training';
import Automation from './pages/dashboard/Automation';
import Billing from './pages/dashboard/Billing';
import Settings from './pages/dashboard/Settings';
import Reports from './pages/dashboard/Reports';

// Auth Pages
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import CreateWorkspace from './pages/auth/CreateWorkspace';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import AuthCallback from './pages/auth/AuthCallback';

// Public Landing & Legal
import Landing from './pages/Landing';
import PricingPage from './pages/Pricing';
import PrivacyPolicy from './pages/legal/PrivacyPolicy';
import TermsOfService from './pages/legal/TermsOfService';


// =============================================================================
// Auth Guard — redirects to /login if not authenticated
// =============================================================================
import { useLocation } from 'react-router-dom';

function ProtectedRoute({ children }) {
  const { user, loading, workspaces, initialized } = useAuthStore();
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

  // If user is logged in but has no workspaces, force them to onboarding
  // unless they are already there.
  if (workspaces.length === 0 && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  // If user has workspaces and is trying to go to onboarding, send them to dashboard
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
        <Routes>
          {/* Auth Routes — only accessible when logged out */}
          <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
          <Route path="/signup" element={<GuestRoute><Signup /></GuestRoute>} />
          <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
          <Route path="/auth/reset-password" element={<ResetPassword />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/onboarding" element={<ProtectedRoute><CreateWorkspace /></ProtectedRoute>} />

          {/* Redirect root to dashboard */}
          {/* Public Routes */}
          <Route path="/" element={<Landing />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/legal/privacy" element={<PrivacyPolicy />} />
          <Route path="/legal/terms" element={<TermsOfService />} />

          
          {/* Dashboard Routes — protected */}
          <Route path="/dashboard" element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }>
            <Route index element={<PlanOverviewRouter />} />
            <Route path="inbox" element={<Inbox />} />
            <Route path="contacts" element={<ContactsPage />} />
            <Route path="train" element={<Training />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="auto" element={<GrowthRoute feature="automation"><Automation /></GrowthRoute>} />
            <Route path="crm" element={<GrowthRoute feature="crm"><CRMPage /></GrowthRoute>} />
            <Route path="channels" element={<ChannelsPage />} />
            <Route path="reports" element={<GrowthRoute feature="reports"><Reports /></GrowthRoute>} />
            <Route path="billing" element={<Billing />} />
            <Route path="settings" element={<Settings />} />
          </Route>

          {/* 404 Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthInitializer>
    </BrowserRouter>
  );
}

export default App;