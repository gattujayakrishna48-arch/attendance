export type AttendanceStatus = 'present' | 'late' | 'absent';
export type DayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';
export type ViewTab = 'overview' | 'timetable' | 'calendar' | 'calculator' | 'courses' | 'reports';

export interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  semester_label: string;
  section_label: string;
  department_label: string;
  room_label: string;
  created_at: string;
}

export interface Course {
  id: number;
  abbreviation: string;
  code: string;
  name: string;
  instructor: string;
  weekly_hours: number;
  target_percentage: number;
  late_weight: number;
  is_active: number;
  created_at: string;
}

export interface TimetableSlot {
  id: number;
  course_id: number;
  day_of_week: DayOfWeek;
  period_start: number;
  period_span: number;
  start_time: string;
  end_time: string;
  slot_label: string;
  room_label: string;
  course_abbreviation: string;
  course_code: string;
  course_name: string;
}

export interface AttendanceRecord {
  id: number;
  course_id: number;
  slot_id: number | null;
  session_date: string;
  slot_key: string;
  slot_label: string;
  start_time: string;
  end_time: string;
  period_weight: number;
  status: AttendanceStatus;
  note: string;
  updated_at: string;
  course_abbreviation: string;
  course_code: string;
  course_name: string;
}

export interface WorkspaceData {
  user: UserProfile;
  courses: Course[];
  slots: TimetableSlot[];
  records: AttendanceRecord[];
}

export interface CourseStats {
  course: Course;
  presentPeriods: number;
  latePeriods: number;
  absentPeriods: number;
  totalHeld: number;
  weightedAttended: number;
  percentage: number;
  target: number;
  standing: 'empty' | 'on_track' | 'borderline' | 'at_risk';
  safeMisses: number;
  recoveryNeeded: number;
}

export interface ParsedCourseDraft {
  abbreviation: string;
  code: string;
  name: string;
  instructor: string;
  weekly_hours: number;
  target_percentage: number;
  late_weight: number;
}

export interface ParsedSlotDraft {
  course_abbr: string;
  day_of_week: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';
  period_start: number;
  period_span: number;
  start_time: string;
  end_time: string;
  slot_label: string;
  room_label: string;
}

export interface ParsedTimetable {
  termMetadata: {
    semester_label: string;
    section_label: string;
    department_label: string;
    room_label: string;
  };
  courses: ParsedCourseDraft[];
  slots: ParsedSlotDraft[];
  notes: string;
}
