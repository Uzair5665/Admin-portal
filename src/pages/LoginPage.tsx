import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { OFFICIAL_SCHOOL_NAME } from '../utils/exportPrint';
import { SchoolLogo } from '../components/ui/CommonUI';

type LoginViewMode = 'login' | 'forgot-email' | 'forgot-reset';

export const LoginPage: React.FC = () => {
  const { login, verifyAdminRecoveryEmail, resetAdminPasswordByEmail } = useSchool();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<LoginViewMode>('login');

  // Login State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Forgot Password State
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  const openForgotPassword = () => {
    setError('');
    setNotice('');
    setRecoveryEmail(email.trim());
    setNewPassword('');
    setConfirmNewPassword('');
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
    setViewMode('forgot-email');
  };

  const backToLogin = () => {
    setError('');
    setViewMode('login');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email format.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    const res = await login(email, password);
    setSubmitting(false);
    if (res.ok) {
      showToast('success', 'Welcome Back', res.message);
      navigate('/dashboard', { replace: true });
    } else {
      setError(res.message);
      showToast('error', 'Authentication Failed', res.message);
    }
  };

  const handleVerifyEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const res = verifyAdminRecoveryEmail(recoveryEmail);
    if (!res.ok) {
      setError(res.message);
      showToast('error', 'Verification Failed', res.message);
      return;
    }

    setNewPassword('');
    setConfirmNewPassword('');
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
    setViewMode('forgot-reset');
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!newPassword || newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    const res = await resetAdminPasswordByEmail(recoveryEmail, newPassword, confirmNewPassword);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.message);
      showToast('error', 'Reset Failed', res.message);
      return;
    }

    showToast('success', 'Password Updated', res.message);
    setEmail(recoveryEmail.trim().toLowerCase());
    setPassword('');
    setNotice(res.message);
    setViewMode('login');
  };

  return (
    <main className="flex min-h-dvh w-full items-center justify-center overflow-x-hidden bg-[#f6f7f9] px-4 py-8 sm:px-6 dark:bg-slate-950">
      <div className="w-full max-w-[420px] rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-9 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-7 flex flex-col items-center text-center">
          <SchoolLogo imgClassName="h-20 w-auto object-contain" />
          <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            {OFFICIAL_SCHOOL_NAME}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {viewMode === 'login' ? 'Admin Portal' : 'Admin Password Recovery'}
          </p>
        </div>

        {notice && viewMode === 'login' && (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {viewMode === 'login' && (
          <>
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@test.com"
                    autoComplete="email"
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={openForgotPassword}
                    className="text-xs font-semibold text-blue-900 hover:underline dark:text-blue-400"
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-950 disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting ? 'Signing in...' : 'Login'}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <div className="min-w-0 truncate">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Demo:</span>{' '}
                <span className="font-mono tabular-nums">admin@test.com</span> /{' '}
                <span className="font-mono tabular-nums">123456</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@test.com');
                  setPassword('123456');
                  setError('');
                  setNotice('');
                }}
                className="shrink-0 font-semibold text-blue-900 hover:underline dark:text-blue-400"
              >
                Fill
              </button>
            </div>
          </>
        )}

        {viewMode === 'forgot-email' && (
          <form onSubmit={handleVerifyEmail} className="space-y-4" noValidate>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Enter your registered administrator email address to verify your account and set a new password.
            </p>

            <div>
              <label htmlFor="recovery-email" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Registered Admin Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="recovery-email"
                  type="email"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="admin@test.com"
                  autoComplete="email"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-950"
            >
              Continue
            </button>

            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={backToLogin}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-900 dark:text-slate-400 dark:hover:text-blue-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Login
              </button>
            </div>
          </form>
        )}

        {viewMode === 'forgot-reset' && (
          <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              Resetting password for{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {recoveryEmail.trim().toLowerCase()}
              </strong>
            </div>

            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete="new-password"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirm-new-password" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="confirm-new-password"
                  type={showConfirmNewPassword ? 'text' : 'password'}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label={showConfirmNewPassword ? 'Hide confirm new password' : 'Show confirm new password'}
                >
                  {showConfirmNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-950 disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Updating...' : 'Reset Password'}
            </button>

            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={backToLogin}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-900 dark:text-slate-400 dark:hover:text-blue-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Login
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
};
