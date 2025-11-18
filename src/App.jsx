// src/App.jsx
import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext.jsx';

import AppHeader from './components/AppHeader.jsx';

import SignInPage from './pages/SignInPage.jsx';
import SignUpPage from './pages/SignUpPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import CompanyPage from './pages/CompanyPage.jsx';
import NewDocumentPage from './pages/NewDocumentPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import NotFound from './pages/NotFound.jsx';
import PlansPage from './pages/PlansPage.jsx'; // ⬅️ NEW

/* ---------------- Small loading UI ---------------- */
function LoadingScreen() {
  return (
    <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', fontFamily: 'Inter,system-ui' }}>
      <div style={{
        padding: '14px 18px', borderRadius: 12, border: '1px solid #e5e7eb',
        background: '#fff', boxShadow: '0 10px 24px rgba(0,0,0,.06)', fontWeight: 700, color: '#111827'
      }}>
        <span style={{
          display: 'inline-block', width: 12, height: 12, marginRight: 10, borderRadius: '50%',
          border: '2px solid #16a34a', borderTopColor: 'transparent', animation: 'spin .8s linear infinite',
          verticalAlign: '-2px'
        }} />
        Loading…
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

/* ---------------- Route Guards (use AuthContext profile) ---------------- */
function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/signin" replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

/** Block users whose account status is 'deactivated' */
function RequireActive({ children }) {
  const { user, loading, profile, profileLoading } = useAuth();
  if (loading || (user && profileLoading)) return <LoadingScreen />;
  if (!user) return <Navigate to="/signin" replace />;
  if ((profile?.status || 'active') !== 'active') return <Navigate to="/signin" replace />;
  return children;
}

/** Allow only users with a specific role (e.g. admin) */
function RequireRole({ role, children }) {
  const { user, loading, profile, profileLoading } = useAuth();
  if (loading || (user && profileLoading)) return <LoadingScreen />;
  if (!user) return <Navigate to="/signin" replace />;
  if ((profile?.role || 'user') !== role) return <Navigate to="/dashboard" replace />;
  return children;
}

/* ---------------- Layouts ---------------- */
function PrivateLayout({ children }) {
  return (
    <>
      <AppHeader />
      <main className="app-main" style={{ padding: '20px' }}>
        {children}
      </main>
    </>
  );
}

/** Public pages that should still show the header (e.g., /plans) */
function PublicLayout({ children }) {
  return (
    <>
      <AppHeader />
      <main className="app-main" style={{ padding: '20px' }}>
        {children}
      </main>
    </>
  );
}

/* ---------------- Routes ---------------- */
export default function App() {
  return (
    <Routes>
      {/* Home → Dashboard */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* Public (hidden once signed in) */}
      <Route path="/signin" element={<PublicOnly><SignInPage /></PublicOnly>} />
      <Route path="/signup" element={<PublicOnly><SignUpPage /></PublicOnly>} />

      {/* Public marketing/info */}
      <Route
        path="/plans"
        element={
          <PublicLayout>
            <PlansPage />
          </PublicLayout>
        }
      />

      {/* Private app */}
      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <RequireActive>
              <PrivateLayout>
                <DashboardPage />
              </PrivateLayout>
            </RequireActive>
          </RequireAuth>
        }
      />

      <Route
        path="/company/:id"
        element={
          <RequireAuth>
            <RequireActive>
              <PrivateLayout>
                <CompanyPage />
              </PrivateLayout>
            </RequireActive>
          </RequireAuth>
        }
      />

      <Route
        path="/company/:id/new-document"
        element={
          <RequireAuth>
            <RequireActive>
              <PrivateLayout>
                <NewDocumentPage />
              </PrivateLayout>
            </RequireActive>
          </RequireAuth>
        }
      />

      {/* Admin area */}
      <Route
        path="/admin"
        element={
          <RequireAuth>
            <RequireRole role="admin">
              <PrivateLayout>
                <AdminDashboardPage />
              </PrivateLayout>
            </RequireRole>
          </RequireAuth>
        }
      />

      {/* 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
