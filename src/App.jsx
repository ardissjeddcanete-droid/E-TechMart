import {readOnlyPreview} from './lib/supabase';
import React from 'react';
import { MotionConfig } from 'framer-motion';
import { AppProvider, useApp } from './context/AppContext';
import { AuthPages } from './pages/AuthPages';
import { CustomerPortal } from './pages/CustomerPortal';
import { OrgAdminPortal } from './pages/OrgAdminPortal';
import { AdminPortal } from './pages/AdminPortal';

class CustomerErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Unknown rendering error' };
  }
  componentDidCatch(error, info) {
    console.error('Customer module render failed:', error, info?.componentStack);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B1220] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full glass-card rounded-2xl p-7 text-center space-y-3">
            <h1 className="text-xl font-bold">Customer Store Temporarily Unavailable</h1>
            <p className="text-sm text-slate-400">The store encountered a display error. Your account and orders have not been deleted.</p>
            <p className="text-xs text-rose-300 break-words" role="alert">{this.state.errorMessage}</p>
            <button onClick={() => window.location.reload()} className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm">Refresh Store</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppRouter() {
  const { currentUser, authReady, dbStatus, refreshStore, logout } = useApp();

  if (!authReady) {
    return <div className="min-h-screen flex items-center justify-center bg-[#0B1220] text-slate-300 text-sm">Restoring your secure session...</div>;
  }

  if (!currentUser) {
    return <AuthPages onLoginSuccess={() => {}} />;
  }

  if(dbStatus==='connecting')return <div role="status" className="p-8">Loading your store…</div>
  if(dbStatus==='error')return <div role="alert" className="p-8 space-y-4"><p>Unable to load the complete store. No sample records were substituted.</p><button className="admin-primary-button p-3" onClick={refreshStore}>Retry</button> <button onClick={logout}>Sign out</button></div>
  const role = String(currentUser.role || '').trim().toLowerCase();

  if (role === 'customer') {
    return <CustomerErrorBoundary><CustomerPortal /></CustomerErrorBoundary>;
  }

  if (role === 'org_admin') {
    return <OrgAdminPortal organizationId={currentUser.organizationId} />;
  }

  if (role === 'admin' || role === 'super_admin') {
    return <AdminPortal />;
  }

  return <AuthPages onLoginSuccess={() => {}} />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        {readOnlyPreview && <div className="bg-amber-100 text-amber-950 text-center text-xs p-2">Read-only verification preview · Store changes are disabled</div>}
        <AppRouter />
      </AppProvider>
    </MotionConfig>
  );
}
