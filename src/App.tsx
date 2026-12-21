/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CalendarDays,
  CheckCircle2,
  FileSpreadsheet,
  FileUp,
  Grid3X3,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { api, ApiError } from './api';
import AuthView from './components/AuthView';
import CalculatorView from './components/CalculatorView';
import CalendarHistoryView from './components/CalendarHistoryView';
import CoursesView from './components/CoursesView';
import OverviewView from './components/OverviewView';
import ReportsView from './components/ReportsView';
import TimetableView from './components/TimetableView';
import type {
  AttendanceStatus,
  DayOfWeek,
  ParsedTimetable,
  ViewTab,
  WorkspaceData,
} from './types';
import { computeCourseStats, getTodayIso } from './utils/attendanceMath';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

const NAV_ITEMS: Array<{ id: ViewTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'timetable', label: 'Timetable', icon: Grid3X3 },
  { id: 'calendar', label: 'Calendar & History', icon: CalendarDays },
  { id: 'calculator', label: 'Target Calculator', icon: Calculator },
  { id: 'courses', label: 'Manage Courses', icon: BookOpen },
  { id: 'reports', label: 'Reports & Export', icon: FileSpreadsheet },
];

const TAB_LABELS: Record<ViewTab, string> = {
  overview: 'Overview',
  timetable: 'Weekly Timetable',
  calendar: 'Calendar & History',
  calculator: 'Target Calculator',
  courses: 'Manage Courses',
  reports: 'Reports & Export',
};

