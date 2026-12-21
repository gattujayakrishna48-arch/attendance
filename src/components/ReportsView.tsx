import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { AttendanceRecord, CourseStats, UserProfile } from '../types';
import { computeOverallSummary, formatReadableDate, getTodayIso } from '../utils/attendanceMath';

interface ReportsViewProps {
  user: UserProfile;
  courseStats: CourseStats[];
  records: AttendanceRecord[];
  onDownloadCsv: (type: 'summary' | 'log') => Promise<void>;
}

export default function ReportsView({
  user,
  courseStats,
  records,
  onDownloadCsv,
}: ReportsViewProps) {
  const [downloading, setDownloading] = useState<'summary' | 'log' | null>(null);
  const overall = useMemo(() => computeOverallSummary(courseStats), [courseStats]);
  const activeStats = useMemo(
    () => courseStats.filter((s) => s.course.is_active === 1),
    [courseStats]
  );
  const recentAbsences = useMemo(
    () => records.filter((r) => r.status === 'absent').slice(0, 15),
    [records]
  );

  async function handleExport(type: 'summary' | 'log') {
    setDownloading(type);
    try {
      await onDownloadCsv(type);
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Export Actions Bar (Hidden on Print) */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Attendance Transcript &amp; CSV Exports
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Download spreadsheet-ready CSV reports or print a formatted attendance summary
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleExport('summary')}
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>
              {downloading === 'summary' ? 'Exporting...' : 'Subject Summary CSV'}
            </span>
          </button>

          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleExport('log')}
            className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>{downloading === 'log' ? 'Exporting...' : 'Full Period Log CSV'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Transcript Sheet */}
      <article className="print-clean bg-white border border-slate-200 rounded-xl p-8 space-y-8">
        <header className="border-b border-slate-200 pb-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-indigo-600">
              Cadence Academic Attendance Report
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
              {user.full_name}
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              {[user.section_label, user.department_label, user.semester_label, user.room_label ? `Room ${user.room_label}` : '']
                .filter(Boolean)
                .join(' · ')}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{user.email}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-slate-500">Generated on</p>
            <p className="text-sm font-medium text-slate-900 mt-0.5">
              {formatReadableDate(getTodayIso())}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Overall Standing:{' '}
              <span
                className={`font-mono font-bold tabular-nums ${
                  overall.totalHeld === 0
                    ? 'text-slate-500'
                    : overall.overallPct >= overall.avgTarget
                    ? 'text-emerald-700'
                    : 'text-red-600'
                }`}
              >
                {overall.totalHeld > 0 ? `${overall.overallPct.toFixed(1)}%` : 'No logs yet'}
              </span>
            </p>
          </div>
        </header>

        {/* Subject Breakdown Table */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Subject-Wise Weighted Attendance Breakdown
          </h3>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-3.5 font-semibold">Code</th>
                  <th className="py-2.5 px-3.5 font-semibold">Subject</th>
                  <th className="py-2.5 px-3.5 font-semibold">Faculty</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Attended</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Held</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Percentage</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Target</th>
                  <th className="py-2.5 px-3.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeStats.map((s) => (
                  <tr key={s.course.id}>
                    <td className="py-2.5 px-3.5 font-mono text-slate-600 whitespace-nowrap">
                      {s.course.code || s.course.abbreviation}
                    </td>
                    <td className="py-2.5 px-3.5 font-medium text-slate-900">
                      {s.course.abbreviation} — {s.course.name}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-600">{s.course.instructor}</td>
                    <td className="py-2.5 px-3.5 font-mono tabular-nums text-right text-slate-800">
                      {Number.isInteger(s.weightedAttended)
                        ? s.weightedAttended
                        : s.weightedAttended.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono tabular-nums text-right text-slate-800">
                      {s.totalHeld}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono tabular-nums text-right font-semibold text-slate-900">
                      {s.totalHeld > 0 ? `${s.percentage.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono tabular-nums text-right text-slate-500">
                      {s.target}%
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      {s.standing === 'empty' ? (
                        <span className="text-slate-400">Unlogged</span>
                      ) : s.standing === 'at_risk' ? (
                        <span className="font-semibold text-red-600">Below Target</span>
                      ) : (
                        <span className="font-semibold text-emerald-700">On Track</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                  <td colSpan={3} className="py-2.5 px-3.5">
                    Semester Total ({activeStats.length} Active Subjects)
                  </td>
                  <td className="py-2.5 px-3.5 font-mono tabular-nums text-right">
                    {Number.isInteger(overall.weightedAttended)
                      ? overall.weightedAttended
                      : overall.weightedAttended.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono tabular-nums text-right">
                    {overall.totalHeld}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono tabular-nums text-right">
                    {overall.totalHeld > 0 ? `${overall.overallPct.toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono tabular-nums text-right text-slate-500">
                    {overall.avgTarget.toFixed(0)}%
                  </td>
                  <td className="py-2.5 px-3.5">
                    {overall.totalHeld === 0
                      ? '—'
                      : overall.overallPct >= overall.avgTarget
                      ? 'Eligible'
                      : 'Action Needed'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Recent Absences Summary */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Recent Absences Log ({recentAbsences.length} most recent)
          </h3>
          {recentAbsences.length === 0 ? (
            <p className="text-xs text-slate-500">No absences recorded yet.</p>
          ) : (
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
              {recentAbsences.map((r) => (
                <div
                  key={r.id}
                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono tabular-nums text-slate-600">{r.session_date}</span>
                    <span className="text-slate-400"> · </span>
                    <span className="font-semibold text-slate-900">{r.slot_label}</span>
                    <span className="text-slate-500"> ({r.period_weight} hr)</span>
                  </div>
                  <span className="text-slate-500">{r.note || 'No note'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
