import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileUp,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api';
import type {
  Course,
  DayOfWeek,
  ParsedCourseDraft,
  ParsedSlotDraft,
  ParsedTimetable,
  TimetableSlot,
  UserProfile,
} from '../types';
import { DAYS_MON_SAT, STANDARD_PERIOD_TIMES } from '../utils/attendanceMath';

interface TimetableViewProps {
  token: string;
  user: UserProfile;
  courses: Course[];
  slots: TimetableSlot[];
  showUploaderModal: boolean;
  onCloseUploaderModal: () => void;
  onOpenUploaderModal: () => void;
  onApplyParsedTimetable: (payload: {
    termMetadata: ParsedTimetable['termMetadata'];
    courses: ParsedCourseDraft[];
    slots: ParsedSlotDraft[];
    clearOldHistory: boolean;
  }) => Promise<void>;
  onLoadPreset: (includeSampleHistory: boolean) => Promise<void>;
  onSaveSlot: (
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
  ) => Promise<void>;
  onDeleteSlot: (slotId: number) => Promise<void>;
  busyKey: string | null;
}

const PERIOD_NUMBERS = [1, 2, 3, 4, 5, 6, 7];

export default function TimetableView({
  token,
  user,
  courses,
  slots,
  showUploaderModal,
  onCloseUploaderModal,
  onOpenUploaderModal,
  onApplyParsedTimetable,
  onLoadPreset,
  onSaveSlot,
  onDeleteSlot,
  busyKey,
}: TimetableViewProps) {
  const activeCourses = useMemo(() => courses.filter((c) => c.is_active === 1), [courses]);

  // View original reference PDF modal
  const [showOriginalPdf, setShowOriginalPdf] = useState(false);

  // Manual cell edit modal state
  const [editingCell, setEditingCell] = useState<{
    day: DayOfWeek;
    period: number;
    existing?: TimetableSlot;
  } | null>(null);
  const [cellCourseId, setCellCourseId] = useState<number>(0);
  const [cellSpan, setCellSpan] = useState<number>(1);
  const [cellStartTime, setCellStartTime] = useState('09:30 AM');
  const [cellEndTime, setCellEndTime] = useState('10:20 AM');
  const [cellLabel, setCellLabel] = useState('');
  const [cellRoom, setCellRoom] = useState('');

  // AI Photo / PDF Uploader state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [draft, setDraft] = useState<ParsedTimetable | null>(null);
  const [clearOldHistory, setClearOldHistory] = useState(false);
  const [reviewTab, setReviewTab] = useState<'slots' | 'courses'>('slots');
  const [applying, setApplying] = useState(false);

  // Build period headers from existing slots or standard timings
  const periodHeaders = useMemo(() => {
    return PERIOD_NUMBERS.map((p) => {
      const sample = slots.find((s) => s.period_start === p && s.period_span === 1);
      return {
        period: p,
        start: sample?.start_time || STANDARD_PERIOD_TIMES[p].start,
        end: sample?.end_time || STANDARD_PERIOD_TIMES[p].end,
      };
    });
  }, [slots]);

  function openCellEditor(day: DayOfWeek, period: number, existing?: TimetableSlot) {
    setEditingCell({ day, period, existing });
    const defaultCourse = existing?.course_id ?? activeCourses[0]?.id ?? courses[0]?.id ?? 0;
    setCellCourseId(defaultCourse);
    setCellSpan(existing?.period_span ?? 1);
    setCellStartTime(existing?.start_time ?? STANDARD_PERIOD_TIMES[period]?.start ?? '09:30 AM');
    setCellEndTime(existing?.end_time ?? STANDARD_PERIOD_TIMES[period]?.end ?? '10:20 AM');
    setCellLabel(existing?.slot_label ?? '');
    setCellRoom(existing?.room_label ?? user.room_label ?? 'A409');
  }

  async function handleFileSelected(file: File | null) {
    if (!file) return;
    setParseError(null);
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setParseError('Unsupported file format. Please choose a PDF, JPG, PNG, or WebP file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setParseError('File exceeds the 10 MB limit. Please compress or crop your timetable image.');
      return;
    }

    setUploadedFileName(file.name);
    setParsing(true);
    setDraft(null);
    try {
      const res = await api.parseTimetableFile(token, file);
      setDraft(res.parsed);
      setReviewTab('slots');
    } catch (err) {
      if (err instanceof ApiError) {
        setParseError(err.message);
      } else {
        setParseError('Unable to parse timetable file. Please try again with a clearer image or PDF.');
      }
    } finally {
      setParsing(false);
    }
  }

  async function handleCommitDraft() {
    if (!draft) return;
    setApplying(true);
    try {
      await onApplyParsedTimetable({
        termMetadata: draft.termMetadata,
        courses: draft.courses,
        slots: draft.slots,
        clearOldHistory,
      });
      setDraft(null);
      setUploadedFileName('');
      setClearOldHistory(false);
      onCloseUploaderModal();
    } finally {
      setApplying(false);
    }
  }

  function updateDraftCourse(index: number, patch: Partial<ParsedCourseDraft>) {
    if (!draft) return;
    const next = [...draft.courses];
    next[index] = { ...next[index], ...patch };
    setDraft({ ...draft, courses: next });
  }

  function removeDraftCourse(index: number) {
    if (!draft) return;
    const removed = draft.courses[index];
    setDraft({
      ...draft,
      courses: draft.courses.filter((_, i) => i !== index),
      slots: draft.slots.filter(
        (s) => s.course_abbr.toUpperCase() !== removed.abbreviation.toUpperCase()
      ),
    });
  }

  function updateDraftSlot(index: number, patch: Partial<ParsedSlotDraft>) {
    if (!draft) return;
    const next = [...draft.slots];
    next[index] = { ...next[index], ...patch };
    setDraft({ ...draft, slots: next });
  }

  function removeDraftSlot(index: number) {
    if (!draft) return;
    setDraft({ ...draft, slots: draft.slots.filter((_, i) => i !== index) });
  }

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {user.section_label || 'Weekly Class Timetable'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {[user.department_label, user.semester_label, user.room_label ? `Room ${user.room_label}` : '']
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowOriginalPdf(true)}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-slate-500" />
            <span>View Reference PDF</span>
          </button>

          <button
            type="button"
            disabled={busyKey === 'preset'}
            onClick={() => onLoadPreset(false)}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>Load II B.Tech CSD Preset</span>
          </button>

          <button
            type="button"
            onClick={onOpenUploaderModal}
            className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Upload Timetable Photo / PDF</span>
          </button>
        </div>
      </div>

      {/* Interactive Mon-Sat Timetable Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
          <p className="text-xs text-slate-600">
            Click any period cell to edit subject, room, or multi-period lab span manually.
          </p>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
            {slots.length} weekly slots
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[960px] text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="py-3 px-4 text-xs font-semibold text-slate-700 w-20 border-r border-slate-200">
                  Day
                </th>
                {periodHeaders.slice(0, 4).map((h) => (
                  <th
                    key={h.period}
                    className="py-2.5 px-3 text-xs font-semibold text-slate-700 border-r border-slate-200"
                  >
                    <div>Period {h.period}</div>
                    <div className="text-[11px] font-normal font-mono tabular-nums text-slate-500 mt-0.5">
                      {h.start} – {h.end}
                    </div>
                  </th>
                ))}
                <th className="py-2.5 px-2 text-center text-[11px] font-semibold text-slate-500 bg-slate-100/80 border-r border-slate-200 w-16">
                  <div>Lunch</div>
                  <div className="font-normal font-mono tabular-nums text-[10px] mt-0.5">12:50</div>
                </th>
                {periodHeaders.slice(4).map((h) => (
                  <th
                    key={h.period}
                    className="py-2.5 px-3 text-xs font-semibold text-slate-700 border-r last:border-r-0 border-slate-200"
                  >
                    <div>Period {h.period}</div>
                    <div className="text-[11px] font-normal font-mono tabular-nums text-slate-500 mt-0.5">
                      {h.start} – {h.end}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {DAYS_MON_SAT.map((day) => {
                const daySlots = slots.filter((s) => s.day_of_week === day);
                const covered = new Set<number>();

                const renderCells = (periods: number[]) =>
                  periods.map((p) => {
                    if (covered.has(p)) return null;
                    const slot = daySlots.find((s) => s.period_start === p);
                    if (slot) {
                      const span = Math.min(
                        slot.period_span,
                        p <= 4 ? 5 - p : 8 - p
                      );
                      for (let k = p + 1; k < p + span; k++) {
                        covered.add(k);
                      }
                      const isLab = slot.period_span > 1;
                      return (
                        <td
                          key={p}
                          colSpan={span}
                          className={`p-2 border-r border-slate-200 align-top transition-colors ${
                            isLab ? 'bg-indigo-50/45 hover:bg-indigo-50/80' : 'hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => openCellEditor(day, p, slot)}
                            className="w-full text-left group cursor-pointer focus:outline-none"
                          >
                            <div className="flex items-start justify-between gap-1">
                              <span
                                className={`text-xs font-semibold leading-snug ${
                                  isLab ? 'text-indigo-900' : 'text-slate-900'
                                }`}
                              >
                                {slot.slot_label}
                              </span>
                              <Edit3 className="w-3 h-3 text-slate-300 group-hover:text-indigo-600 shrink-0 mt-0.5 transition-colors" />
                            </div>
                            <p className="mt-1 text-[11px] text-slate-500 truncate">
                              {slot.course_abbreviation}
                              {slot.room_label ? ` · ${slot.room_label}` : ''}
                            </p>
                            {isLab && (
                              <p className="mt-0.5 text-[10px] font-mono tabular-nums text-indigo-700">
                                {slot.period_span}-period lab block
                              </p>
                            )}
                          </button>
                        </td>
                      );
                    }

                    return (
                      <td
                        key={p}
                        className="p-2 border-r border-slate-200 align-middle text-center hover:bg-slate-50 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => openCellEditor(day, p)}
                          className="w-full py-2 text-[11px] text-slate-300 hover:text-indigo-600 flex items-center justify-center gap-1 cursor-pointer"
                          title={`Assign ${day} Period ${p}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    );
                  });

                return (
                  <tr key={day}>
                    <td className="py-3.5 px-4 text-xs font-bold font-mono text-slate-800 bg-slate-50/60 border-r border-slate-200">
                      {day}
                    </td>
                    {renderCells([1, 2, 3, 4])}
                    <td className="bg-slate-50/90 border-r border-slate-200 text-center text-[10px] text-slate-400 font-medium select-none">
                      —
                    </td>
                    {renderCells([5, 6, 7])}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Subject & Faculty Legend Table */}
      {activeCourses.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              Subject &amp; Faculty Directory
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Abbreviation</th>
                  <th className="py-2.5 px-4 font-semibold">Subject Code</th>
                  <th className="py-2.5 px-4 font-semibold">Subject Name</th>
                  <th className="py-2.5 px-4 font-semibold">Faculty</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Weekly Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeCourses.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {c.abbreviation}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                      {c.code || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-800">{c.name}</td>
                    <td className="py-2.5 px-4 text-slate-600">{c.instructor}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-700">
                      {c.weekly_hours}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Cell Edit Modal */}
      {editingCell && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit timetable period slot"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingCell.existing ? 'Edit Period Slot' : 'Assign Period Slot'} — {editingCell.day} P{editingCell.period}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {courses.length === 0 ? (
              <p className="mt-4 text-sm text-slate-600">
                Add at least one subject in Manage Courses or upload a timetable first.
              </p>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const chosenCourse = courses.find((c) => c.id === cellCourseId);
                  await onSaveSlot(editingCell.existing?.id ?? null, {
                    course_id: cellCourseId,
                    day_of_week: editingCell.day,
                    period_start: editingCell.period,
                    period_span: cellSpan,
                    start_time: cellStartTime,
                    end_time: cellEndTime,
                    slot_label: cellLabel.trim() || chosenCourse?.abbreviation || 'Class',
                    room_label: cellRoom.trim(),
                  });
                  setEditingCell(null);
                }}
                className="mt-4 space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Subject
                  </label>
                  <select
                    value={cellCourseId}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      setCellCourseId(nextId);
                      const c = courses.find((item) => item.id === nextId);
                      if (c && !cellLabel) setCellLabel(c.abbreviation);
                    }}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.abbreviation} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Display Label
                    </label>
                    <input
                      type="text"
                      value={cellLabel}
                      onChange={(e) => setCellLabel(e.target.value)}
                      placeholder="e.g. DMGT (CLC)"
                      className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Period Span
                    </label>
                    <select
                      value={cellSpan}
                      onChange={(e) => {
                        const sp = Number(e.target.value);
                        setCellSpan(sp);
                        const endP = Math.min(7, editingCell.period + sp - 1);
                        if (STANDARD_PERIOD_TIMES[endP]) {
                          setCellEndTime(STANDARD_PERIOD_TIMES[endP].end);
                        }
                      }}
                      className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white font-mono"
                    >
                      <option value={1}>1 Period</option>
                      <option value={2}>2 Periods</option>
                      <option value={3}>3 Periods (Lab)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Start Time
                    </label>
                    <input
                      type="text"
                      value={cellStartTime}
                      onChange={(e) => setCellStartTime(e.target.value)}
                      className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      End Time
                    </label>
                    <input
                      type="text"
                      value={cellEndTime}
                      onChange={(e) => setCellEndTime(e.target.value)}
                      className="w-full h-10 px-3 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Room / Lab
                  </label>
                  <input
                    type="text"
                    value={cellRoom}
                    onChange={(e) => setCellRoom(e.target.value)}
                    placeholder="e.g. A409 or D LAB"
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  {editingCell.existing ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteSlot(editingCell.existing!.id);
                        setEditingCell(null);
                      }}
                      className="px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Slot</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingCell(null)}
                      className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg cursor-pointer"
                    >
                      Save Slot
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* AI Timetable Photo / PDF Upload & Review Modal */}
      {showUploaderModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Upload timetable photo or PDF"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Upload New Timetable (Photo or PDF)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Replace or update your schedule anytime—handles rotated scans, multi-period labs, and faculty tables.
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseUploaderModal}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {/* Dropzone */}
              {!draft && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const f = e.dataTransfer.files?.[0] ?? null;
                    handleFileSelected(f);
                  }}
                  className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors ${
                    dragActive
                      ? 'border-indigo-500 bg-indigo-50/40'
                      : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
                  />

                  {parsing ? (
                    <div className="py-4">
                      <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
                      <p className="mt-3 text-sm font-semibold text-slate-900">
                        Analyzing {uploadedFileName}...
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Extracting weekly periods, timings, lab blocks, subject codes, and faculty names.
                      </p>
                    </div>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-indigo-600 mx-auto" />
                      <p className="mt-3 text-sm font-semibold text-slate-900">
                        Drop your timetable PDF or photo here
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Supports PDF, JPG, PNG, and WebP up to 10 MB
                      </p>
                      <div className="mt-5 flex items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          Choose File
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {parseError && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* Interactive Review & Edit Screen */}
              {draft && (
                <div className="space-y-5">
                  <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">
                          Extracted {draft.courses.length} subjects and {draft.slots.length} weekly slots from {uploadedFileName}
                        </p>
                        {draft.notes && <p className="mt-0.5 text-emerald-800">{draft.notes}</p>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(null);
                        setParseError(null);
                      }}
                      className="text-xs font-medium text-emerald-800 underline whitespace-nowrap cursor-pointer"
                    >
                      Upload different file
                    </button>
                  </div>

                  {/* Term Metadata */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Section / Class
                      </label>
                      <input
                        type="text"
                        value={draft.termMetadata.section_label}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            termMetadata: { ...draft.termMetadata, section_label: e.target.value },
                          })
                        }
                        className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Department
                      </label>
                      <input
                        type="text"
                        value={draft.termMetadata.department_label}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            termMetadata: {
                              ...draft.termMetadata,
                              department_label: e.target.value,
                            },
                          })
                        }
                        className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Semester
                      </label>
                      <input
                        type="text"
                        value={draft.termMetadata.semester_label}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            termMetadata: { ...draft.termMetadata, semester_label: e.target.value },
                          })
                        }
                        className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Room No
                      </label>
                      <input
                        type="text"
                        value={draft.termMetadata.room_label}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            termMetadata: { ...draft.termMetadata, room_label: e.target.value },
                          })
                        }
                        className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Review Sub-tabs */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setReviewTab('slots')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          reviewTab === 'slots'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Schedule Periods ({draft.slots.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewTab('courses')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          reviewTab === 'courses'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Subjects ({draft.courses.length})
                      </button>
                    </div>
                    <FileSpreadsheet className="w-4 h-4 text-slate-400" />
                  </div>

                  {reviewTab === 'slots' ? (
                    <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                          <tr>
                            <th className="py-2 px-3 font-semibold text-slate-600">Day</th>
                            <th className="py-2 px-3 font-semibold text-slate-600">Period</th>
                            <th className="py-2 px-3 font-semibold text-slate-600">Span</th>
                            <th className="py-2 px-3 font-semibold text-slate-600">Subject</th>
                            <th className="py-2 px-3 font-semibold text-slate-600">Label</th>
                            <th className="py-2 px-3 font-semibold text-slate-600">Time</th>
                            <th className="py-2 px-2" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {draft.slots.map((s, idx) => (
                            <tr key={`${s.day_of_week}-${s.period_start}-${idx}`}>
                              <td className="py-1.5 px-3">
                                <select
                                  value={s.day_of_week}
                                  onChange={(e) =>
                                    updateDraftSlot(idx, {
                                      day_of_week: e.target.value as ParsedSlotDraft['day_of_week'],
                                    })
                                  }
                                  className="h-7 px-1.5 border border-slate-200 rounded text-xs font-mono bg-white"
                                >
                                  {DAYS_MON_SAT.map((d) => (
                                    <option key={d} value={d}>
                                      {d}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-1.5 px-3">
                                <input
                                  type="number"
                                  min={1}
                                  max={8}
                                  value={s.period_start}
                                  onChange={(e) =>
                                    updateDraftSlot(idx, { period_start: Number(e.target.value) })
                                  }
                                  className="w-12 h-7 px-1.5 border border-slate-200 rounded font-mono text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-3">
                                <input
                                  type="number"
                                  min={1}
                                  max={4}
                                  value={s.period_span}
                                  onChange={(e) =>
                                    updateDraftSlot(idx, { period_span: Number(e.target.value) })
                                  }
                                  className="w-12 h-7 px-1.5 border border-slate-200 rounded font-mono text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-3">
                                <select
                                  value={s.course_abbr}
                                  onChange={(e) =>
                                    updateDraftSlot(idx, { course_abbr: e.target.value })
                                  }
                                  className="h-7 px-1.5 border border-slate-200 rounded text-xs bg-white max-w-[110px]"
                                >
                                  {draft.courses.map((c) => (
                                    <option key={c.abbreviation} value={c.abbreviation}>
                                      {c.abbreviation}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-1.5 px-3">
                                <input
                                  type="text"
                                  value={s.slot_label}
                                  onChange={(e) =>
                                    updateDraftSlot(idx, { slot_label: e.target.value })
                                  }
                                  className="w-32 h-7 px-2 border border-slate-200 rounded text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                {s.start_time} – {s.end_time}
                              </td>
                              <td className="py-1.5 px-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => removeDraftSlot(idx)}
                                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                                  title="Remove slot"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                          <tr>
                            <th className="py-2 px-3 font-semibold text-slate-600">Abbr</th>
                            <th className="py-2 px-3 font-semibold text-slate-600">Code</th>
                            <th className="py-2 px-3 font-semibold text-slate-600">Full Name</th>
                            <th className="py-2 px-3 font-semibold text-slate-600">Faculty</th>
                            <th className="py-2 px-3 font-semibold text-slate-600">Hrs</th>
                            <th className="py-2 px-2" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {draft.courses.map((c, idx) => (
                            <tr key={`${c.abbreviation}-${idx}`}>
                              <td className="py-1.5 px-3">
                                <input
                                  type="text"
                                  value={c.abbreviation}
                                  onChange={(e) =>
                                    updateDraftCourse(idx, { abbreviation: e.target.value })
                                  }
                                  className="w-20 h-7 px-2 border border-slate-200 rounded text-xs font-semibold"
                                />
                              </td>
                              <td className="py-1.5 px-3">
                                <input
                                  type="text"
                                  value={c.code}
                                  onChange={(e) => updateDraftCourse(idx, { code: e.target.value })}
                                  className="w-24 h-7 px-2 border border-slate-200 rounded font-mono text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-3">
                                <input
                                  type="text"
                                  value={c.name}
                                  onChange={(e) => updateDraftCourse(idx, { name: e.target.value })}
                                  className="w-48 h-7 px-2 border border-slate-200 rounded text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-3">
                                <input
                                  type="text"
                                  value={c.instructor}
                                  onChange={(e) =>
                                    updateDraftCourse(idx, { instructor: e.target.value })
                                  }
                                  className="w-36 h-7 px-2 border border-slate-200 rounded text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-3">
                                <input
                                  type="number"
                                  min={1}
                                  max={20}
                                  value={c.weekly_hours}
                                  onChange={(e) =>
                                    updateDraftCourse(idx, { weekly_hours: Number(e.target.value) })
                                  }
                                  className="w-12 h-7 px-1.5 border border-slate-200 rounded font-mono text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => removeDraftCourse(idx)}
                                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                                  title="Remove subject"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* History preservation option */}
                  <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={!clearOldHistory}
                      onChange={(e) => setClearOldHistory(!e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span>
                      Keep my existing attendance history (recommended when updating a mid-semester timetable)
                    </span>
                  </label>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCloseUploaderModal}
                className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200/70 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              {draft && (
                <button
                  type="button"
                  disabled={applying}
                  onClick={handleCommitDraft}
                  className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg inline-flex items-center gap-2 cursor-pointer"
                >
                  {applying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{applying ? 'Applying Timetable...' : 'Apply New Timetable'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Original Uploaded PDF Reference Modal */}
      {showOriginalPdf && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Original II B.Tech CSD Timetable PDF"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Reference Timetable PDF — II B.Tech I Sem (Section-1)
                </h3>
                <p className="text-xs text-slate-500">
                  Department of CSD · Annamacharya Institute of Technology &amp; Sciences
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOriginalPdf(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <iframe
              src="/assets/aistudio/II-Isec_1_Time_table_b35bbab4.pdf"
              title="Reference II B.Tech CSD Timetable PDF"
              className="flex-1 w-full bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
}
