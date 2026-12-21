import db from './db.ts';

export interface PresetCourse {
  abbreviation: string;
  code: string;
  name: string;
  instructor: string;
  weekly_hours: number;
  target_percentage: number;
  late_weight: number;
}

export interface PresetSlot {
  course_abbr: string;
  day_of_week: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';
  period_start: number;
  period_span: number;
  start_time: string;
  end_time: string;
  slot_label: string;
  room_label: string;
}

export const DEFAULT_TERM_META = {
  semester_label: '2026-27 Odd Semester',
  section_label: 'II B.Tech I Semester (Section-1)',
  department_label: 'Department of CSD',
  room_label: 'A409',
};

export const CSD_II_BTECH_COURSES: PresetCourse[] = [
  {
    abbreviation: 'DMGT',
    code: '23ABS9913',
    name: 'Discrete Mathematics & Graph Theory',
    instructor: 'Dr. S. Jilani Begum',
    weekly_hours: 6,
    target_percentage: 75,
    late_weight: 1.0,
  },
  {
    abbreviation: 'UHV',
    code: '23AHM9905',
    name: 'Universal Human Values',
    instructor: 'Faculty TBA (NF)',
    weekly_hours: 3,
    target_percentage: 75,
    late_weight: 1.0,
  },
  {
    abbreviation: 'IDS',
    code: '23APC3201',
    name: 'Introduction to Data Science',
    instructor: 'Mr. M. Ramu',
    weekly_hours: 6,
    target_percentage: 75,
    late_weight: 1.0,
  },
  {
    abbreviation: 'ADSA',
    code: '23APC0504',
    name: 'Advanced Data Structures and Algorithm Analysis',
    instructor: 'Mr. S. Jaswanth',
    weekly_hours: 6,
    target_percentage: 75,
    late_weight: 1.0,
  },
  {
    abbreviation: 'JAVA',
    code: '23APC0506',
    name: 'Object Oriented Programming Through Java',
    instructor: 'Faculty TBA (NF)',
    weekly_hours: 6,
    target_percentage: 75,
    late_weight: 1.0,
  },
  {
    abbreviation: 'DS LAB',
    code: '23APC3202',
    name: 'Data Science Using Python Lab',
    instructor: 'Mr. M. Ramu',
    weekly_hours: 3,
    target_percentage: 75,
    late_weight: 1.0,
  },
  {
    abbreviation: 'OOP LAB',
    code: '23APC0507',
    name: 'Object Oriented Programming Through Java Lab',
    instructor: 'CSD Faculty',
    weekly_hours: 3,
    target_percentage: 75,
    late_weight: 1.0,
  },
  {
    abbreviation: 'PP(SC)',
    code: '23ASC0501',
    name: 'Python Programming',
    instructor: 'Mrs. Sailaja M.S.',
    weekly_hours: 6,
    target_percentage: 75,
    late_weight: 1.0,
  },
  {
    abbreviation: 'EVS',
    code: '23AMC9901',
    name: 'Environmental Science',
    instructor: 'Dr. C. Venkat Ramana',
    weekly_hours: 2,
    target_percentage: 75,
    late_weight: 1.0,
  },
  {
    abbreviation: 'COUNS',
    code: 'COUNS',
    name: 'Counselling',
    instructor: 'CSD Faculty',
    weekly_hours: 1,
    target_percentage: 75,
    late_weight: 1.0,
  },
];

