import React, { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { Sidebar } from './components/layout/Sidebar.jsx';
import { Header } from './components/layout/Header.jsx';
import { checkBackendHealth } from './services/api.js';

// Public Auth Pages
import { LoginPage } from './pages/auth/LoginPage.jsx';
import { RegisterPage } from './pages/auth/RegisterPage.jsx';
import { VerifyEmailOtpPage } from './pages/auth/VerifyEmailOtpPage.jsx';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage.jsx';
import { VerifyResetOtpPage } from './pages/auth/VerifyResetOtpPage.jsx';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage.jsx';
import { PendingApprovalPage } from './pages/auth/PendingApprovalPage.jsx';
import { AccountStatusPage } from './pages/auth/AccountStatusPage.jsx';

// Role Dashboards
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.jsx';
import { StaffDashboardPage } from './pages/staff/StaffDashboardPage.jsx';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage.jsx';

function AppContent() {
  const { user, loading, isAuthenticated, role } = useAuth();

  // Navigation State with hash support
  const getInitialRoute = () => {
    const hash = window.location.hash.replace(/^#\/?/, '');
    return hash || 'login';
  };

  const [currentRoute, setCurrentRoute] = useState(getInitialRoute);
  const [routeParams, setRouteParams] = useState({});
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [backendConnected, setBackendConnected] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);

  // Sync hash on navigation
  const navigateTo = useCallback((route, params = {}) => {
    setCurrentRoute(route);
    setRouteParams(params);
    window.location.hash = `#/${route}`;
  }, []);

  // Listen to browser hash changes
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '');
      if (hash && hash !== currentRoute) {
        setCurrentRoute(hash);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [currentRoute]);

  // Periodic telemetry and health check
  useEffect(() => {
    let isMounted = true;
    const check = () => {
      checkBackendHealth().then((res) => {
        if (isMounted) {
          setBackendConnected(res.connected);
          if (res.data?.ai) {
            setAiStatus(res.data.ai);
          }
        }
      });
    };

    check();
    const interval = setInterval(check, 20000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Role-based routing redirection
  useEffect(() => {
    if (loading) return;

    const publicRoutes = [
      'login',
      'register',
      'verify-email',
      'forgot-password',
      'verify-reset-otp',
      'reset-password',
      'pending-approval',
      'account-status',
    ];

    if (!isAuthenticated) {
      if (!publicRoutes.includes(currentRoute)) {
        navigateTo('login');
      }
    } else {
      // User is authenticated
      if (user.accountStatus === 'rejected') {
        navigateTo('account-status', { reason: user.rejectionReason });
      } else if (user.accountStatus === 'suspended') {
        navigateTo('account-status', { status: 'suspended' });
      } else if (!user.isEmailVerified) {
        navigateTo('verify-email', { email: user.email });
      } else if (!user.isApproved) {
        navigateTo('pending-approval', { email: user.email });
      } else if (publicRoutes.includes(currentRoute)) {
        // Authenticated user on login/register route -> redirect to their role portal
        if (role === 'admin') navigateTo('admin');
        else if (role === 'staff') navigateTo('staff');
        else navigateTo('dashboard');
      }
    }
  }, [isAuthenticated, loading, role, user, currentRoute, navigateTo]);

  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-[#f8fafc] text-slate-500 text-xs">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mb-3" />
        <span>Authenticating session with StudentOS backend...</span>
      </div>
    );
  }

  // Render Public Auth Pages
  if (!isAuthenticated || currentRoute === 'pending-approval' || currentRoute === 'account-status' || currentRoute === 'verify-email') {
    switch (currentRoute) {
      case 'register':
        return <RegisterPage onNavigate={navigateTo} />;
      case 'verify-email':
        return <VerifyEmailOtpPage email={routeParams.email || ''} onNavigate={navigateTo} />;
      case 'forgot-password':
        return <ForgotPasswordPage onNavigate={navigateTo} />;
      case 'verify-reset-otp':
        return <VerifyResetOtpPage email={routeParams.email || ''} onNavigate={navigateTo} />;
      case 'reset-password':
        return <ResetPasswordPage resetToken={routeParams.resetToken || ''} onNavigate={navigateTo} />;
      case 'pending-approval':
        return <PendingApprovalPage email={routeParams.email || ''} onNavigate={navigateTo} />;
      case 'account-status':
        return <AccountStatusPage status={routeParams.status || 'rejected'} reason={routeParams.reason} onNavigate={navigateTo} />;
      case 'login':
      default:
        return <LoginPage onNavigate={navigateTo} />;
    }
  }

  // Render Protected Authenticated Workspace
  const renderDashboardByRole = () => {
    if (role === 'admin') {
      return <AdminDashboardPage />;
    }
    if (role === 'staff') {
      return <StaffDashboardPage />;
    }
    return <StudentDashboardPage />;
  };

  return (
    <div className="flex h-screen bg-[#f7f8fc] text-slate-900 font-sans antialiased overflow-hidden">
      <Sidebar
        activeTab={currentRoute}
        onSelectTab={(tab) => navigateTo(tab)}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        backendConnected={backendConnected}
        aiStatus={aiStatus}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          activeTab={currentRoute}
          onOpenSidebar={() => setIsSidebarOpen(true)}
        />

        <main className="flex-1 overflow-y-auto">
          {renderDashboardByRole()}
        </main>
      </div>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
