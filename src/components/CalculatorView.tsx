import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import type { CourseStats } from '../types';
import {
  computeOverallSummary,
  computeRecoveryNeeded,
  computeSafeMisses,
} from '../utils/attendanceMath';

interface CalculatorViewProps {
  courseStats: CourseStats[];
}

export default function CalculatorView({ courseStats }: CalculatorViewProps) {
  const activeStats = useMemo(
    () => courseStats.filter((s) => s.course.is_active === 1),
    [courseStats]
  );
  const overall = useMemo(() => computeOverallSummary(courseStats), [courseStats]);

  const [selectedScope, setSelectedScope] = useState<string>('overall');
  const [simTarget, setSimTarget] = useState<number>(75);
  const [futurePresent, setFuturePresent] = useState<number>(0);
  const [futureAbsent, setFutureAbsent] = useState<number>(0);

  const selectedBaseline = useMemo(() => {
    if (selectedScope === 'overall') {
      return {
        label: 'Overall Semester Attendance',
        attended: overall.weightedAttended,
        held: overall.totalHeld,
        defaultTarget: Math.round(overall.avgTarget),
      };
    }
    const found = activeStats.find((s) => String(s.course.id) === selectedScope);
    if (!found) {
      return {
        label: 'Overall Semester Attendance',
        attended: overall.weightedAttended,
        held: overall.totalHeld,
        defaultTarget: 75,
      };
    }
    return {
      label: `${found.course.abbreviation} — ${found.course.name}`,
      attended: found.weightedAttended,
      held: found.totalHeld,
      defaultTarget: found.target,
    };
  }, [selectedScope, activeStats, overall]);

  const projectedAttended = selectedBaseline.attended + futurePresent;
  const projectedHeld = selectedBaseline.held + futurePresent + futureAbsent;
  const currentPct =
    selectedBaseline.held > 0 ? (selectedBaseline.attended / selectedBaseline.held) * 100 : 0;
  const projectedPct = projectedHeld > 0 ? (projectedAttended / projectedHeld) * 100 : 0;
  const deltaPct = projectedHeld > 0 && selectedBaseline.held > 0 ? projectedPct - currentPct : 0;

  const projectedSafeMisses = computeSafeMisses(projectedAttended, projectedHeld, simTarget);
  const projectedRecovery = computeRecoveryNeeded(projectedAttended, projectedHeld, simTarget);

  return (
    <div className="space-y-6">
      {/* Interactive What-If Simulator */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              What-If Target &amp; Safe-Absence Simulator
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Project how upcoming attended or missed periods affect your exam eligibility threshold
            </p>
          </div>
          <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <label
                htmlFor="sim-scope"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Subject to Simulate
              </label>
              <select
                id="sim-scope"
                value={selectedScope}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedScope(val);
                  if (val !== 'overall') {
                    const match = activeStats.find((s) => String(s.course.id) === val);
                    if (match) setSimTarget(match.target);
                  } else {
                    setSimTarget(75);
                  }
                }}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
              >
                <option value="overall">Overall Semester (All Active Subjects)</option>
                {activeStats.map((s) => (
                  <option key={s.course.id} value={String(s.course.id)}>
                    {s.course.abbreviation} — {s.course.name} ({s.totalHeld > 0 ? `${s.percentage.toFixed(1)}%` : 'No logs'})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="sim-target" className="font-medium text-slate-700">
                    Target Percentage
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-indigo-700">
                    {simTarget}%
                  </span>
                </div>
                <input
                  id="sim-target"
                  type="range"
                  min={50}
                  max={95}
                  step={1}
                  value={simTarget}
                  onChange={(e) => setSimTarget(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label htmlFor="sim-present" className="font-medium text-slate-700">
                      Upcoming Periods Attended
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700">
                      +{futurePresent}
                    </span>
                  </div>
                  <input
                    id="sim-present"
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={futurePresent}
                    onChange={(e) => setFuturePresent(Number(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label htmlFor="sim-absent" className="font-medium text-slate-700">
                      Upcoming Periods Missed
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-red-600">
                      +{futureAbsent}
                    </span>
                  </div>
                  <input
                    id="sim-absent"
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={futureAbsent}
                    onChange={(e) => setFutureAbsent(Number(e.target.value))}
                    className="w-full accent-red-600 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {(futurePresent > 0 || futureAbsent > 0) && (
              <button
                type="button"
                onClick={() => {
                  setFuturePresent(0);
                  setFutureAbsent(0);
                }}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
              >
                Reset simulation sliders
              </button>
            )}
          </div>

          {/* Live Projected Readout (5 cols) */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">{selectedBaseline.label}</p>
              <div className="mt-3 flex items-baseline gap-3">
                <span
                  className={`text-4xl font-bold font-mono tabular-nums tracking-tight ${
                    projectedHeld === 0
                      ? 'text-slate-400'
                      : projectedPct >= simTarget
                      ? 'text-emerald-700'
                      : 'text-red-600'
                  }`}
                >
                  {projectedHeld > 0 ? `${projectedPct.toFixed(1)}%` : '—'}
                </span>
                {selectedBaseline.held > 0 && (futurePresent > 0 || futureAbsent > 0) && (
                  <span
                    className={`text-xs font-mono tabular-nums font-semibold ${
                      deltaPct >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {deltaPct >= 0 ? '+' : ''}
                    {deltaPct.toFixed(1)}%
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-600">
                Projected: {Number.isInteger(projectedAttended) ? projectedAttended : projectedAttended.toFixed(1)} / {projectedHeld} period hours
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 text-xs">
              {projectedHeld === 0 ? (
                <p className="text-slate-500">
                  Log at least one class or slide Upcoming Periods Attended above 0 to simulate.
                </p>
              ) : projectedPct >= simTarget ? (
                <div className="flex items-start gap-2 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Meets {simTarget}% target.</strong>{' '}
                    {projectedSafeMisses > 0
                      ? `You would still have a safe margin of ${projectedSafeMisses} period${projectedSafeMisses === 1 ? '' : 's'} you could miss.`
                      : 'No extra miss margin remaining—attend the next class to build buffer.'}
                  </span>
                </div>
              ) : (
                <div className="flex items-start gap-2 text-red-700">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Below {simTarget}% target.</strong> You would need to attend the next{' '}
                    <span className="font-mono font-bold">{projectedRecovery}</span> consecutive period
                    {projectedRecovery === 1 ? '' : 's'} without absence to recover.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Complete Subject Margin Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Subject-by-Subject Standing &amp; Safe Margin
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Exact weighted periods attended, held, safe misses remaining, and recovery streaks
          </p>
        </div>

        {activeStats.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500">
            No active subjects configured yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Subject</th>
                  <th className="py-3 px-4 font-semibold text-right">Present</th>
                  <th className="py-3 px-4 font-semibold text-right">Late</th>
                  <th className="py-3 px-4 font-semibold text-right">Absent</th>
                  <th className="py-3 px-4 font-semibold text-right">Held</th>
                  <th className="py-3 px-4 font-semibold text-right">Current %</th>
                  <th className="py-3 px-4 font-semibold text-right">Target %</th>
                  <th className="py-3 px-4 font-semibold">Actionable Guidance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeStats.map((s) => (
                  <tr key={s.course.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900">{s.course.abbreviation}</span>
                      <span className="text-slate-500"> · {s.course.name}</span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-emerald-700">
                      {s.presentPeriods}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-amber-700">
                      {s.latePeriods}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-red-600">
                      {s.absentPeriods}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-800 font-medium">
                      {s.totalHeld}
                    </td>
                    <td
                      className={`py-3 px-4 font-mono tabular-nums text-right font-bold ${
                        s.standing === 'empty'
                          ? 'text-slate-400'
                          : s.standing === 'at_risk'
                          ? 'text-red-600'
                          : s.standing === 'borderline'
                          ? 'text-amber-600'
                          : 'text-emerald-700'
                      }`}
                    >
                      {s.totalHeld > 0 ? `${s.percentage.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-500">
                      {s.target}%
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {s.standing === 'empty' ? (
                        <span className="text-slate-400">No periods logged</span>
                      ) : s.standing === 'at_risk' ? (
                        <span className="font-medium text-red-600">
                          Attend next {s.recoveryNeeded} period{s.recoveryNeeded === 1 ? '' : 's'}
                        </span>
                      ) : s.safeMisses > 0 ? (
                        <span className="text-emerald-700 font-medium">
                          Safe to miss {s.safeMisses} period{s.safeMisses === 1 ? '' : 's'}
                        </span>
                      ) : (
                        <span className="text-amber-700 font-medium">
                          On target — 0 miss buffer
                        </span>
                      )}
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