export default function App() {
  // Server-verified Bearer token kept strictly in React memory (never persisted to browser storage)
  const [token, setToken] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [activeTab, setActiveTab] = useState<ViewTab>('overview');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIso());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [uploaderModalOpen, setUploaderModalOpen] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setToken(null);
          setWorkspace(null);
          showToast('Session expired. Please sign in again.', 'error');
          return;
        }
        showToast(err.message, 'error');
      } else {
        showToast('An unexpected network error occurred.', 'error');
      }
    },
    [showToast]
  );

  const courseStats = useMemo(() => {
    if (!workspace) return [];
    return workspace.courses.map((course) => computeCourseStats(course, workspace.records));
  }, [workspace]);

  async function handleLogout() {
    if (token) {
      try {
        await api.logout(token);
      } catch {
        // Proceed with local logout regardless
      }
    }
    setToken(null);
    setWorkspace(null);
    setActiveTab('overview');
  }

  async function handleLoadPreset(includeSampleHistory: boolean) {
    if (!token) return;
    setBusyKey('preset');
    try {
      const res = await api.loadPresetTimetable(token, {
        includeSampleHistory,
        clearOldHistory: false,
      });
      setWorkspace({
        user: res.user,
        courses: res.courses,
        slots: res.slots,
        records: res.records,
      });
      showToast(
        includeSampleHistory
          ? `Loaded ${res.summary.courseCount} subjects, ${res.summary.slotCount} periods, and sample history.`
          : `Loaded II B.Tech CSD timetable (${res.summary.courseCount} subjects, ${res.summary.slotCount} periods).`
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleApplyParsedTimetable(payload: {
    termMetadata: ParsedTimetable['termMetadata'];
    courses: ParsedTimetable['courses'];
    slots: ParsedTimetable['slots'];
    clearOldHistory: boolean;
  }) {
    if (!token) return;
    try {
      const res = await api.applyParsedTimetable(token, payload);
      setWorkspace({
        user: res.user,
        courses: res.courses,
        slots: res.slots,
        records: res.records,
      });
      setActiveTab('timetable');
      showToast(
        `Applied updated timetable (${res.summary.courseCount} subjects, ${res.summary.slotCount} weekly periods).`
      );
    } catch (err) {
      handleApiError(err);
    }
  }

  async function handleMarkSlot(payload: {
    course_id: number;
    slot_id?: number | null;
    session_date: string;
    slot_key: string;
    slot_label: string;
    start_time: string;
    end_time: string;
    period_weight: number;
    status: AttendanceStatus;
    note?: string;
  }) {
    if (!token) return;
    setBusyKey(payload.slot_key);
    try {
      const res = await api.markAttendance(token, payload);
      setWorkspace(res);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleClearSlot(sessionDate: string, slotKey: string) {
    if (!token) return;
    setBusyKey(slotKey);
    try {
      const res = await api.clearSlotAttendance(token, sessionDate, slotKey);
      setWorkspace(res);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleMarkWholeDay(
    sessionDate: string,
    dayOfWeek: DayOfWeek,
    status: AttendanceStatus
  ) {
    if (!token) return;
    setBusyKey(`day_${sessionDate}`);
    try {
      const res = await api.markWholeDay(token, {
        session_date: sessionDate,
        day_of_week: dayOfWeek,
        status,
      });
      setWorkspace(res);
      showToast(`Marked all scheduled periods on ${sessionDate} as ${status}.`);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteRecord(recordId: number) {
    if (!token) return;
    try {
      const res = await api.deleteAttendanceRecord(token, recordId);
      setWorkspace(res);
      showToast('Attendance entry deleted.');
    } catch (err) {
      handleApiError(err);
    }
  }

  async function handleSaveSlot(
    slotId: number | null,
    body: {
      course_id: number;
      day_of_week: DayOfWeek;
      period_start: number;
      period_span: number;
      start_time: string;
      end_time: string;
      slot_label: string;
      room_label: string;
    }
  ) {
    if (!token) return;
    try {
      const res =
        slotId === null
          ? await api.createSlot(token, body)
          : await api.updateSlot(token, slotId, body);
      setWorkspace(res);
      showToast('Timetable slot updated.');
    } catch (err) {
      handleApiError(err);
    }
  }

  async function handleDeleteSlot(slotId: number) {
    if (!token) return;
    try {
      const res = await api.deleteSlot(token, slotId);
      setWorkspace(res);
      showToast('Timetable slot cleared.');
    } catch (err) {
      handleApiError(err);
    }
  }

  async function handleCreateCourse(body: {
    abbreviation: string;
    code: string;
    name: string;
    instructor: string;
    weekly_hours: number;
    target_percentage: number;
    late_weight: number;
  }) {
    if (!token) return;
    try {
      const res = await api.createCourse(token, body);
      setWorkspace(res);
      showToast(`Added subject ${body.abbreviation}.`);
    } catch (err) {
      handleApiError(err);
    }
  }

  async function handleUpdateCourse(
    courseId: number,
    body: {
      abbreviation: string;
      code: string;
      name: string;
      instructor: string;
      weekly_hours: number;
      target_percentage: number;
      late_weight: number;
      is_active: boolean;
    }
  ) {
    if (!token) return;
    try {
      const res = await api.updateCourse(token, courseId, body);
      setWorkspace(res);
      showToast(`Updated subject ${body.abbreviation}.`);
    } catch (err) {
      handleApiError(err);
    }
  }

  async function handleDeleteCourse(courseId: number) {
    if (!token) return;
    try {
      const res = await api.deleteCourse(token, courseId);
      setWorkspace(res);
      showToast('Subject deleted.');
    } catch (err) {
      handleApiError(err);
    }
  }

  async function handleUpdateProfile(body: {
    full_name: string;
    semester_label: string;
    section_label: string;
    department_label: string;
    room_label: string;
  }) {
    if (!token) return;
    try {
      const res = await api.updateProfile(token, body);
      setWorkspace(res);
      showToast('Academic term details updated.');
    } catch (err) {
      handleApiError(err);
    }
  }

  async function handleDownloadCsv(type: 'summary' | 'log') {
    if (!token) return;
    try {
      await api.downloadCsv(token, type);
      showToast(
        type === 'summary'
          ? 'Downloaded subject summary CSV.'
          : 'Downloaded full attendance log CSV.'
      );
    } catch (err) {
      handleApiError(err);
    }
  }

  function openUploaderFromAnywhere() {
    setActiveTab('timetable');
    setUploaderModalOpen(true);
  }

  if (!token || !workspace) {
    return (
      <AuthView
        onAuthenticated={(newToken, initialWorkspace) => {
          setToken(newToken);
          setWorkspace(initialWorkspace);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Persistent Sidebar (256px) */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs font-display">
              C
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900 font-display whitespace-nowrap">
              Cadence
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Student Account Footer */}
        <div className="p-4 border-t border-slate-200">
          <div className="px-2 py-1.5">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {workspace.user.full_name}
            </p>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {workspace.user.section_label || workspace.user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50/60 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold text-slate-900 font-display">Cadence</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="text-slate-500 hover:text-slate-900 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {workspace.user.full_name}
              </p>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 w-full flex items-center gap-2 px-2 py-2 text-xs font-medium text-slate-600 hover:text-red-700 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Single-Row Top Bar Contract (Breadcrumbs left + 1 Primary Action right) */}
        <header className="no-print h-14 sm:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 -ml-1 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">Workspace</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                {TAB_LABELS[activeTab]}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={openUploaderFromAnywhere}
            className="px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Upload Timetable</span>
          </button>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1260px] w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewView
              courses={workspace.courses}
              slots={workspace.slots}
              records={workspace.records}
              courseStats={courseStats}
              selectedDate={selectedDate}
              onChangeDate={setSelectedDate}
              onMarkSlot={handleMarkSlot}
              onClearSlot={handleClearSlot}
              onMarkWholeDay={handleMarkWholeDay}
              onLoadPreset={handleLoadPreset}
              onNavigate={setActiveTab}
              onOpenUploader={openUploaderFromAnywhere}
              busyKey={busyKey}
            />
          )}

          {activeTab === 'timetable' && (
            <TimetableView
              token={token}
              user={workspace.user}
              courses={workspace.courses}
              slots={workspace.slots}
              showUploaderModal={uploaderModalOpen}
              onCloseUploaderModal={() => setUploaderModalOpen(false)}
              onOpenUploaderModal={() => setUploaderModalOpen(true)}
              onApplyParsedTimetable={handleApplyParsedTimetable}
              onLoadPreset={handleLoadPreset}
              onSaveSlot={handleSaveSlot}
              onDeleteSlot={handleDeleteSlot}
              busyKey={busyKey}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarHistoryView
              courses={workspace.courses}
              slots={workspace.slots}
              records={workspace.records}
              onMarkSlot={handleMarkSlot}
              onClearSlot={handleClearSlot}
              onDeleteRecord={handleDeleteRecord}
              busyKey={busyKey}
            />
          )}

          {activeTab === 'calculator' && <CalculatorView courseStats={courseStats} />}

          {activeTab === 'courses' && (
            <CoursesView
              user={workspace.user}
              courses={workspace.courses}
              onCreateCourse={handleCreateCourse}
              onUpdateCourse={handleUpdateCourse}
              onDeleteCourse={handleDeleteCourse}
              onUpdateProfile={handleUpdateProfile}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              user={workspace.user}
              courseStats={courseStats}
              records={workspace.records}
              onDownloadCsv={handleDownloadCsv}
            />
          )}
        </main>
      </div>

      {/* Non-Intrusive Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border text-xs font-medium flex items-center gap-2.5 shadow-sm max-w-sm ${
            toast.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-slate-900 border-slate-800 text-white'
          }`}
        >
          {toast.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
