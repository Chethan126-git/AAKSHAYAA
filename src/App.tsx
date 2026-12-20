import React, { useCallback, useEffect, useState } from 'react';
import { api, setAuthToken } from './services/api';
import type { ImpactStats, UserProfile, UserRole } from './types';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthView } from './components/AuthView';
import { AwsArchitectureView } from './components/AwsArchitectureView';
import { DonorDashboard } from './components/DonorDashboard';
import { ImpactDashboard } from './components/ImpactDashboard';
import { LandingPage } from './components/LandingPage';
import { RecipientDashboard } from './components/RecipientDashboard';
import { VolunteerPortal } from './components/VolunteerPortal';
import { ToastContainer, type ToastItem } from './components/ui/Primitives';

type ViewState = 'landing' | 'auth' | 'impact' | 'aws' | 'dashboard';

export default function App() {
  const [view, setView] = useState<ViewState>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authRole, setAuthRole] = useState<Exclude<UserRole, 'ADMIN'>>('DONOR');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [impact, setImpact] = useState<ImpactStats | null>(null);
  const [loadingImpact, setLoadingImpact] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshImpact = useCallback(async () => {
    setLoadingImpact(true);
    try {
      const data = await api.getImpact();
      setImpact(data);
    } catch {
      // Keep UI functional even if initial request retries
    } finally {
      setLoadingImpact(false);
    }
  }, []);

  useEffect(() => {
    refreshImpact();
  }, [refreshImpact]);

  const handleNavigateAuth = (mode: 'login' | 'register', role: Exclude<UserRole, 'ADMIN'> = 'DONOR') => {
    setAuthMode(mode);
    setAuthRole(role);
    setView('auth');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleAuthSuccess = (authenticatedUser: UserProfile) => {
    setUser(authenticatedUser);
    setView('dashboard');
    notify('success', `Welcome, ${authenticatedUser.organizationName || authenticatedUser.fullName}.`);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setView('landing');
    refreshImpact();
    notify('info', 'You have been signed out.');
  };

  let screen: React.ReactNode;

  if (view === 'auth') {
    screen = (
      <AuthView
        initialMode={authMode}
        initialRole={authRole}
        onSuccess={handleAuthSuccess}
        onBack={() => {
          setView('landing');
          refreshImpact();
        }}
      />
    );
  } else if (view === 'impact') {
    screen = (
      <ImpactDashboard
        impact={impact}
        loading={loadingImpact}
        onRefresh={refreshImpact}
        standalone
        onBack={() => setView('landing')}
      />
    );
  } else if (view === 'aws') {
    screen = <AwsArchitectureView standalone onBack={() => setView('landing')} />;
  } else if (view === 'dashboard' && user) {
    if (user.role === 'DONOR') {
      screen = <DonorDashboard user={user} onLogout={handleLogout} onNotify={notify} />;
    } else if (user.role === 'RECIPIENT') {
      screen = <RecipientDashboard user={user} onLogout={handleLogout} onNotify={notify} />;
    } else if (user.role === 'VOLUNTEER') {
      screen = (
        <VolunteerPortal
          user={user}
          onUserUpdate={setUser}
          onLogout={handleLogout}
          onNotify={notify}
        />
      );
    } else {
      screen = <AdminDashboard user={user} onLogout={handleLogout} onNotify={notify} />;
    }
  } else {
    screen = (
      <LandingPage
        impact={impact}
        onNavigateAuth={handleNavigateAuth}
        onOpenImpact={() => {
          refreshImpact();
          setView('impact');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onOpenAws={() => {
          setView('aws');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
      />
    );
  }

  return (
    <>
      {screen}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
