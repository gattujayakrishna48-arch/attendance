import type { AttendanceRecord, Course, CourseStats, DayOfWeek } from '../types';

export const DAYS_MON_SAT: DayOfWeek[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export const DAY_FULL_LABELS: Record<DayOfWeek, string> = {
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
  SUN: 'Sunday',
};

export const STANDARD_PERIOD_TIMES: Record<number, { start: string; end: string }> = {
  1: { start: '09:30 AM', end: '10:20 AM' },
  2: { start: '10:20 AM', end: '11:10 AM' },
  3: { start: '11:10 AM', end: '12:00 PM' },
  4: { start: '12:00 PM', end: '12:50 PM' },
  5: { start: '01:50 PM', end: '02:40 PM' },
  6: { start: '02:40 PM', end: '03:30 PM' },
  7: { start: '03:30 PM', end: '04:20 PM' },
};

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function getWeekdayFromIso(iso: string): DayOfWeek {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const map: DayOfWeek[] = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return map[dt.getDay()];
}

export function formatReadableDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function computeSafeMisses(attended: number, held: number, targetPct: number): number {
  if (held <= 0 || targetPct <= 0) return 0;
  const targetRatio = targetPct / 100;
  if (attended / held < targetRatio) return 0;
  const maxTotal = Math.floor(attended / targetRatio);
  return Math.max(0, maxTotal - held);
}

export function computeRecoveryNeeded(attended: number, held: number, targetPct: number): number {
  if (held <= 0) return 0;
  const targetRatio = targetPct / 100;
  if (attended / held >= targetRatio) return 0;
  if (targetRatio >= 1) return Number.POSITIVE_INFINITY;
  const needed = Math.ceil((targetRatio * held - attended) / (1 - targetRatio));
  return Math.max(1, needed);
}

export function computeCourseStats(course: Course, records: AttendanceRecord[]): CourseStats {
  let presentPeriods = 0;
  let latePeriods = 0;
  let absentPeriods = 0;

  for (const r of records) {
    if (r.course_id !== course.id) continue;
    const w = r.period_weight || 1;
    if (r.status === 'present') presentPeriods += w;
    else if (r.status === 'late') latePeriods += w;
    else absentPeriods += w;
  }

  const totalHeld = presentPeriods + latePeriods + absentPeriods;
  const weightedAttended = presentPeriods + latePeriods * course.late_weight;
  const percentage = totalHeld > 0 ? (weightedAttended / totalHeld) * 100 : 100;
  const target = course.target_percentage;

  let standing: CourseStats['standing'] = 'empty';
  if (totalHeld > 0) {
    if (percentage < target) standing = 'at_risk';
    else if (percentage < target + 5) standing = 'borderline';
    else standing = 'on_track';
  }

  const safeMisses = computeSafeMisses(weightedAttended, totalHeld, target);
  const recoveryNeeded = computeRecoveryNeeded(weightedAttended, totalHeld, target);

  return {
    course,
    presentPeriods,
    latePeriods,
    absentPeriods,
    totalHeld,
    weightedAttended,
    percentage,
    target,
    standing,
    safeMisses,
    recoveryNeeded,
  };
}

export function computeOverallSummary(stats: CourseStats[]) {
  const activeStats = stats.filter((s) => s.course.is_active === 1);
  let totalHeld = 0;
  let weightedAttended = 0;
  let onTrackCount = 0;
  let atRiskCount = 0;
  let totalTargetWeighted = 0;

  for (const s of activeStats) {
    totalHeld += s.totalHeld;
    weightedAttended += s.weightedAttended;
    if (s.totalHeld > 0) {
      totalTargetWeighted += s.target * s.totalHeld;
      if (s.standing === 'at_risk') atRiskCount += 1;
      else onTrackCount += 1;
    }
  }

  const overallPct = totalHeld > 0 ? (weightedAttended / totalHeld) * 100 : 0;
  const avgTarget = totalHeld > 0 ? totalTargetWeighted / totalHeld : 75;
  const overallSafeMisses = computeSafeMisses(weightedAttended, totalHeld, avgTarget);
  const overallRecovery = computeRecoveryNeeded(weightedAttended, totalHeld, avgTarget);

  return {
    totalHeld,
    weightedAttended,
    overallPct,
    avgTarget,
    onTrackCount,
    atRiskCount,
    activeCourseCount: activeStats.length,
    overallSafeMisses,
    overallRecovery,
  };
}
