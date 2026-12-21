import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileUp,
  MessageSquare,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Course,
  CourseStats,
  TimetableSlot,
  ViewTab,
} from '../types';
import {
  computeOverallSummary,
  DAY_FULL_LABELS,
  formatReadableDate,
  getTodayIso,
  getWeekdayFromIso,
  shiftIsoDate,
} from '../utils/attendanceMath';

interface OverviewViewProps {
  courses: Course[];
  slots: TimetableSlot[];
  records: AttendanceRecord[];
  courseStats: CourseStats[];
  selectedDate: string;
  onChangeDate: (iso: string) => void;
  onMarkSlot: (payload: {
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
  }) => Promise<void>;
  onClearSlot: (sessionDate: string, slotKey: string) => Promise<void>;
  onMarkWholeDay: (sessionDate: string, dayOfWeek: TimetableSlot['day_of_week'], status: AttendanceStatus) => Promise<void>;
  onLoadPreset: (includeSampleHistory: boolean) => Promise<void>;
  onNavigate: (tab: ViewTab) => void;
  onOpenUploader: () => void;
  busyKey: string | null;
}

export default function OverviewView({
  courses,
  slots,
  records,
  courseStats,
  selectedDate,
  onChangeDate,
  onMarkSlot,
  onClearSlot,
  onMarkWholeDay,
  onLoadPreset,
  onNavigate,
  onOpenUploader,
  busyKey,
}: OverviewViewProps) {
  const [includeSampleHistory, setIncludeSampleHistory] = useState(true);
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [showExtraModal, setShowExtraModal] = useState(false);

  // Extra class form state
  const activeCourses = useMemo(() => courses.filter((c) => c.is_active === 1), [courses]);
  const [extraCourseId, setExtraCourseId] = useState<number>(activeCourses[0]?.id ?? 0);
  const [extraStatus, setExtraStatus] = useState<AttendanceStatus>('present');
  const [extraWeight, setExtraWeight] = useState(1);
  const [extraNote, setExtraNote] = useState('');
  const [extraTime, setExtraTime] = useState('04:20 PM');

  const overall = useMemo(() => computeOverallSummary(courseStats), [courseStats]);
  const weekday = useMemo(() => getWeekdayFromIso(selectedDate), [selectedDate]);
  const todayIso = getTodayIso();

  const daySlots = useMemo(() => {
    return slots
      .filter((s) => s.day_of_week === weekday)
      .sort((a, b) => a.period_start - b.period_start);
  }, [slots, weekday]);

  const recordsForDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of records) {
      if (r.session_date === selectedDate) {
        map.set(r.slot_key, r);
      }
    }
    return map;
  }, [records, selectedDate]);

  const extraRecordsForDate = useMemo(() => {
    const slotKeys = new Set(daySlots.map((s) => `slot_${s.id}`));
    return records.filter((r) => r.session_date === selectedDate && !slotKeys.has(r.slot_key));
  }, [records, selectedDate, daySlots]);

  const sortedAlerts = useMemo(() => {
    return [...courseStats]
      .filter((s) => s.course.is_active === 1)
      .sort((a, b) => {
        if (a.standing === 'at_risk' && b.standing !== 'at_risk') return -1;
        if (b.standing === 'at_risk' && a.standing !== 'at_risk') return 1;
        return a.percentage - b.percentage;
      });
  }, [courseStats]);

  async function handleSaveExtra(e: React.FormEvent) {
    e.preventDefault();
    const targetCourseId = extraCourseId || activeCourses[0]?.id;
    const course = activeCourses.find((c) => c.id === targetCourseId);
    if (!course) return;

    await onMarkSlot({
      course_id: course.id,
      slot_id: null,
      session_date: selectedDate,
      slot_key: `extra_${Date.now()}`,
      slot_label: `${course.abbreviation} (Extra)`,
      start_time: extraTime,
      end_time: '',
      period_weight: extraWeight,
      status: extraStatus,
      note: extraNote.trim(),
    });
    setShowExtraModal(false);
    setExtraNote('');
    setExtraWeight(1);
  }

  // Empty Onboarding State when user has no courses yet
  if (courses.length === 0) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 lg:p-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-indigo-600">Quick Setup</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Load your weekly timetable to begin marking attendance
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Import your pre-configured <strong className="font-semibold text-slate-900">II B.Tech I Semester (Section-1, Dept. of CSD)</strong> timetable right now, or upload a photo/PDF of any other timetable to extract periods automatically.
            </p>

            <label className="mt-5 inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeSampleHistory}
                onChange={(e) => setIncludeSampleHistory(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Include 2 weeks of realistic sample attendance history to preview alerts &amp; heatmap</span>
            </label>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busyKey === 'preset'}
                onClick={() => onLoadPreset(includeSampleHistory)}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {busyKey === 'preset'
                    ? 'Loading timetable...'
                    : 'Load My II B.Tech CSD Timetable'}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenUploader}
                className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <FileUp className="w-4 h-4 text-slate-600" />
                <span>Upload Timetable Photo / PDF</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('courses')}
                className="px-4 py-2.5 text-slate-600 hover:text-slate-900 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                Add Courses Manually
              </button>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-slate-600">
            <div>
              <p className="font-semibold text-slate-900">10 Enrolled Subjects</p>
              <p className="mt-1">DMGT, UHV, IDS, ADSA, JAVA, DS LAB, OOP LAB, PP(SC), EVS &amp; COUNS</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Mon–Sat · 7 Periods</p>
              <p className="mt-1">09:30 AM to 04:20 PM with 3-hour merged lab blocks weighted accurately</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Change Anytime</p>
              <p className="mt-1">Upload a new photo or PDF whenever your department updates the schedule</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-Column Flat KPI Strip */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Semester overview metrics">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Overall Attendance</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${
                overall.totalHeld === 0
                  ? 'text-slate-400'
                  : overall.overallPct >= overall.avgTarget
                  ? 'text-emerald-700'
                  : 'text-red-600'
              }`}
            >
              {overall.totalHeld > 0 ? `${overall.overallPct.toFixed(1)}%` : '—'}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              target {overall.avgTarget.toFixed(0)}%
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {overall.totalHeld === 0
              ? 'Mark your first period below'
              : overall.overallPct >= overall.avgTarget
              ? `Safe to miss up to ${overall.overallSafeMisses} period${overall.overallSafeMisses === 1 ? '' : 's'} overall`
              : `Attend next ${overall.overallRecovery} period${overall.overallRecovery === 1 ? '' : 's'} to recover`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Periods Attended / Held</p>
          <div className="mt-2 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {Number.isInteger(overall.weightedAttended)
                ? overall.weightedAttended
                : overall.weightedAttended.toFixed(1)}
            </span>
            <span className="text-lg text-slate-400">/ {overall.totalHeld}</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Weighted by lab &amp; lecture hours
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Subjects On Track</p>
          <div className="mt-2 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-700 tracking-tight">
              {overall.onTrackCount}
            </span>
            <span className="text-sm text-slate-400">of {overall.activeCourseCount}</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">Meeting or above target threshold</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Subjects Below Target</p>
          <div className="mt-2 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span
              className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                overall.atRiskCount > 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {overall.atRiskCount}
            </span>
            <span className="text-xs text-slate-500">
              {overall.atRiskCount > 0 ? 'need attention' : 'all clear'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {overall.atRiskCount > 0
              ? 'Check recovery counts on right'
              : 'Zero attendance warnings'}
          </p>
        </div>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Daily Schedule & Quick Mark (7 cols) */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Daily Schedule &amp; Quick Mark
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {formatReadableDate(selectedDate)} · {DAY_FULL_LABELS[weekday]} · {daySlots.length} scheduled block{daySlots.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous day"
                onClick={() => onChangeDate(shiftIsoDate(selectedDate, -1))}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                aria-label="Select attendance date"
                value={selectedDate}
                onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                className="h-8 px-2.5 text-xs font-mono tabular-nums border border-slate-200 rounded-lg text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <button
                type="button"
                aria-label="Next day"
                onClick={() => onChangeDate(shiftIsoDate(selectedDate, 1))}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {selectedDate !== todayIso && (
                <button
                  type="button"
                  onClick={() => onChangeDate(todayIso)}
                  className="h-8 px-2.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          {/* Quick Day Toolbar */}
          <div className="px-5 py-2.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Click a status to save immediately to SQLite.
            </span>
            <div className="flex items-center gap-2">
              {daySlots.length > 0 && (
                <button
                  type="button"
                  disabled={busyKey === `day_${selectedDate}`}
                  onClick={() => onMarkWholeDay(selectedDate, weekday, 'present')}
                  className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 border border-emerald-200 bg-white rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Mark All Present</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setExtraCourseId(activeCourses[0]?.id ?? 0);
                  setShowExtraModal(true);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 bg-white rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Extra Class</span>
              </button>
            </div>
          </div>

          {/* Scheduled Period Rows */}
          {daySlots.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="mt-3 text-sm font-medium text-slate-900">
                No regular periods scheduled for {DAY_FULL_LABELS[weekday]}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Use the arrows above to pick a weekday, or log an extra/makeup session.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {daySlots.map((slot) => {
                const slotKey = `slot_${slot.id}`;
                const existing = recordsForDate.get(slotKey);
                const isBusy = busyKey === slotKey;
                const isEditingNote = editingNoteKey === slotKey;
                const periodLabel =
                  slot.period_span > 1
                    ? `P${slot.period_start}–P${slot.period_start + slot.period_span - 1}`
                    : `P${slot.period_start}`;

                return (
                  <div
                    key={slot.id}
                    className="px-5 py-3.5 hover:bg-slate-50/50 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                          <span className="font-semibold text-indigo-700">{periodLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {slot.start_time} – {slot.end_time}
                          </span>
                          {slot.period_span > 1 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-700 font-medium">
                                {slot.period_span} hrs
                              </span>
                            </>
                          )}
                          {slot.room_label && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Room {slot.room_label}</span>
                            </>
                          )}
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                          {slot.slot_label}{' '}
                          <span className="font-normal text-slate-500">
                            — {slot.course_name}
                          </span>
                        </p>
                        {existing?.note && !isEditingNote && (
                          <p className="mt-1 text-xs text-slate-500">
                            Note: {existing.note}
                          </p>
                        )}
                      </div>

                      {/* Segmented Status Controls */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200/80">
                          {(['present', 'late', 'absent'] as AttendanceStatus[]).map((st) => {
                            const active = existing?.status === st;
                            const label =
                              st === 'present' ? 'Present' : st === 'late' ? 'Late' : 'Absent';
                            const activeStyle =
                              st === 'present'
                                ? 'bg-emerald-600 text-white'
                                : st === 'late'
                                ? 'bg-amber-600 text-white'
                                : 'bg-red-600 text-white';

                            return (
                              <button
                                key={st}
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  onMarkSlot({
                                    course_id: slot.course_id,
                                    slot_id: slot.id,
                                    session_date: selectedDate,
                                    slot_key: slotKey,
                                    slot_label: slot.slot_label,
                                    start_time: slot.start_time,
                                    end_time: slot.end_time,
                                    period_weight: slot.period_span,
                                    status: st,
                                    note: existing?.note ?? '',
                                  })
                                }
                                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                                  active
                                    ? activeStyle
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>

                        {existing && (
                          <>
                            <button
                              type="button"
                              title="Add or edit note"
                              onClick={() => {
                                setEditingNoteKey(isEditingNote ? null : slotKey);
                                setNoteDraft(existing.note || '');
                              }}
                              className={`w-8 h-8 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                                existing.note
                                  ? 'border-indigo-200 text-indigo-600 bg-indigo-50/60'
                                  : 'border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                              }`}
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Clear mark"
                              disabled={isBusy}
                              onClick={() => onClearSlot(selectedDate, slotKey)}
                              className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50/40 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {isEditingNote && existing && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await onMarkSlot({
                            course_id: slot.course_id,
                            slot_id: slot.id,
                            session_date: selectedDate,
                            slot_key: slotKey,
                            slot_label: slot.slot_label,
                            start_time: slot.start_time,
                            end_time: slot.end_time,
                            period_weight: slot.period_span,
                            status: existing.status,
                            note: noteDraft.trim(),
                          });
                          setEditingNoteKey(null);
                        }}
                        className="mt-3 flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Optional note (e.g. medical leave, lab viva, quiz)"
                          className="flex-1 h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                        />
                        <button
                          type="submit"
                          className="h-8 px-3 text-xs font-medium bg-indigo-600 text-white rounded-md hover:bg-indigo-700 whitespace-nowrap cursor-pointer"
                        >
                          Save Note
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingNoteKey(null)}
                          className="h-8 px-2.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Extra Classes logged on this date */}
          {extraRecordsForDate.length > 0 && (
            <div className="border-t border-slate-200 bg-slate-50/60 px-5 py-3.5">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Extra / Makeup Sessions Logged
              </p>
              <div className="space-y-2">
                {extraRecordsForDate.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-3 text-xs bg-white border border-slate-200 rounded-lg px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900">{rec.slot_label}</span>
                      <span className="text-slate-500 font-mono tabular-nums">
                        {' '}
                        · {rec.period_weight} hr · {rec.status.toUpperCase()}
                      </span>
                      {rec.note && <span className="text-slate-500"> · {rec.note}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => onClearSlot(selectedDate, rec.slot_key)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Delete extra session"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right: Standing & Target Alerts (5 cols) */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Subject Standing &amp; Alerts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sorted by lowest attendance percentage first
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calculator')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap cursor-pointer"
            >
              Open Calculator
            </button>
          </div>

          <div className="divide-y divide-slate-200 max-h-[640px] overflow-y-auto">
            {sortedAlerts.map((stat) => {
              const barPct = Math.min(100, Math.max(0, stat.totalHeld > 0 ? stat.percentage : 0));
              const isRisk = stat.standing === 'at_risk';
              const isBorderline = stat.standing === 'borderline';

              return (
                <div key={stat.course.id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {stat.course.abbreviation}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          {stat.course.code || '—'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 truncate mt-0.5">
                        {stat.course.name}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-bold font-mono tabular-nums ${
                          stat.standing === 'empty'
                            ? 'text-slate-400'
                            : isRisk
                            ? 'text-red-600'
                            : isBorderline
                            ? 'text-amber-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {stat.totalHeld > 0 ? `${stat.percentage.toFixed(1)}%` : '—'}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {Number.isInteger(stat.weightedAttended)
                          ? stat.weightedAttended
                          : stat.weightedAttended.toFixed(1)}
                        /{stat.totalHeld} hrs
                      </p>
                    </div>
                  </div>

                  {/* Progress Track with Target Marker */}
                  <div className="mt-2.5 relative h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        stat.standing === 'empty'
                          ? 'bg-slate-200'
                          : isRisk
                          ? 'bg-red-500'
                          : isBorderline
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs">
                    {stat.standing === 'empty' ? (
                      <span className="text-slate-500">No periods logged yet</span>
                    ) : isRisk ? (
                      <span className="inline-flex items-center gap-1 font-medium text-red-600">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Attend next {stat.recoveryNeeded} period
                          {stat.recoveryNeeded === 1 ? '' : 's'} for {stat.target}%
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {stat.safeMisses > 0
                            ? `Safe to miss ${stat.safeMisses} period${stat.safeMisses === 1 ? '' : 's'}`
                            : 'Right on target — do not miss next'}
                        </span>
                      </span>
                    )}
                    <span className="text-slate-400 font-mono tabular-nums">
                      Target {stat.target}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Extra Class Modal */}
      {showExtraModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Log extra class session"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Log Extra / Makeup Class
              </h3>
              <button
                type="button"
                onClick={() => setShowExtraModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Date: {formatReadableDate(selectedDate)}
            </p>

            <form onSubmit={handleSaveExtra} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Subject
                </label>
                <select
                  value={extraCourseId}
                  onChange={(e) => setExtraCourseId(Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  {activeCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.abbreviation} — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={extraStatus}
                    onChange={(e) => setExtraStatus(e.target.value as AttendanceStatus)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    <option value="present">Present</option>
                    <option value="late">Late</option>
                    <option value="absent">Absent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Period Hours
                  </label>
                  <select
                    value={extraWeight}
                    onChange={(e) => setExtraWeight(Number(e.target.value))}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
                  >
                    <option value={1}>1 period</option>
                    <option value={2}>2 periods</option>
                    <option value={3}>3 periods (Lab)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Time Label
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={extraTime}
                    onChange={(e) => setExtraTime(e.target.value)}
                    placeholder="e.g. 04:20 PM"
                    className="w-full h-10 pl-9 pr-3 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={extraNote}
                  onChange={(e) => setExtraNote(e.target.value)}
                  placeholder="e.g. Remedial class or lab makeup"
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowExtraModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg cursor-pointer"
                >
                  Save Extra Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
