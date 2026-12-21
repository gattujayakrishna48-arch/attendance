import type { AttendanceStatus, DayOfWeek, ParsedTimetable, WorkspaceData } from './types';

export class ApiError extends Error {
  status: number;
  code?: string;
  field?: string;
  constructor(message: string, status: number, code?: string, field?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch {
    throw new ApiError('Unable to reach the server. Please check your connection and try again.', 0);
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      const looksLikeHtml = /<!doctype|<html|<head|<body/i.test(text);
      data = {
        error: looksLikeHtml
          ? res.status >= 500
            ? 'The server is temporarily unavailable. Please try again in a moment.'
            : `Unable to complete the request (error ${res.status}). Please refresh and try again.`
          : text.trim().slice(0, 200) || 'Unexpected server response.',
      };
    }
  }

  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status}).`,
      res.status,
      typeof data.code === 'string' ? data.code : undefined,
      typeof data.field === 'string' ? data.field : undefined
    );
  }
  return data as T;
}

export const api = {
  signup(body: {
    full_name: string;
    email: string;
    password: string;
    semester_label?: string;
    section_label?: string;
  }) {
    return requestJson<WorkspaceData & { token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  login(body: { email: string; password: string }) {
    return requestJson<WorkspaceData & { token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  logout(token: string) {
    return requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, token);
  },

  getWorkspace(token: string) {
    return requestJson<WorkspaceData>('/api/workspace', {}, token);
  },

  updateProfile(
    token: string,
    body: {
      full_name: string;
      semester_label: string;
      section_label: string;
      department_label: string;
      room_label: string;
    }
  ) {
    return requestJson<WorkspaceData>(
      '/api/auth/profile',
      { method: 'PATCH', body: JSON.stringify(body) },
      token
    );
  },

  loadPresetTimetable(
    token: string,
    options: { includeSampleHistory?: boolean; clearOldHistory?: boolean }
  ) {
    return requestJson<WorkspaceData & { summary: { courseCount: number; slotCount: number; seededRecords: number } }>(
      '/api/timetable/load-preset',
      { method: 'POST', body: JSON.stringify(options) },
      token
    );
  },

  parseTimetableFile(token: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return requestJson<{ parsed: ParsedTimetable }>(
      '/api/timetable/parse',
      { method: 'POST', body: formData },
      token
    );
  },

  applyParsedTimetable(
    token: string,
    payload: {
      termMetadata: ParsedTimetable['termMetadata'];
      courses: ParsedTimetable['courses'];
      slots: ParsedTimetable['slots'];
      clearOldHistory: boolean;
    }
  ) {
    return requestJson<WorkspaceData & { summary: { courseCount: number; slotCount: number } }>(
      '/api/timetable/apply',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  createCourse(
    token: string,
    body: {
      abbreviation: string;
      code: string;
      name: string;
      instructor: string;
      weekly_hours: number;
      target_percentage: number;
      late_weight: number;
    }
  ) {
    return requestJson<WorkspaceData>(
      '/api/courses',
      { method: 'POST', body: JSON.stringify(body) },
      token
    );
  },

  updateCourse(
    token: string,
    courseId: number,
    body: {
      abbreviation: string;
      code: string;
      name: string;
      instructor: string;
      weekly_hours: number;
      target_percentage: number;
      late_weight: number;
      is_active: boolean;
    }
  ) {
    return requestJson<WorkspaceData>(
      `/api/courses/${courseId}`,
      { method: 'PUT', body: JSON.stringify(body) },
      token
    );
  },

  deleteCourse(token: string, courseId: number) {
    return requestJson<WorkspaceData>(`/api/courses/${courseId}`, { method: 'DELETE' }, token);
  },

  createSlot(
    token: string,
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
  ) {
    return requestJson<WorkspaceData>(
      '/api/slots',
      { method: 'POST', body: JSON.stringify(body) },
      token
    );
  },

  updateSlot(
    token: string,
    slotId: number,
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
  ) {
    return requestJson<WorkspaceData>(
      `/api/slots/${slotId}`,
      { method: 'PUT', body: JSON.stringify(body) },
      token
    );
  },

  deleteSlot(token: string, slotId: number) {
    return requestJson<WorkspaceData>(`/api/slots/${slotId}`, { method: 'DELETE' }, token);
  },

  markAttendance(
    token: string,
    body: {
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
    }
  ) {
    return requestJson<WorkspaceData>(
      '/api/attendance/mark',
      { method: 'PUT', body: JSON.stringify(body) },
      token
    );
  },

  markWholeDay(
    token: string,
    body: { session_date: string; day_of_week: DayOfWeek; status: AttendanceStatus }
  ) {
    return requestJson<WorkspaceData>(
      '/api/attendance/mark-day',
      { method: 'POST', body: JSON.stringify(body) },
      token
    );
  },

  clearSlotAttendance(token: string, sessionDate: string, slotKey: string) {
    const params = new URLSearchParams({ session_date: sessionDate, slot_key: slotKey });
    return requestJson<WorkspaceData>(
      `/api/attendance/by-slot?${params.toString()}`,
      { method: 'DELETE' },
      token
    );
  },

  deleteAttendanceRecord(token: string, recordId: number) {
    return requestJson<WorkspaceData>(`/api/attendance/${recordId}`, { method: 'DELETE' }, token);
  },

  async downloadCsv(token: string, type: 'summary' | 'log') {
    const url = type === 'summary' ? '/api/export/summary.csv' : '/api/export/log.csv';
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new ApiError('Failed to export CSV file.', res.status);
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download =
      type === 'summary' ? 'cadence-attendance-summary.csv' : 'cadence-attendance-log.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  },
};
