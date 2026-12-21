import React, { useState } from 'react';
import { ArrowRight, CalendarCheck2, FileUp, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../api';
import type { WorkspaceData } from '../types';

interface AuthViewProps {
  onAuthenticated: (token: string, workspace: WorkspaceData) => void;
}

export default function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [semesterLabel, setSemesterLabel] = useState('2026-27 Odd Semester');
  const [sectionLabel, setSectionLabel] = useState('II B.Tech I Semester (Section-1)');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'signup') {
        const res = await api.signup({
          full_name: fullName,
          email,
          password,
          semester_label: semesterLabel,
          section_label: sectionLabel,
        });
        onAuthenticated(res.token, {
          user: res.user,
          courses: res.courses,
          slots: res.slots,
          records: res.records,
        });
      } else {
        const res = await api.login({ email, password });
        onAuthenticated(res.token, {
          user: res.user,
          courses: res.courses,
          slots: res.slots,
          records: res.records,
        });
      }
    } catch (err) {
      if (err instanceof ApiError) {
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
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`flex-1 py-2 px-4 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 px-4 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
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
              className="mt-5 px-3.5 py-2.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Jaya Krishna"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                />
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
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@college.edu"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
              />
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
        </div>
      </main>
    </div>
  );
}
