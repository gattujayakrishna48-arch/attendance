import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import db from './server/db.ts';
import {
  createSession,
  hashPassword,
  requireAuth,
  revokeSession,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  applyTimetableData,
  CSD_II_BTECH_COURSES,
  CSD_II_BTECH_SLOTS,
  DEFAULT_TERM_META,
  seedRecentSampleAttendance,
  type PresetCourse,
  type PresetSlot,
} from './server/presetTimetable.ts';
import { parseTimetableWithGemini } from './server/geminiTimetable.ts';

const PORT = Number(process.env.PORT) || 3000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_STATUSES = new Set(['present', 'late', 'absent']);
const VALID_DAYS = new Set(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
const ALLOWED_UPLOAD_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_UPLOAD_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Upload a PDF, JPG, PNG, or WebP timetable.'));
    }
  },
});

function csvEscape(value: string | number | null | undefined): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getWorkspacePayload(userId: number) {
  const user = db
    .prepare(
      `SELECT id, full_name, email, semester_label, section_label, department_label, room_label, created_at
       FROM users WHERE id = ?`
    )
    .get(userId);

  const courses = db
    .prepare(
      `SELECT id, abbreviation, code, name, instructor, weekly_hours, target_percentage, late_weight, is_active, created_at
       FROM courses
       WHERE user_id = ?
       ORDER BY is_active DESC, abbreviation ASC`
    )
    .all(userId);

  const slots = db
    .prepare(
      `SELECT ts.id, ts.course_id, ts.day_of_week, ts.period_start, ts.period_span,
              ts.start_time, ts.end_time, ts.slot_label, ts.room_label,
              c.abbreviation AS course_abbreviation, c.code AS course_code, c.name AS course_name
       FROM timetable_slots ts
       JOIN courses c ON c.id = ts.course_id
       WHERE ts.user_id = ?
       ORDER BY CASE ts.day_of_week
         WHEN 'MON' THEN 1 WHEN 'TUE' THEN 2 WHEN 'WED' THEN 3
         WHEN 'THU' THEN 4 WHEN 'FRI' THEN 5 WHEN 'SAT' THEN 6 ELSE 7 END,
         ts.period_start ASC`
    )
    .all(userId);

  const records = db
    .prepare(
      `SELECT ar.id, ar.course_id, ar.slot_id, ar.session_date, ar.slot_key,
              ar.slot_label, ar.start_time, ar.end_time, ar.period_weight,
              ar.status, ar.note, ar.updated_at,
              c.abbreviation AS course_abbreviation, c.code AS course_code, c.name AS course_name
       FROM attendance_records ar
       JOIN courses c ON c.id = ar.course_id
       WHERE ar.user_id = ?
       ORDER BY ar.session_date DESC, ar.start_time ASC, ar.id DESC`
    )
    .all(userId);

  return { user, courses, slots, records };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Ensure malformed JSON request bodies always return clean JSON instead of HTML
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid request format. Please refresh the page and try again.' });
      return;
    }
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: 'Invalid request format. Please refresh the page and try again.' });
      return;
    }
    next(err);
  });

  // --- Health check ---
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // --- Auth routes ---
  app.post('/api/auth/signup', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const fullName = String(body.full_name ?? '').trim().replace(/\s+/g, ' ');
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      const semesterLabel = String(body.semester_label ?? DEFAULT_TERM_META.semester_label).trim().slice(0, 100);
      const sectionLabel = String(body.section_label ?? DEFAULT_TERM_META.section_label).trim().slice(0, 100);

      if (fullName.length < 2 || fullName.length > 100) {
        res.status(400).json({
          error: 'Please enter your full name (2–100 characters).',
          field: 'full_name',
        });
        return;
      }
      if (!EMAIL_RE.test(email) || email.length > 254) {
        res.status(400).json({
          error: 'Please enter a valid email address (for example, name@college.edu).',
          field: 'email',
        });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({
          error: 'Password must be between 6 and 128 characters long.',
          field: 'password',
        });
        return;
      }

      const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
      if (existing) {
        res.status(409).json({
          error: 'An account with this email already exists. Please sign in instead.',
          code: 'EMAIL_EXISTS',
          field: 'email',
        });
        return;
      }

      const { hash, salt } = await hashPassword(password);
      const result = db
        .prepare(
          `INSERT INTO users (full_name, email, semester_label, section_label, department_label, room_label, password_hash, password_salt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          fullName,
          email,
          semesterLabel || DEFAULT_TERM_META.semester_label,
          sectionLabel || DEFAULT_TERM_META.section_label,
          DEFAULT_TERM_META.department_label,
          DEFAULT_TERM_META.room_label,
          hash,
          salt
        );

      const userId = Number(result.lastInsertRowid);
      const token = createSession(userId);
      const workspace = getWorkspacePayload(userId);
      res.status(201).json({ token, ...workspace });
    } catch (err: unknown) {
      if (err instanceof Error && /UNIQUE constraint failed/i.test(err.message)) {
        res.status(409).json({
          error: 'An account with this email already exists. Please sign in instead.',
          code: 'EMAIL_EXISTS',
          field: 'email',
        });
        return;
      }
      console.error('Signup error:', err);
      res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');

      if (!EMAIL_RE.test(email)) {
        res.status(400).json({
          error: 'Please enter a valid email address.',
          field: 'email',
        });
        return;
      }
      if (!password) {
        res.status(400).json({
          error: 'Please enter your password.',
          field: 'password',
        });
        return;
      }

      const userRow = db
        .prepare(`SELECT id, password_hash, password_salt FROM users WHERE email = ?`)
        .get(email) as { id: number; password_hash: string; password_salt: string } | undefined;

      if (!userRow || !(await verifyPassword(password, userRow.password_hash, userRow.password_salt))) {
        res.status(401).json({ error: 'Invalid email or password. Please check your details and try again.' });
        return;
      }

      const token = createSession(userRow.id);
      const workspace = getWorkspacePayload(userRow.id);
      res.json({ token, ...workspace });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.rawToken) {
      revokeSession(req.rawToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const fullName = String(req.body?.full_name ?? req.authUser!.full_name).trim();
    const semesterLabel = String(req.body?.semester_label ?? req.authUser!.semester_label).trim();
    const sectionLabel = String(req.body?.section_label ?? req.authUser!.section_label).trim();
    const departmentLabel = String(
      req.body?.department_label ?? req.authUser!.department_label
    ).trim();
    const roomLabel = String(req.body?.room_label ?? req.authUser!.room_label).trim();

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }

    db.prepare(
      `UPDATE users
       SET full_name = ?, semester_label = ?, section_label = ?, department_label = ?, room_label = ?
       WHERE id = ?`
    ).run(fullName, semesterLabel, sectionLabel, departmentLabel, roomLabel, userId);

    res.json(getWorkspacePayload(userId));
  });

  // --- Workspace bootstrap ---
  app.get('/api/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json(getWorkspacePayload(req.authUser!.id));
  });

  // --- Preset timetable loader (II B.Tech CSD Section-1) ---
  app.post('/api/timetable/load-preset', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const includeSampleHistory = Boolean(req.body?.includeSampleHistory);
    const clearOldHistory = Boolean(req.body?.clearOldHistory);

    const summary = applyTimetableData(userId, {
      termMetadata: DEFAULT_TERM_META,
      courses: CSD_II_BTECH_COURSES,
      slots: CSD_II_BTECH_SLOTS,
      clearOldHistory,
    });

    let seededRecords = 0;
    if (includeSampleHistory) {
      seededRecords = seedRecentSampleAttendance(userId);
    }

    res.json({
      ...getWorkspacePayload(userId),
      summary: { ...summary, seededRecords },
    });
  });

  // --- AI Photo / PDF Timetable Upload & Parse ---
  app.post(
    '/api/timetable/parse',
    requireAuth,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      upload.single('file')(req, res, (err: unknown) => {
        if (err) {
          const message = err instanceof Error ? err.message : 'File upload failed.';
          res.status(400).json({ error: message });
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'Please select a timetable photo (JPG/PNG/WebP) or PDF.' });
        return;
      }

      try {
        const parsed = await parseTimetableWithGemini(req.file.buffer, req.file.mimetype);
        res.json({ parsed });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to analyze timetable file.';
        if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(msg)) {
          res.status(502).json({
            error:
              'The Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
          });
          return;
        }
        if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
          res.status(429).json({
            error:
              'Gemini API quota limit reached. Please try again shortly or upgrade your key in Settings > Secrets.',
          });
          return;
        }
        res.status(422).json({ error: msg });
      }
    }
  );

  // --- Apply reviewed / edited timetable ---
  app.post('/api/timetable/apply', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const rawCourses = Array.isArray(req.body?.courses) ? (req.body.courses as PresetCourse[]) : [];
    const rawSlots = Array.isArray(req.body?.slots) ? (req.body.slots as PresetSlot[]) : [];
    const termMetadata = req.body?.termMetadata ?? {};
    const clearOldHistory = Boolean(req.body?.clearOldHistory);

    if (rawCourses.length === 0) {
      res.status(400).json({ error: 'Add at least one course before applying the timetable.' });
      return;
    }

    const sanitizedCourses: PresetCourse[] = rawCourses
      .map((c) => ({
        abbreviation: String(c.abbreviation || '').trim(),
        code: String(c.code || '').trim(),
        name: String(c.name || c.abbreviation || '').trim(),
        instructor: String(c.instructor || 'TBA').trim() || 'TBA',
        weekly_hours: Math.max(1, Math.min(20, Math.round(Number(c.weekly_hours) || 3))),
        target_percentage: Math.max(50, Math.min(100, Number(c.target_percentage) || 75)),
        late_weight: [0, 0.5, 1].includes(Number(c.late_weight)) ? Number(c.late_weight) : 1.0,
      }))
      .filter((c) => c.abbreviation.length > 0);

    const sanitizedSlots: PresetSlot[] = rawSlots
      .map((s) => ({
        course_abbr: String(s.course_abbr || '').trim(),
        day_of_week: String(s.day_of_week || '').trim().toUpperCase() as PresetSlot['day_of_week'],
        period_start: Math.max(1, Math.min(10, Math.round(Number(s.period_start) || 1))),
        period_span: Math.max(1, Math.min(6, Math.round(Number(s.period_span) || 1))),
        start_time: String(s.start_time || '09:30 AM').trim(),
        end_time: String(s.end_time || '10:20 AM').trim(),
        slot_label: String(s.slot_label || s.course_abbr || '').trim(),
        room_label: String(s.room_label || '').trim(),
      }))
      .filter((s) => s.course_abbr.length > 0 && VALID_DAYS.has(s.day_of_week));

    const summary = applyTimetableData(userId, {
      termMetadata: {
        semester_label: String(termMetadata.semester_label || '').trim(),
        section_label: String(termMetadata.section_label || '').trim(),
        department_label: String(termMetadata.department_label || '').trim(),
        room_label: String(termMetadata.room_label || '').trim(),
      },
      courses: sanitizedCourses,
      slots: sanitizedSlots,
      clearOldHistory,
    });

    res.json({ ...getWorkspacePayload(userId), summary });
  });

  // --- Course CRUD ---
  app.post('/api/courses', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const abbreviation = String(req.body?.abbreviation ?? '').trim();
    const code = String(req.body?.code ?? '').trim();
    const name = String(req.body?.name ?? '').trim();
    const instructor = String(req.body?.instructor ?? 'TBA').trim() || 'TBA';
    const weeklyHours = Math.max(1, Math.min(24, Math.round(Number(req.body?.weekly_hours) || 3)));
    const targetPct = Math.max(50, Math.min(100, Number(req.body?.target_percentage) || 75));
    const lateWeight = [0, 0.5, 1].includes(Number(req.body?.late_weight))
      ? Number(req.body.late_weight)
      : 1.0;

    if (!abbreviation || !name) {
      res.status(400).json({ error: 'Course abbreviation and full name are required.' });
      return;
    }

    db.prepare(
      `INSERT INTO courses (user_id, abbreviation, code, name, instructor, weekly_hours, target_percentage, late_weight, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(userId, abbreviation, code, name, instructor, weeklyHours, targetPct, lateWeight);

    res.status(201).json(getWorkspacePayload(userId));
  });

  app.put('/api/courses/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const courseId = Number(req.params.id);
    if (!Number.isInteger(courseId)) {
      res.status(400).json({ error: 'Invalid course ID.' });
      return;
    }

    const existing = db
      .prepare(`SELECT id FROM courses WHERE id = ? AND user_id = ?`)
      .get(courseId, userId);
    if (!existing) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const abbreviation = String(req.body?.abbreviation ?? '').trim();
    const code = String(req.body?.code ?? '').trim();
    const name = String(req.body?.name ?? '').trim();
    const instructor = String(req.body?.instructor ?? 'TBA').trim() || 'TBA';
    const weeklyHours = Math.max(1, Math.min(24, Math.round(Number(req.body?.weekly_hours) || 3)));
    const targetPct = Math.max(50, Math.min(100, Number(req.body?.target_percentage) || 75));
    const lateWeight = [0, 0.5, 1].includes(Number(req.body?.late_weight))
      ? Number(req.body.late_weight)
      : 1.0;
    const isActive = req.body?.is_active === false || req.body?.is_active === 0 ? 0 : 1;

    if (!abbreviation || !name) {
      res.status(400).json({ error: 'Course abbreviation and full name are required.' });
      return;
    }

    db.prepare(
      `UPDATE courses
       SET abbreviation = ?, code = ?, name = ?, instructor = ?, weekly_hours = ?, target_percentage = ?, late_weight = ?, is_active = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      abbreviation,
      code,
      name,
      instructor,
      weeklyHours,
      targetPct,
      lateWeight,
      isActive,
      courseId,
      userId
    );

    res.json(getWorkspacePayload(userId));
  });

  app.delete('/api/courses/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const courseId = Number(req.params.id);
    if (!Number.isInteger(courseId)) {
      res.status(400).json({ error: 'Invalid course ID.' });
      return;
    }

    const info = db
      .prepare(`DELETE FROM courses WHERE id = ? AND user_id = ?`)
      .run(courseId, userId);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    res.json(getWorkspacePayload(userId));
  });

  // --- Single Timetable Slot CRUD (manual edits anytime) ---
  app.post('/api/slots', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const courseId = Number(req.body?.course_id);
    const dayOfWeek = String(req.body?.day_of_week ?? '').trim().toUpperCase();
    const periodStart = Math.max(1, Math.min(10, Math.round(Number(req.body?.period_start) || 1)));
    const periodSpan = Math.max(1, Math.min(6, Math.round(Number(req.body?.period_span) || 1)));
    const startTime = String(req.body?.start_time ?? '09:30 AM').trim();
    const endTime = String(req.body?.end_time ?? '10:20 AM').trim();
    const slotLabel = String(req.body?.slot_label ?? '').trim();
    const roomLabel = String(req.body?.room_label ?? '').trim();

    if (!VALID_DAYS.has(dayOfWeek)) {
      res.status(400).json({ error: 'Invalid day of week.' });
      return;
    }

    const course = db
      .prepare(`SELECT id, abbreviation FROM courses WHERE id = ? AND user_id = ?`)
      .get(courseId, userId) as { id: number; abbreviation: string } | undefined;
    if (!course) {
      res.status(404).json({ error: 'Selected course not found.' });
      return;
    }

    // Remove overlapping slots on the same day before inserting
    const periodEnd = periodStart + periodSpan - 1;
    db.prepare(
      `DELETE FROM timetable_slots
       WHERE user_id = ? AND day_of_week = ?
         AND period_start <= ?
         AND (period_start + period_span - 1) >= ?`
    ).run(userId, dayOfWeek, periodEnd, periodStart);

    db.prepare(
      `INSERT INTO timetable_slots (user_id, course_id, day_of_week, period_start, period_span, start_time, end_time, slot_label, room_label)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      course.id,
      dayOfWeek,
      periodStart,
      periodSpan,
      startTime,
      endTime,
      slotLabel || course.abbreviation,
      roomLabel
    );

    res.status(201).json(getWorkspacePayload(userId));
  });

  app.put('/api/slots/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const slotId = Number(req.params.id);
    if (!Number.isInteger(slotId)) {
      res.status(400).json({ error: 'Invalid slot ID.' });
      return;
    }

    const existing = db
      .prepare(`SELECT id FROM timetable_slots WHERE id = ? AND user_id = ?`)
      .get(slotId, userId);
    if (!existing) {
      res.status(404).json({ error: 'Timetable slot not found.' });
      return;
    }

    const courseId = Number(req.body?.course_id);
    const dayOfWeek = String(req.body?.day_of_week ?? '').trim().toUpperCase();
    const periodStart = Math.max(1, Math.min(10, Math.round(Number(req.body?.period_start) || 1)));
    const periodSpan = Math.max(1, Math.min(6, Math.round(Number(req.body?.period_span) || 1)));
    const startTime = String(req.body?.start_time ?? '09:30 AM').trim();
    const endTime = String(req.body?.end_time ?? '10:20 AM').trim();
    const slotLabel = String(req.body?.slot_label ?? '').trim();
    const roomLabel = String(req.body?.room_label ?? '').trim();

    if (!VALID_DAYS.has(dayOfWeek)) {
      res.status(400).json({ error: 'Invalid day of week.' });
      return;
    }

    const course = db
      .prepare(`SELECT id, abbreviation FROM courses WHERE id = ? AND user_id = ?`)
      .get(courseId, userId) as { id: number; abbreviation: string } | undefined;
    if (!course) {
      res.status(404).json({ error: 'Selected course not found.' });
      return;
    }

    const periodEnd = periodStart + periodSpan - 1;
    db.prepare(
      `DELETE FROM timetable_slots
       WHERE user_id = ? AND day_of_week = ? AND id != ?
         AND period_start <= ?
         AND (period_start + period_span - 1) >= ?`
    ).run(userId, dayOfWeek, slotId, periodEnd, periodStart);

    db.prepare(
      `UPDATE timetable_slots
       SET course_id = ?, day_of_week = ?, period_start = ?, period_span = ?, start_time = ?, end_time = ?, slot_label = ?, room_label = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      course.id,
      dayOfWeek,
      periodStart,
      periodSpan,
      startTime,
      endTime,
      slotLabel || course.abbreviation,
      roomLabel,
      slotId,
      userId
    );

    res.json(getWorkspacePayload(userId));
  });

  app.delete('/api/slots/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const slotId = Number(req.params.id);
    if (!Number.isInteger(slotId)) {
      res.status(400).json({ error: 'Invalid slot ID.' });
      return;
    }

    db.prepare(`DELETE FROM timetable_slots WHERE id = ? AND user_id = ?`).run(slotId, userId);
    res.json(getWorkspacePayload(userId));
  });

  // --- Attendance Marking & Bulk Daily Actions ---
  app.put('/api/attendance/mark', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const courseId = Number(req.body?.course_id);
    const slotId = req.body?.slot_id ? Number(req.body.slot_id) : null;
    const sessionDate = String(req.body?.session_date ?? '').trim();
    const slotKey = String(req.body?.slot_key ?? '').trim();
    const slotLabel = String(req.body?.slot_label ?? '').trim();
    const startTime = String(req.body?.start_time ?? '').trim();
    const endTime = String(req.body?.end_time ?? '').trim();
    const periodWeight = Math.max(1, Math.min(6, Math.round(Number(req.body?.period_weight) || 1)));
    const status = String(req.body?.status ?? '').trim().toLowerCase();
    const note = String(req.body?.note ?? '').trim().slice(0, 300);

    if (!DATE_RE.test(sessionDate)) {
      res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
      return;
    }
    if (!slotKey) {
      res.status(400).json({ error: 'Slot key is required.' });
      return;
    }
    if (!VALID_STATUSES.has(status)) {
      res.status(400).json({ error: 'Status must be present, late, or absent.' });
      return;
    }

    const course = db
      .prepare(`SELECT id, abbreviation FROM courses WHERE id = ? AND user_id = ?`)
      .get(courseId, userId) as { id: number; abbreviation: string } | undefined;
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    let validSlotId: number | null = null;
    if (slotId && Number.isInteger(slotId)) {
      const slotExists = db
        .prepare(`SELECT id FROM timetable_slots WHERE id = ? AND user_id = ?`)
        .get(slotId, userId);
      if (slotExists) validSlotId = slotId;
    }

    db.prepare(
      `INSERT INTO attendance_records
       (user_id, course_id, slot_id, session_date, slot_key, slot_label, start_time, end_time, period_weight, status, note, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, session_date, slot_key) DO UPDATE SET
         course_id = excluded.course_id,
         slot_id = excluded.slot_id,
         slot_label = excluded.slot_label,
         start_time = excluded.start_time,
         end_time = excluded.end_time,
         period_weight = excluded.period_weight,
         status = excluded.status,
         note = excluded.note,
         updated_at = datetime('now')`
    ).run(
      userId,
      course.id,
      validSlotId,
      sessionDate,
      slotKey,
      slotLabel || course.abbreviation,
      startTime,
      endTime,
      periodWeight,
      status,
      note
    );

    res.json(getWorkspacePayload(userId));
  });

  app.post('/api/attendance/mark-day', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const sessionDate = String(req.body?.session_date ?? '').trim();
    const status = String(req.body?.status ?? 'present').trim().toLowerCase();
    const dayOfWeek = String(req.body?.day_of_week ?? '').trim().toUpperCase();

    if (!DATE_RE.test(sessionDate) || !VALID_STATUSES.has(status) || !VALID_DAYS.has(dayOfWeek)) {
      res.status(400).json({ error: 'Invalid date, weekday, or status.' });
      return;
    }

    const daySlots = db
      .prepare(
        `SELECT id, course_id, period_span, start_time, end_time, slot_label
         FROM timetable_slots
         WHERE user_id = ? AND day_of_week = ?`
      )
      .all(userId, dayOfWeek) as Array<{
      id: number;
      course_id: number;
      period_span: number;
      start_time: string;
      end_time: string;
      slot_label: string;
    }>;

    const upsert = db.prepare(
      `INSERT INTO attendance_records
       (user_id, course_id, slot_id, session_date, slot_key, slot_label, start_time, end_time, period_weight, status, note, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', datetime('now'))
       ON CONFLICT(user_id, session_date, slot_key) DO UPDATE SET
         status = excluded.status,
         updated_at = datetime('now')`
    );

    const tx = db.transaction(() => {
      for (const s of daySlots) {
        upsert.run(
          userId,
          s.course_id,
          s.id,
          sessionDate,
          `slot_${s.id}`,
          s.slot_label,
          s.start_time,
          s.end_time,
          s.period_span,
          status
        );
      }
    });
    tx();

    res.json(getWorkspacePayload(userId));
  });

  app.delete('/api/attendance/by-slot', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const sessionDate = String(req.query.session_date ?? '').trim();
    const slotKey = String(req.query.slot_key ?? '').trim();

    if (!DATE_RE.test(sessionDate) || !slotKey) {
      res.status(400).json({ error: 'Valid session_date and slot_key are required.' });
      return;
    }

    db.prepare(
      `DELETE FROM attendance_records WHERE user_id = ? AND session_date = ? AND slot_key = ?`
    ).run(userId, sessionDate, slotKey);

    res.json(getWorkspacePayload(userId));
  });

  app.delete('/api/attendance/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const recordId = Number(req.params.id);
    if (!Number.isInteger(recordId)) {
      res.status(400).json({ error: 'Invalid record ID.' });
      return;
    }

    db.prepare(`DELETE FROM attendance_records WHERE id = ? AND user_id = ?`).run(recordId, userId);
    res.json(getWorkspacePayload(userId));
  });

  // --- Formula-Safe CSV Exports ---
  app.get('/api/export/summary.csv', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const courses = db
      .prepare(
        `SELECT id, abbreviation, code, name, instructor, weekly_hours, target_percentage, late_weight
         FROM courses WHERE user_id = ? ORDER BY is_active DESC, abbreviation ASC`
      )
      .all(userId) as Array<{
      id: number;
      abbreviation: string;
      code: string;
      name: string;
      instructor: string;
      weekly_hours: number;
      target_percentage: number;
      late_weight: number;
    }>;

    const records = db
      .prepare(
        `SELECT course_id, period_weight, status FROM attendance_records WHERE user_id = ?`
      )
      .all(userId) as Array<{ course_id: number; period_weight: number; status: string }>;

    const header = [
      'Abbreviation',
      'Subject Code',
      'Subject Name',
      'Faculty',
      'Weekly Hours',
      'Target %',
      'Present Periods',
      'Late Periods',
      'Absent Periods',
      'Total Held Periods',
      'Weighted Attended',
      'Attendance %',
      'Status',
    ];

    const lines = [header.map(csvEscape).join(',')];

    for (const c of courses) {
      const cRecs = records.filter((r) => r.course_id === c.id);
      let present = 0;
      let late = 0;
      let absent = 0;
      for (const r of cRecs) {
        if (r.status === 'present') present += r.period_weight;
        else if (r.status === 'late') late += r.period_weight;
        else absent += r.period_weight;
      }
      const held = present + late + absent;
      const weighted = present + late * c.late_weight;
      const pct = held > 0 ? (weighted / held) * 100 : 100;
      const standing = held === 0 ? 'No Classes Logged' : pct >= c.target_percentage ? 'On Track' : 'Below Target';

      lines.push(
        [
          c.abbreviation,
          c.code,
          c.name,
          c.instructor,
          c.weekly_hours,
          c.target_percentage,
          present,
          late,
          absent,
          held,
          weighted.toFixed(1),
          held > 0 ? `${pct.toFixed(1)}%` : '—',
          standing,
        ]
          .map(csvEscape)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cadence-attendance-summary.csv"');
    res.send(lines.join('\r\n'));
  });

  app.get('/api/export/log.csv', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const rows = db
      .prepare(
        `SELECT ar.session_date, ar.start_time, ar.end_time, c.abbreviation, c.code, c.name,
                ar.slot_label, ar.period_weight, ar.status, ar.note
         FROM attendance_records ar
         JOIN courses c ON c.id = ar.course_id
         WHERE ar.user_id = ?
         ORDER BY ar.session_date DESC, ar.start_time ASC`
      )
      .all(userId) as Array<{
      session_date: string;
      start_time: string;
      end_time: string;
      abbreviation: string;
      code: string;
      name: string;
      slot_label: string;
      period_weight: number;
      status: string;
      note: string;
    }>;

    const header = [
      'Date',
      'Start Time',
      'End Time',
      'Abbreviation',
      'Subject Code',
      'Subject Name',
      'Session Label',
      'Period Hours',
      'Status',
      'Note',
    ];

    const lines = [header.map(csvEscape).join(',')];
    for (const r of rows) {
      lines.push(
        [
          r.session_date,
          r.start_time,
          r.end_time,
          r.abbreviation,
          r.code,
          r.name,
          r.slot_label,
          r.period_weight,
          r.status.toUpperCase(),
          r.note,
        ]
          .map(csvEscape)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cadence-attendance-log.csv"');
    res.send(lines.join('\r\n'));
  });

  // --- Unknown API route fallback (always JSON, never SPA HTML) ---
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // --- Frontend Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence Attendance Tracker running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
