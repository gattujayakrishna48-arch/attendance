import React, { useState } from 'react';
import { ArrowRight, CalendarCheck2, Eye, EyeOff, FileUp, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../api';
import type { WorkspaceData } from '../types';

interface AuthViewProps {
  onAuthenticated: (token: string, workspace: WorkspaceData) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  full_name?: string;
  email?: string;
  password?: string;
}

export default function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [semesterLabel, setSemesterLabel] = useState('2026-27 Odd Semester');
  const [sectionLabel, setSectionLabel] = useState('II B.Tech I Semester (Section-1)');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function switchMode(nextMode: 'login' | 'signup') {
    setMode(nextMode);
    setError(null);
    setErrorCode(null);
    setFieldErrors({});
  }

  function validate(): boolean {
    const next: FieldErrors = {};
    const trimmedName = fullName.trim().replace(/\s+/g, ' ');
    const trimmedEmail = email.trim().toLowerCase();

    if (mode === 'signup') {
      if (trimmedName.length < 2) {
        next.full_name = 'Enter your full name (at least 2 characters).';
      } else if (trimmedName.length > 100) {
        next.full_name = 'Full name must be 100 characters or fewer.';
      }
    }

    if (!EMAIL_RE.test(trimmedEmail)) {
      next.email = 'Enter a valid email address (for example, name@college.edu).';
    }

    if (mode === 'signup') {
      if (password.length < 6) {
        next.password = 'Password must be at least 6 characters long.';
      } else if (password.length > 128) {
        next.password = 'Password must be 128 characters or fewer.';
      }
    } else if (!password) {
      next.password = 'Enter your password to sign in.';
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setErrorCode(null);

    if (!validate()) {
      return;
    }

    const trimmedName = fullName.trim().replace(/\s+/g, ' ');
    const trimmedEmail = email.trim().toLowerCase();
    setSubmitting(true);

    try {
      if (mode === 'signup') {
        const res = await api.signup({
          full_name: trimmedName,
          email: trimmedEmail,
          password,
          semester_label: semesterLabel.trim(),
          section_label: sectionLabel.trim(),
        });
        onAuthenticated(res.token, {
          user: res.user,
          courses: res.courses,
          slots: res.slots,
          records: res.records,
        });
      } else {
        const res = await api.login({ email: trimmedEmail, password });
        onAuthenticated(res.token, {
          user: res.user,
          courses: res.courses,
          slots: res.slots,
          records: res.records,
        });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.field && (err.field === 'full_name' || err.field === 'email' || err.field === 'password')) {
          setFieldErrors({ [err.field]: err.message });
        }
        setErrorCode(err.code ?? null);
        setError(err.message);
      } else {
        setError('Unable to reach the server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Left Context Panel */}
      <aside className="lg:w-[46%] xl:w-[44%] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 px-8 py-10 lg:px-14 lg:py-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-semibold text-sm font-display">
              C
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap">
              Cadence
            </span>
          </div>

          <div className="mt-12 max-w-md">
            <p className="text-xs font-medium text-indigo-600 tracking-wide">
              Student Attendance &amp; Timetable Workspace
            </p>
            <h1 className="mt-3 text-3xl lg:text-[2.2rem] font-bold tracking-tight text-slate-900 leading-[1.15]">
              Every period tracked. Every 75% target within reach.
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-600">
              Built around real multi-period college timetables. Mark daily lectures and 3-hour labs in seconds, calculate safe absences accurately, and swap schedules anytime by uploading a new timetable photo or PDF.
            </p>
          </div>

          <div className="mt-10 space-y-6 max-w-md border-t border-slate-200 pt-8">
            <div className="flex items-start gap-3.5">
              <CalendarCheck2 className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Period-Accurate Daily Marking
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Automatically loads your scheduled lectures and weighted lab blocks each day with instant standing recalculation.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <FileUp className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Anytime Photo or PDF Timetable Import
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Upload any updated timetable image or PDF whenever your semester changes—past attendance records stay safely preserved.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <ShieldCheck className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Persistent SQLite Storage
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Backed by a relational SQL database with private per-student accounts, calendar heatmaps, and CSV or printable reports.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-10 text-xs text-slate-500">
          Your II B.Tech I Semester CSD timetable preset is ready inside after sign-in.
        </p>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex-1 flex items-center justify-center px-6 py-12 lg:px-14">
        <div className="w-full max-w-[430px] bg-white border border-slate-200 rounded-xl p-7 sm:p-8">
          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`flex-1 py-2 px-4 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`flex-1 py-2 px-4 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
          </div>

          <div className="mt-6">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              {mode === 'signup' ? 'Create your student account' : 'Welcome back'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {mode === 'signup'
                ? 'Set up your private attendance ledger in seconds.'
                : 'Sign in with your registered email and password.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 px-3.5 py-2.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg flex flex-col gap-2"
            >
              <span>{error}</span>
              {errorCode === 'EMAIL_EXISTS' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="self-start text-xs font-semibold text-indigo-700 hover:text-indigo-900 underline cursor-pointer"
                >
                  Sign in with this email instead
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  aria-invalid={Boolean(fieldErrors.full_name)}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (fieldErrors.full_name) {
                      setFieldErrors((prev) => ({ ...prev, full_name: undefined }));
                    }
                  }}
                  placeholder="e.g. Jaya Krishna"
                  className={`w-full h-10 px-3 text-sm bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                    fieldErrors.full_name
                      ? 'border-red-400 focus:ring-red-500/20 focus:border-red-500'
                      : 'border-slate-300 focus:ring-indigo-500/30 focus:border-indigo-600'
                  }`}
                />
                {fieldErrors.full_name && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.full_name}</p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={Boolean(fieldErrors.email)}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                  if (errorCode === 'EMAIL_EXISTS') {
                    setError(null);
                    setErrorCode(null);
                  }
                }}
                placeholder="student@college.edu"
                className={`w-full h-10 px-3 text-sm bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  fieldErrors.email
                    ? 'border-red-400 focus:ring-red-500/20 focus:border-red-500'
                    : 'border-slate-300 focus:ring-indigo-500/30 focus:border-indigo-600'
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  aria-invalid={Boolean(fieldErrors.password)}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  placeholder="Minimum 6 characters"
                  className={`w-full h-10 pl-3 pr-10 text-sm bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                    fieldErrors.password
                      ? 'border-red-400 focus:ring-red-500/20 focus:border-red-500'
                      : 'border-slate-300 focus:ring-indigo-500/30 focus:border-indigo-600'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
              )}
            </div>

            {mode === 'signup' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label
                    htmlFor="auth-semester"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Semester
                  </label>
                  <input
                    id="auth-semester"
                    type="text"
                    value={semesterLabel}
                    onChange={(e) => setSemesterLabel(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="auth-section"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Class / Section
                  </label>
                  <input
                    id="auth-section"
                    type="text"
                    value={sectionLabel}
                    onChange={(e) => setSectionLabel(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 mt-2 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>
                {submitting
                  ? mode === 'signup'
                    ? 'Creating account...'
                    : 'Signing in...'
                  : mode === 'signup'
                  ? 'Create Account & Continue'
                  : 'Sign In to Workspace'}
              </span>
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            {mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  Sign in
                </button>
              </>
            ) : (
              <>
                Need a new account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  Create one
                </button>
              </>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
