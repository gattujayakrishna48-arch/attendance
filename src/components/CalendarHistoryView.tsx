import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Course,
  TimetableSlot,
} from '../types';
import {
  DAY_FULL_LABELS,
  formatReadableDate,
  getTodayIso,
  getWeekdayFromIso,
} from '../utils/attendanceMath';

interface CalendarHistoryViewProps {
  courses: Course[];
  slots: TimetableSlot[];
  records: AttendanceRecord[];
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
  onDeleteRecord: (recordId: number) => Promise<void>;
  busyKey: string | null;
}

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function CalendarHistoryView({
  courses,
  slots,
  records,
  onMarkSlot,
  onClearSlot,
  onDeleteRecord,
  busyKey,
}: CalendarHistoryViewProps) {
  const todayIso = getTodayIso();
  const [todayY, todayM] = todayIso.split('-').map(Number);

  const [viewYear, setViewYear] = useState(todayY);
  const [viewMonth, setViewMonth] = useState(todayM - 1); // 0-indexed
  const [selectedDate, setSelectedDate] = useState(todayIso);

  // History log filters
  const [searchQuery, setSearchQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [onlySelectedDate, setOnlySelectedDate] = useState(false);

  // Aggregate weighted stats per date for heatmap
  const dailySummaryMap = useMemo(() => {
    const map = new Map<
      string,
      { attended: number; late: number; absent: number; total: number }
    >();
    for (const r of records) {
      const cur = map.get(r.session_date) ?? { attended: 0, late: 0, absent: 0, total: 0 };
      const w = r.period_weight || 1;
      cur.total += w;
      if (r.status === 'present') cur.attended += w;
      else if (r.status === 'late') {
        cur.attended += w;
        cur.late += w;
      } else cur.absent += w;
      map.set(r.session_date, cur);
    }
    return map;
  }, [records]);

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  // Build Monday-first calendar cells
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ iso: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, dayNum: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ iso: null, dayNum: null });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const selectedWeekday = useMemo(() => getWeekdayFromIso(selectedDate), [selectedDate]);
  const selectedDaySlots = useMemo(
    () =>
      slots
        .filter((s) => s.day_of_week === selectedWeekday)
        .sort((a, b) => a.period_start - b.period_start),
    [slots, selectedWeekday]
  );

  const selectedDayRecordsMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of records) {
      if (r.session_date === selectedDate) map.set(r.slot_key, r);
    }
    return map;
  }, [records, selectedDate]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (onlySelectedDate && r.session_date !== selectedDate) return false;
      if (courseFilter !== 'all' && String(r.course_id) !== courseFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.course_abbreviation} ${r.course_code} ${r.course_name} ${r.slot_label} ${r.note} ${r.session_date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, onlySelectedDate, selectedDate, courseFilter, statusFilter, searchQuery]);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top 2-Column Heatmap + Selected Day Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Monthly Calendar Heatmap (7 cols) */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Monthly Attendance Heatmap
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any date to inspect or backfill periods
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={prevMonth}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-slate-900 min-w-[116px] text-center whitespace-nowrap">
                {monthLabel}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={nextMonth}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-4">
            <div className="grid grid-cols-7 gap-1.5 mb-2">
              {WEEKDAY_HEADERS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[11px] font-semibold text-slate-500 py-1"
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell.iso || cell.dayNum === null) {
                  return <div key={`empty-${idx}`} className="h-16 rounded-lg bg-slate-50/40" />;
                }
                const summary = dailySummaryMap.get(cell.iso);
                const rate = summary && summary.total > 0 ? (summary.attended / summary.total) * 100 : null;
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayIso;

                let toneClass = 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50';
                let ratioColor = 'text-slate-400';

                if (rate !== null) {
                  if (rate >= 85) {
                    toneClass = 'bg-emerald-50 border-emerald-200 text-emerald-950 hover:bg-emerald-100/70';
                    ratioColor = 'text-emerald-700';
                  } else if (rate >= 60) {
                    toneClass = 'bg-amber-50 border-amber-200 text-amber-950 hover:bg-amber-100/70';
                    ratioColor = 'text-amber-700';
                  } else {
                    toneClass = 'bg-red-50 border-red-200 text-red-950 hover:bg-red-100/70';
                    ratioColor = 'text-red-700';
                  }
                }

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso!)}
                    className={`h-16 p-2 rounded-lg border text-left flex flex-col justify-between transition-colors cursor-pointer ${toneClass} ${
                      isSelected ? 'ring-2 ring-indigo-600 ring-offset-1' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          isToday ? 'font-bold text-indigo-700' : 'font-medium'
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      {isToday && (
                        <span className="text-[9px] font-semibold text-indigo-600">Today</span>
                      )}
                    </div>
                    {summary ? (
                      <span className={`text-[10px] font-mono tabular-nums font-medium ${ratioColor}`}>
                        {summary.attended}/{summary.total} P
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-300">—</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Explicit Text Legend */}
            <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-50 border border-emerald-300" />
                <span>High (≥ 85%)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-amber-50 border border-amber-300" />
                <span>Partial (60–84%)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-red-50 border border-red-300" />
                <span>Low (&lt; 60%)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-white border border-slate-200" />
                <span>Unlogged</span>
              </span>
            </div>
          </div>
        </section>

        {/* Selected Date Period Breakdown (5 cols) */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {formatReadableDate(selectedDate)}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {DAY_FULL_LABELS[selectedWeekday]} · Quick backfill &amp; correction
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={onlySelectedDate}
                onChange={(e) => setOnlySelectedDate(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-600"
              />
              <span className="whitespace-nowrap">Filter log</span>
            </label>
          </div>

          {selectedDaySlots.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-slate-500">
              No scheduled timetable periods on {DAY_FULL_LABELS[selectedWeekday]}.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[430px] overflow-y-auto">
              {selectedDaySlots.map((slot) => {
                const slotKey = `slot_${slot.id}`;
                const rec = selectedDayRecordsMap.get(slotKey);
                const isBusy = busyKey === slotKey;
                return (
                  <div
                    key={slot.id}
                    className="px-5 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {slot.slot_label}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500">
                        P{slot.period_start}
                        {slot.period_span > 1 ? `–P${slot.period_start + slot.period_span - 1}` : ''}{' '}
                        · {slot.start_time}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {(['present', 'late', 'absent'] as AttendanceStatus[]).map((st) => {
                        const active = rec?.status === st;
                        const short = st === 'present' ? 'P' : st === 'late' ? 'L' : 'A';
                        const cls = active
                          ? st === 'present'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : st === 'late'
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-red-600 text-white border-red-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50';
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={isBusy}
                            title={`Mark ${st}`}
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
                                note: rec?.note ?? '',
                              })
                            }
                            className={`w-7 h-7 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${cls}`}
                          >
                            {short}
                          </button>
                        );
                      })}
                      {rec && (
                        <button
                          type="button"
                          title="Clear mark"
                          onClick={() => onClearSlot(selectedDate, slotKey)}
                          className="w-7 h-7 flex items-center justify-center rounded-md border border-slate-200 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Filterable Chronological Attendance Log */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Chronological Attendance Log
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              Showing {filteredRecords.length} of {records.length} logged session{records.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subject or note..."
                className="h-8 pl-8 pr-3 text-xs border border-slate-300 rounded-lg bg-white w-48 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <select
              aria-label="Filter by subject"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="h-8 px-2.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value="all">All Subjects</option>
              {courses.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.abbreviation} — {c.name}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
              {(['all', 'present', 'late', 'absent'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-slate-500">
            No attendance entries match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Date</th>
                  <th className="py-2.5 px-4 font-semibold">Time</th>
                  <th className="py-2.5 px-4 font-semibold">Subject</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Hrs</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold">Note</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRecords.slice(0, 120).map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {r.session_date}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {r.start_time || '—'}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-semibold text-slate-900">{r.slot_label || r.course_abbreviation}</span>
                      <span className="text-slate-500"> · {r.course_name}</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-700">
                      {r.period_weight}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <select
                        aria-label={`Change status for ${r.slot_label}`}
                        value={r.status}
                        onChange={(e) =>
                          onMarkSlot({
                            course_id: r.course_id,
                            slot_id: r.slot_id,
                            session_date: r.session_date,
                            slot_key: r.slot_key,
                            slot_label: r.slot_label,
                            start_time: r.start_time,
                            end_time: r.end_time,
                            period_weight: r.period_weight,
                            status: e.target.value as AttendanceStatus,
                            note: r.note,
                          })
                        }
                        className={`h-7 px-2 text-xs font-semibold rounded border bg-white cursor-pointer ${
                          r.status === 'present'
                            ? 'text-emerald-700 border-emerald-200'
                            : r.status === 'late'
                            ? 'text-amber-700 border-amber-200'
                            : 'text-red-700 border-red-200'
                        }`}
                      >
                        <option value="present">Present</option>
                        <option value="late">Late</option>
                        <option value="absent">Absent</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 max-w-[200px] truncate">
                      {r.note || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(r.id)}
                        className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                        title="Delete record"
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
      </section>
    </div>
  );
}
