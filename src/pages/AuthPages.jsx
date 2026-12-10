import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sun,
  Moon,
  ArrowLeft,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ETechMartLogo, WaterfallBackground, RippleButton } from '../components/WaterfallUI';
import BlurText from '../components/BlurText';

export function AuthPages({ onLoginSuccess }) {
  const { login, registerCustomer, theme, toggleTheme, users } = useApp();
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [showDemos, setShowDemos] = useState(false);

  // Register fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const res = await login(email, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onLoginSuccess(res.user);
  };

  const handleQuickDemo = async (demoUser) => {
    setEmail(demoUser.email);
    setPassword(demoUser.password);
    const res = await login(demoUser.email, demoUser.password);
    if (res.ok) onLoginSuccess(res.user);
    else setError(res.error);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (!name || !email || !password) {
      setError('Please fill in all required fields.');
      return;
    }
    const res = await registerCustomer({ name, email, password, phone, address });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (res.needsEmailConfirmation) {
      setMode('login');
      setPassword('');
      setInfo('Your account has been created. Please check your email to confirm your account, then sign in.');
      return;
    }
    onLoginSuccess(res.user);
  };

  const handleForgot = (e) => {
    e.preventDefault();
    setInfo('Password reset link sent to ' + (email || 'your email') + ' (demo mode).');
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-6 md:p-12 overflow-hidden bg-[#0B1220] text-slate-100">
      {/* Sleek Cover Image with Reduced Opacity + Tech Waterfall Overlay */}
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-25"
        style={{ backgroundImage: "url('/login-cover.jpg')" }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0B1220]/90 via-[#0B1220]/70 to-[#0B1220]/95" />
      <WaterfallBackground />

      {/* Top Bar: Logo + Theme Toggle */}
      <div className="fixed top-5 left-6 right-6 z-30 flex items-center justify-between">
        <ETechMartLogo size="sm" animated />
        <button
          onClick={toggleTheme}
          className="p-2.5 rounded-xl glass-card hover:border-cyan-400/50 transition"
          title="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5 text-cyan-300" /> : <Moon className="w-5 h-5 text-slate-700" />}
        </button>
      </div>

      {/* Main Split Layout matching reference */}
      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-12 items-center mt-10">
        {/* Left: Welcome Back + Description + Org Icons + Demo Accounts */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="md:col-span-6 space-y-5"
        >
          <BlurText
            text="Welcome Back"
            effect="blur"
            animateBy="words"
            direction="top"
            trigger="load"
            delay={180}
            stepDuration={0.4}
            blur={10}
            distance={40}
            className="text-4xl md:text-6xl font-display font-extrabold tracking-tight leading-[1.05] text-white"
          />
          <p className="text-sm md:text-base text-slate-300 max-w-md leading-relaxed">
            Your centralized all-gadgets marketplace and business intelligence hub—connecting Smartphones, Laptops, Accessories, and Home Electronics in one live waterfall stream.
          </p>

          {/* Collapsible One-Click Demo Accounts */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setShowDemos((v) => !v)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-300 hover:text-cyan-200 transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {showDemos ? 'Hide Demo Accounts' : 'Quick Demo Accounts (Click to Sign In)'}
              {showDemos ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showDemos && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2"
              >
                {users.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleQuickDemo(u)}
                    className="text-left p-2.5 rounded-xl bg-slate-900/75 hover:bg-slate-800 border border-slate-700/70 hover:border-cyan-400/50 transition"
                  >
                    <div className="text-xs font-semibold text-white truncate">{u.name}</div>
                    <div className="text-[10px] text-cyan-300 capitalize">
                      {u.role === 'super_admin'
                        ? 'Super Admin (Owner)'
                        : u.role === 'org_admin'
                        ? u.organizationId.replace('-', ' ')
                        : 'Customer'}
                    </div>
                  </button>
                ))}
              </motion.div>
            )}
          </div>
        </motion.div>

        {/* Right: Clean Sign In Form */}
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="md:col-span-6 w-full max-w-md md:ml-auto"
        >
          <h2 className="text-2xl md:text-3xl font-display font-bold text-white mb-6">
            {mode === 'login' && 'Sign in'}
            {mode === 'register' && 'Create Account'}
            {mode === 'forgot' && 'Reset Password'}
          </h2>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-4 p-3 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 text-xs">
              {info}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@etechmart.ph"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded accent-cyan-400"
                />
                Remember Me
              </label>

              <div>
                <RippleButton
                  type="submit"
                  className="px-7 py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-sm font-semibold shadow-lg shadow-cyan-500/25"
                >
                  Sign in now
                </RippleButton>
              </div>

              <div className="pt-1 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(''); setInfo(''); }}
                  className="text-slate-300 hover:text-cyan-300 hover:underline"
                >
                  Lost your password?
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); setError(''); setInfo(''); }}
                  className="text-cyan-300 hover:underline font-medium"
                >
                  Register as Customer
                </button>
              </div>

              <p className="pt-3 text-[11px] text-slate-400">
                By clicking on &ldquo;Sign in now&rdquo; you agree to{' '}
                <span className="underline cursor-pointer text-slate-300">Terms of Service</span> |{' '}
                <span className="underline cursor-pointer text-slate-300">Privacy Policy</span>
              </p>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 text-sm outline-none"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 text-sm outline-none"
              />
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contact Number (+63 9XX...)"
                className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 text-sm outline-none"
              />
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Delivery Address"
                className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 text-sm outline-none"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create Password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 text-sm outline-none"
              />
              <RippleButton
                type="submit"
                className="w-full py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-sm font-semibold"
              >
                Create Account
              </RippleButton>
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setInfo(''); }}
                className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:underline pt-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign in
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 text-sm outline-none"
              />
              <RippleButton
                type="submit"
                className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-sm font-semibold"
              >
                Send Reset Link
              </RippleButton>
              <div>
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(''); setInfo(''); }}
                  className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign in
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  );
}