export const CSD_II_BTECH_SLOTS: PresetSlot[] = [
  // MONDAY
  { course_abbr: 'ADSA', day_of_week: 'MON', period_start: 1, period_span: 1, start_time: '09:30 AM', end_time: '10:20 AM', slot_label: 'ADSA', room_label: 'A409' },
  { course_abbr: 'DS LAB', day_of_week: 'MON', period_start: 2, period_span: 3, start_time: '10:20 AM', end_time: '12:50 PM', slot_label: 'IDS LAB (D LAB)', room_label: 'D LAB' },
  { course_abbr: 'DMGT', day_of_week: 'MON', period_start: 5, period_span: 1, start_time: '01:50 PM', end_time: '02:40 PM', slot_label: 'DMGT (CLC)', room_label: 'A409' },
  { course_abbr: 'JAVA', day_of_week: 'MON', period_start: 6, period_span: 1, start_time: '02:40 PM', end_time: '03:30 PM', slot_label: 'JAVA', room_label: 'A409' },
  { course_abbr: 'UHV', day_of_week: 'MON', period_start: 7, period_span: 1, start_time: '03:30 PM', end_time: '04:20 PM', slot_label: 'UHV', room_label: 'A409' },

  // TUESDAY
  { course_abbr: 'DMGT', day_of_week: 'TUE', period_start: 1, period_span: 1, start_time: '09:30 AM', end_time: '10:20 AM', slot_label: 'DMGT', room_label: 'A409' },
  { course_abbr: 'JAVA', day_of_week: 'TUE', period_start: 2, period_span: 1, start_time: '10:20 AM', end_time: '11:10 AM', slot_label: 'JAVA', room_label: 'A409' },
  { course_abbr: 'IDS', day_of_week: 'TUE', period_start: 3, period_span: 1, start_time: '11:10 AM', end_time: '12:00 PM', slot_label: 'IDS', room_label: 'A409' },
  { course_abbr: 'ADSA', day_of_week: 'TUE', period_start: 4, period_span: 1, start_time: '12:00 PM', end_time: '12:50 PM', slot_label: 'ADSA (CLC)', room_label: 'A409' },
  { course_abbr: 'PP(SC)', day_of_week: 'TUE', period_start: 5, period_span: 1, start_time: '01:50 PM', end_time: '02:40 PM', slot_label: 'PP', room_label: 'A409' },
  { course_abbr: 'IDS', day_of_week: 'TUE', period_start: 6, period_span: 1, start_time: '02:40 PM', end_time: '03:30 PM', slot_label: 'IDS (CLC)', room_label: 'A409' },
  { course_abbr: 'COUNS', day_of_week: 'TUE', period_start: 7, period_span: 1, start_time: '03:30 PM', end_time: '04:20 PM', slot_label: 'COUN', room_label: 'A409' },

  // WEDNESDAY
  { course_abbr: 'JAVA', day_of_week: 'WED', period_start: 1, period_span: 1, start_time: '09:30 AM', end_time: '10:20 AM', slot_label: 'JAVA (CLC)', room_label: 'A409' },
  { course_abbr: 'DMGT', day_of_week: 'WED', period_start: 2, period_span: 1, start_time: '10:20 AM', end_time: '11:10 AM', slot_label: 'DMGT', room_label: 'A409' },
  { course_abbr: 'IDS', day_of_week: 'WED', period_start: 3, period_span: 1, start_time: '11:10 AM', end_time: '12:00 PM', slot_label: 'IDS', room_label: 'A409' },
  { course_abbr: 'ADSA', day_of_week: 'WED', period_start: 4, period_span: 1, start_time: '12:00 PM', end_time: '12:50 PM', slot_label: 'ADSA', room_label: 'A409' },
  { course_abbr: 'OOP LAB', day_of_week: 'WED', period_start: 5, period_span: 3, start_time: '01:50 PM', end_time: '04:20 PM', slot_label: 'JAVA LAB (D LAB)', room_label: 'D LAB' },

  // THURSDAY
  { course_abbr: 'PP(SC)', day_of_week: 'THU', period_start: 1, period_span: 1, start_time: '09:30 AM', end_time: '10:20 AM', slot_label: 'PP', room_label: 'A409' },
  { course_abbr: 'IDS', day_of_week: 'THU', period_start: 2, period_span: 1, start_time: '10:20 AM', end_time: '11:10 AM', slot_label: 'IDS (CLC)', room_label: 'A409' },
  { course_abbr: 'EVS', day_of_week: 'THU', period_start: 3, period_span: 1, start_time: '11:10 AM', end_time: '12:00 PM', slot_label: 'EVS', room_label: 'A409' },
  { course_abbr: 'JAVA', day_of_week: 'THU', period_start: 4, period_span: 1, start_time: '12:00 PM', end_time: '12:50 PM', slot_label: 'JAVA', room_label: 'A409' },
  { course_abbr: 'ADSA', day_of_week: 'THU', period_start: 5, period_span: 1, start_time: '01:50 PM', end_time: '02:40 PM', slot_label: 'ADSA (CLC)', room_label: 'A409' },
  { course_abbr: 'UHV', day_of_week: 'THU', period_start: 6, period_span: 1, start_time: '02:40 PM', end_time: '03:30 PM', slot_label: 'UHV', room_label: 'A409' },
  { course_abbr: 'DMGT', day_of_week: 'THU', period_start: 7, period_span: 1, start_time: '03:30 PM', end_time: '04:20 PM', slot_label: 'DMGT', room_label: 'A409' },

  // FRIDAY
  { course_abbr: 'JAVA', day_of_week: 'FRI', period_start: 1, period_span: 1, start_time: '09:30 AM', end_time: '10:20 AM', slot_label: 'JAVA', room_label: 'A409' },
  { course_abbr: 'IDS', day_of_week: 'FRI', period_start: 2, period_span: 1, start_time: '10:20 AM', end_time: '11:10 AM', slot_label: 'IDS', room_label: 'A409' },
  { course_abbr: 'DMGT', day_of_week: 'FRI', period_start: 3, period_span: 1, start_time: '11:10 AM', end_time: '12:00 PM', slot_label: 'DMGT', room_label: 'A409' },
  { course_abbr: 'IDS', day_of_week: 'FRI', period_start: 4, period_span: 1, start_time: '12:00 PM', end_time: '12:50 PM', slot_label: 'IDS', room_label: 'A409' },
  { course_abbr: 'ADSA', day_of_week: 'FRI', period_start: 5, period_span: 1, start_time: '01:50 PM', end_time: '02:40 PM', slot_label: 'ADSA', room_label: 'A409' },
  { course_abbr: 'UHV', day_of_week: 'FRI', period_start: 6, period_span: 1, start_time: '02:40 PM', end_time: '03:30 PM', slot_label: 'UHV (CLC)', room_label: 'A409' },
  { course_abbr: 'EVS', day_of_week: 'FRI', period_start: 7, period_span: 1, start_time: '03:30 PM', end_time: '04:20 PM', slot_label: 'EVS (CLC)', room_label: 'A409' },

  // SATURDAY
  { course_abbr: 'PP(SC)', day_of_week: 'SAT', period_start: 1, period_span: 1, start_time: '09:30 AM', end_time: '10:20 AM', slot_label: 'PP (CLC)', room_label: 'A409' },
  { course_abbr: 'JAVA', day_of_week: 'SAT', period_start: 2, period_span: 1, start_time: '10:20 AM', end_time: '11:10 AM', slot_label: 'JAVA (CLC)', room_label: 'A409' },
  { course_abbr: 'ADSA', day_of_week: 'SAT', period_start: 3, period_span: 1, start_time: '11:10 AM', end_time: '12:00 PM', slot_label: 'ADSA', room_label: 'A409' },
  { course_abbr: 'DMGT', day_of_week: 'SAT', period_start: 4, period_span: 1, start_time: '12:00 PM', end_time: '12:50 PM', slot_label: 'DMGT (CLC)', room_label: 'A409' },
  { course_abbr: 'PP(SC)', day_of_week: 'SAT', period_start: 5, period_span: 3, start_time: '01:50 PM', end_time: '04:20 PM', slot_label: 'PYTHON PROGRAMMING LAB', room_label: 'D LAB' },
];

