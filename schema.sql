-- Cadence Student Attendance & Timetable Tracker
-- Relational SQLite Schema (initialized on server startup)

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  semester_label TEXT NOT NULL DEFAULT '2026-27 Odd Semester',
  section_label TEXT NOT NULL DEFAULT 'II B.Tech I Sem (Section-1)',
  department_label TEXT NOT NULL DEFAULT 'Department of CSD',
  room_label TEXT NOT NULL DEFAULT 'A409',
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  abbreviation TEXT NOT NULL,
  code TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  instructor TEXT NOT NULL DEFAULT 'TBA',
  weekly_hours INTEGER NOT NULL DEFAULT 3,
  target_percentage REAL NOT NULL DEFAULT 75.0,
  late_weight REAL NOT NULL DEFAULT 1.0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_courses_user_id ON courses(user_id);

CREATE TABLE IF NOT EXISTS timetable_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  course_id INTEGER NOT NULL,
  day_of_week TEXT NOT NULL CHECK (day_of_week IN ('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN')),
  period_start INTEGER NOT NULL CHECK (period_start >= 1 AND period_start <= 10),
  period_span INTEGER NOT NULL DEFAULT 1 CHECK (period_span >= 1 AND period_span <= 6),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  slot_label TEXT NOT NULL DEFAULT '',
  room_label TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_timetable_slots_user_day
  ON timetable_slots(user_id, day_of_week, period_start);

CREATE TABLE IF NOT EXISTS attendance_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  course_id INTEGER NOT NULL,
  slot_id INTEGER,
  session_date TEXT NOT NULL,
  slot_key TEXT NOT NULL,
  slot_label TEXT NOT NULL DEFAULT '',
  start_time TEXT NOT NULL DEFAULT '',
  end_time TEXT NOT NULL DEFAULT '',
  period_weight INTEGER NOT NULL DEFAULT 1 CHECK (period_weight >= 1 AND period_weight <= 6),
  status TEXT NOT NULL CHECK (status IN ('present', 'late', 'absent')),
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  FOREIGN KEY (slot_id) REFERENCES timetable_slots(id) ON DELETE SET NULL,
  UNIQUE (user_id, session_date, slot_key)
);

CREATE INDEX IF NOT EXISTS idx_attendance_user_date
  ON attendance_records(user_id, session_date);

CREATE INDEX IF NOT EXISTS idx_attendance_user_course
  ON attendance_records(user_id, course_id);
