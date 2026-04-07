import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Overview from './pages/dashboard/Overview';
import ChannelsPage from './pages/dashboard/ChannelsPage';
import CRMPage from './pages/dashboard/CRMPage';
import Inbox from './pages/dashboard/Inbox';
import Training from './pages/dashboard/Training';
import Automation from './pages/dashboard/Automation';
import Billing from './pages/dashboard/Billing';
import Settings from './pages/dashboard/Settings';

// Auth Pages
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import CreateWorkspace from './pages/auth/CreateWorkspace';

// Simple Auth Mock for UI Demo
const ProtectedRoute = ({ children }) => {
  // In a real app, we check localStorage.getItem('token')
  return children; 
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Auth Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/onboarding" element={<CreateWorkspace />} />

        {/* Redirect root to dashboard (scoped by ProtectedRoute mockup) */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        
        {/* Dashboard Routes wrapper */}
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }>
          <Route index element={<Overview />} />
          <Route path="inbox" element={<Inbox />} />
          <Route path="train" element={<Training />} />
          <Route path="auto" element={<Automation />} />
          <Route path="crm" element={<CRMPage />} />
          <Route path="channels" element={<ChannelsPage />} />
          <Route path="billing" element={<Billing />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        {/* 404 Fallback */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;