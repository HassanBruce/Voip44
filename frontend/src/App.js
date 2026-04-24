import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';

import LoginPage from './pages/LoginPage';
import SuperAdminLayout from './pages/admin/SuperAdminLayout';
import OrgLayout from './pages/org/OrgLayout';

import SuperDashboard from './pages/admin/SuperDashboard';
import OrganizationsPage from './pages/admin/OrganizationsPage';
import PlansPage from './pages/admin/PlansPage';
import AllUsersPage from './pages/admin/AllUsersPage';
import DIDsPage from './pages/admin/DIDsPage';
import AllCallLogsPage from './pages/admin/AllCallLogsPage';

import OrgDashboard from './pages/org/OrgDashboard';
import OrgUsersPage from './pages/org/OrgUsersPage';
import OrgExtensionsPage from './pages/org/OrgExtensionsPage';
import OrgCallLogsPage from './pages/org/OrgCallLogsPage';
import DialerPage from './pages/org/DialerPage';
import SettingsPage from './pages/org/SettingsPage';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'super_admin') return <Navigate to="/admin" replace />;
  return <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<RootRedirect />} />

          {/* Super Admin Routes */}
          <Route path="/admin" element={
            <ProtectedRoute roles={['super_admin']}>
              <SuperAdminLayout />
            </ProtectedRoute>
          }>
            <Route index element={<SuperDashboard />} />
            <Route path="organizations" element={<OrganizationsPage />} />
            <Route path="plans" element={<PlansPage />} />
            <Route path="users" element={<AllUsersPage />} />
            <Route path="dids" element={<DIDsPage />} />
            <Route path="call-logs" element={<AllCallLogsPage />} />
          </Route>

          {/* Org Routes */}
          <Route path="/dashboard" element={
            <ProtectedRoute roles={['org_admin', 'supervisor', 'agent']}>
              <OrgLayout />
            </ProtectedRoute>
          }>
            <Route index element={<OrgDashboard />} />
            <Route path="users" element={<OrgUsersPage />} />
            <Route path="extensions" element={<OrgExtensionsPage />} />
            <Route path="call-logs" element={<OrgCallLogsPage />} />
            <Route path="dialer" element={<DialerPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
