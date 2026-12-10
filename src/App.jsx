import React from 'react';
import { MotionConfig } from 'framer-motion';
import { AppProvider, useApp } from './context/AppContext';
import { AuthPages } from './pages/AuthPages';
import { CustomerPortal } from './pages/CustomerPortal';
import { OrgAdminPortal } from './pages/OrgAdminPortal';
import { SuperAdminPortal } from './pages/SuperAdminPortal';

function AppRouter() {
  const { currentUser } = useApp();

  if (!currentUser) {
    return <AuthPages onLoginSuccess={() => {}} />;
  }

  if (currentUser.role === 'customer') {
    return <CustomerPortal />;
  }

  if (currentUser.role === 'org_admin') {
    return <OrgAdminPortal organizationId={currentUser.organizationId} />;
  }

  if (currentUser.role === 'super_admin') {
    return <SuperAdminPortal />;
  }

  return <AuthPages onLoginSuccess={() => {}} />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <AppRouter />
      </AppProvider>
    </MotionConfig>
  );
}