const WEEKDAY_MAP = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function applyTimetableData(
  userId: number,
  payload: {
    termMetadata?: {
      semester_label?: string;
      section_label?: string;
      department_label?: string;
      room_label?: string;
    };
    courses: PresetCourse[];
    slots: PresetSlot[];
    clearOldHistory?: boolean;
  }
): { courseCount: number; slotCount: number } {
  const tx = db.transaction(() => {
    if (payload.termMetadata) {
      const meta = payload.termMetadata;
      db.prepare(
        `UPDATE users
         SET semester_label = COALESCE(NULLIF(?, ''), semester_label),
             section_label = COALESCE(NULLIF(?, ''), section_label),
             department_label = COALESCE(NULLIF(?, ''), department_label),
             room_label = COALESCE(NULLIF(?, ''), room_label)
         WHERE id = ?`
      ).run(
        meta.semester_label ?? '',
        meta.section_label ?? '',
        meta.department_label ?? '',
        meta.room_label ?? '',
        userId
      );
    }

    if (payload.clearOldHistory) {
      db.prepare(`DELETE FROM attendance_records WHERE user_id = ?`).run(userId);
      db.prepare(`DELETE FROM timetable_slots WHERE user_id = ?`).run(userId);
      db.prepare(`DELETE FROM courses WHERE user_id = ?`).run(userId);
    } else {
      // Clear only timetable slots and mark old courses inactive until matched/reactivated
      db.prepare(`DELETE FROM timetable_slots WHERE user_id = ?`).run(userId);
      db.prepare(`UPDATE courses SET is_active = 0 WHERE user_id = ?`).run(userId);
    }

    const existingCourses = db
      .prepare(`SELECT id, abbreviation, code FROM courses WHERE user_id = ?`)
      .all(userId) as Array<{ id: number; abbreviation: string; code: string }>;

    const abbrToId = new Map<string, number>();

    const updateCourseStmt = db.prepare(
      `UPDATE courses
       SET abbreviation = ?, code = ?, name = ?, instructor = ?, weekly_hours = ?, target_percentage = ?, late_weight = ?, is_active = 1
       WHERE id = ? AND user_id = ?`
    );

    const insertCourseStmt = db.prepare(
      `INSERT INTO courses (user_id, abbreviation, code, name, instructor, weekly_hours, target_percentage, late_weight, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );

    for (const c of payload.courses) {
      const normAbbr = c.abbreviation.trim().toUpperCase();
      const normCode = (c.code || '').trim().toUpperCase();
      const matched = existingCourses.find(
        (ex) =>
          (normCode && ex.code.trim().toUpperCase() === normCode) ||
          ex.abbreviation.trim().toUpperCase() === normAbbr
      );

      if (matched) {
        updateCourseStmt.run(
          c.abbreviation.trim(),
          c.code.trim(),
          c.name.trim(),
          c.instructor.trim() || 'TBA',
          Math.max(1, Math.min(20, Math.round(c.weekly_hours || 3))),
          Math.max(50, Math.min(100, Number(c.target_percentage || 75))),
          [0, 0.5, 1].includes(Number(c.late_weight)) ? Number(c.late_weight) : 1.0,
          matched.id,
          userId
        );
        abbrToId.set(normAbbr, matched.id);
      } else {
        const result = insertCourseStmt.run(
          userId,
          c.abbreviation.trim(),
          c.code.trim(),
          c.name.trim(),
          c.instructor.trim() || 'TBA',
          Math.max(1, Math.min(20, Math.round(c.weekly_hours || 3))),
          Math.max(50, Math.min(100, Number(c.target_percentage || 75))),
          [0, 0.5, 1].includes(Number(c.late_weight)) ? Number(c.late_weight) : 1.0
        );
        abbrToId.set(normAbbr, Number(result.lastInsertRowid));
      }
    }

    const insertSlotStmt = db.prepare(
      `INSERT INTO timetable_slots
       (user_id, course_id, day_of_week, period_start, period_span, start_time, end_time, slot_label, room_label)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    let insertedSlots = 0;
    for (const s of payload.slots) {
      const courseId = abbrToId.get(s.course_abbr.trim().toUpperCase());
      if (!courseId) continue;
      insertSlotStmt.run(
        userId,
        courseId,
        s.day_of_week,
        Math.max(1, Math.min(10, Math.round(s.period_start))),
        Math.max(1, Math.min(6, Math.round(s.period_span || 1))),
        s.start_time.trim(),
        s.end_time.trim(),
        (s.slot_label || s.course_abbr).trim(),
        (s.room_label || '').trim()
      );
      insertedSlots += 1;
    }

    return { courseCount: abbrToId.size, slotCount: insertedSlots };
  });

  return tx();
}

export function seedRecentSampleAttendance(userId: number): number {
  const slots = db
    .prepare(
      `SELECT ts.id, ts.course_id, ts.day_of_week, ts.period_start, ts.period_span,
              ts.start_time, ts.end_time, ts.slot_label, c.abbreviation
       FROM timetable_slots ts
       JOIN courses c ON c.id = ts.course_id
       WHERE ts.user_id = ? AND c.is_active = 1
       ORDER BY ts.period_start ASC`
    )
    .all(userId) as Array<{
    id: number;
    course_id: number;
    day_of_week: string;
    period_start: number;
    period_span: number;
    start_time: string;
    end_time: string;
    slot_label: string;
    abbreviation: string;
  }>;

  if (slots.length === 0) return 0;

  const upsert = db.prepare(
    `INSERT INTO attendance_records
     (user_id, course_id, slot_id, session_date, slot_key, slot_label, start_time, end_time, period_weight, status, note, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, session_date, slot_key) DO NOTHING`
  );

  // Deterministic realistic attendance over the last 14 days (excluding today & Sundays)
  // Leaves 1-2 subjects slightly below 75% (e.g. UHV, EVS) so alerts & recovery calculator are immediately informative
  const today = new Date();
  let inserted = 0;

  const tx = db.transaction(() => {
    for (let offset = 14; offset >= 1; offset--) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - offset);
      const weekday = WEEKDAY_MAP[dt.getDay()];
      if (weekday === 'SUN') continue;

      const iso = formatLocalIsoDate(dt);
      const daySlots = slots.filter((s) => s.day_of_week === weekday);

      for (const s of daySlots) {
        let status: 'present' | 'late' | 'absent' = 'present';
        let note = '';

        // Deterministic pattern that makes some courses strong (85-100%) and 2 courses borderline/below 75%
        const hash = (offset * 7 + s.period_start * 13 + s.course_id * 5) % 10;
        if (s.abbreviation === 'EVS' && offset <= 8) {
          status = 'absent';
          note = 'Missed afternoon seminar';
        } else if (s.abbreviation === 'DMGT' && (offset === 3 || offset === 9 || offset === 12)) {
          status = 'absent';
          note = 'Library prep';
        } else if (s.abbreviation === 'UHV' && (offset === 4 || offset === 11)) {
          status = 'absent';
          note = '';
        } else if (hash === 2 && s.period_span === 1) {
          status = 'absent';
        } else if (hash === 5 && s.period_start === 1) {
          status = 'late';
          note = 'Bus delay';
        }

        const slotKey = `slot_${s.id}`;
        const res = upsert.run(
          userId,
          s.course_id,
          s.id,
          iso,
          slotKey,
          s.slot_label,
          s.start_time,
          s.end_time,
          s.period_span,
          status,
          note
        );
        inserted += res.changes;
      }
    }
  });

  tx();
  return inserted;
}
