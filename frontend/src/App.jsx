import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import SimulatorPage from './pages/SimulatorPage';
import LossAuditPage from './pages/LossAuditPage';
import ForecastPage from './pages/ForecastPage';
import BenchmarksPage from './pages/BenchmarksPage';
import DocsPage from './pages/DocsPage';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthModal from './components/AuthModal';
import { checkHealth, setOnAuthRequired } from './services/solarApi';

function MainApp() {
  const [activeTab, setActiveTab] = useState('simulator');
  const [backendOnline, setBackendOnline] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const { colors } = useTheme();
  const { user, login, logout, loading } = useAuth();

  useEffect(() => {
    checkHealth()
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false));
  }, [activeTab]);

  // Route 401 / session-loss events to the login modal.
  useEffect(() => {
    setOnAuthRequired(() => {
      setAuthModalOpen(true);
    });
  }, []);

  const handleSignIn = (email, password) => {
    return login(email, password);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: colors.bgPage,
        color: colors.textPrimary,
        transition: 'background-color 0.2s ease, color 0.2s ease',
      }}
    >
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        backendOnline={backendOnline}
        user={user}
        onSignIn={() => setAuthModalOpen(true)}
        onSignOut={() => logout()}
        openAuthModal={() => setAuthModalOpen(true)}
      />

      <main
        style={{
          flex: 1,
          maxWidth: '1280px',
          width: '100%',
          margin: '0 auto',
          padding: '28px 24px 48px 24px',
        }}
      >
        {activeTab === 'simulator' && <SimulatorPage />}
        {activeTab === 'audit' && <LossAuditPage />}
        {activeTab === 'forecast' && <ForecastPage />}
        {activeTab === 'benchmarks' && <BenchmarksPage />}
        {activeTab === 'guide' && <DocsPage />}
      </main>

      {!loading && (
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onLogin={handleSignIn}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
