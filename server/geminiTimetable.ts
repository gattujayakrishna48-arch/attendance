import crypto from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';
import type { PresetCourse, PresetSlot } from './presetTimetable.ts';

export interface ParsedTimetableResult {
  termMetadata: {
    semester_label: string;
    section_label: string;
    department_label: string;
    room_label: string;
  };
  courses: PresetCourse[];
  slots: PresetSlot[];
  notes: string;
}

const VALID_DAYS = new Set(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']);

// Content-hash cache so 100 classmates uploading the identical class timetable PDF
// share the parsed structure instantly without redundant upstream calls
const MAX_CACHE_ENTRIES = 32;
const parsedCache = new Map<string, ParsedTimetableResult>();
const inFlightParses = new Map<string, Promise<ParsedTimetableResult>>();

// Bounded concurrency queue for distinct simultaneous uploads
const MAX_CONCURRENT_GEMINI_CALLS = 6;
let activeGeminiCalls = 0;
const waitQueue: Array<() => void> = [];

async function withConcurrencySlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeGeminiCalls >= MAX_CONCURRENT_GEMINI_CALLS) {
    await new Promise<void>((resolve) => waitQueue.push(resolve));
  }
  activeGeminiCalls += 1;
  try {
    return await fn();
  } finally {
    activeGeminiCalls -= 1;
    const next = waitQueue.shift();
    if (next) next();
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callGeminiWithRetry(
  fileBuffer: Buffer,
  mimeType: string
): Promise<ParsedTimetableResult> {
  const ai = getGeminiClient();
  const base64Data = fileBuffer.toString('base64');

  const promptText = `You are an expert academic schedule parser. Carefully inspect this uploaded college/school class timetable image or PDF (note: the page may be rotated 90 degrees or photographed at an angle—orient and read it accurately).

Extract:
1. termMetadata: semester_label (e.g. "2026-27 Odd Semester"), section_label (e.g. "II B.Tech I Semester (Section-1)"), department_label (e.g. "Department of CSD"), room_label (e.g. "A409").
2. courses: Every unique subject/lab listed in the subject legend table or timetable grid. Provide:
   - abbreviation: crisp short key (e.g. "DMGT", "IDS", "DS LAB", "PP(SC)")
   - code: official subject code if shown (e.g. "23ABS9913"), otherwise ""
   - name: full subject name
   - instructor: faculty name if shown, otherwise "TBA"
   - weekly_hours: total periods per week (integer)
3. slots: Every scheduled class or lab across MON, TUE, WED, THU, FRI, SAT.
   - Skip LUNCH or BREAK columns completely.
   - If a lab spans multiple consecutive periods (e.g. periods 2, 3, 4 merged), output ONE slot with period_start: 2, period_span: 3, start_time of period 2, and end_time of period 4.
   - Map every slot's course_abbr to an EXACT abbreviation present in the courses array (for example, if the grid says "IDS LAB (D LAB)" and the legend says "DS LAB", set course_abbr to "DS LAB" and slot_label to "IDS LAB (D LAB)").
   - Use standard readable time strings like "09:30 AM", "10:20 AM", "01:50 PM".
   - day_of_week MUST be one of: MON, TUE, WED, THU, FRI, SAT.
4. notes: One brief sentence summarizing what was extracted or any ambiguous cells the student should double-check.`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              termMetadata: {
                type: Type.OBJECT,
                properties: {
                  semester_label: { type: Type.STRING },
                  section_label: { type: Type.STRING },
                  department_label: { type: Type.STRING },
                  room_label: { type: Type.STRING },
                },
                required: ['semester_label', 'section_label', 'department_label', 'room_label'],
              },
              courses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    abbreviation: { type: Type.STRING },
                    code: { type: Type.STRING },
                    name: { type: Type.STRING },
                    instructor: { type: Type.STRING },
                    weekly_hours: { type: Type.INTEGER },
                  },
                  required: ['abbreviation', 'code', 'name', 'instructor', 'weekly_hours'],
                },
              },
              slots: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    course_abbr: { type: Type.STRING },
                    day_of_week: { type: Type.STRING },
                    period_start: { type: Type.INTEGER },
                    period_span: { type: Type.INTEGER },
                    start_time: { type: Type.STRING },
                    end_time: { type: Type.STRING },
                    slot_label: { type: Type.STRING },
                    room_label: { type: Type.STRING },
                  },
                  required: [
                    'course_abbr',
                    'day_of_week',
                    'period_start',
                    'period_span',
                    'start_time',
                    'end_time',
                    'slot_label',
                    'room_label',
                  ],
                },
              },
              notes: { type: Type.STRING },
            },
            required: ['termMetadata', 'courses', 'slots', 'notes'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Could not extract timetable data from the uploaded file.');
      }

      const parsed = JSON.parse(rawText) as {
        termMetadata?: Partial<ParsedTimetableResult['termMetadata']>;
        courses?: Array<Partial<PresetCourse>>;
        slots?: Array<Partial<PresetSlot>>;
        notes?: string;
      };

      const courses: PresetCourse[] = [];
      const seenAbbr = new Set<string>();

      for (const c of parsed.courses ?? []) {
        const abbr = String(c.abbreviation || '').trim();
        const name = String(c.name || abbr).trim();
        if (!abbr) continue;
        const key = abbr.toUpperCase();
        if (seenAbbr.has(key)) continue;
        seenAbbr.add(key);

        courses.push({
          abbreviation: abbr,
          code: String(c.code || '').trim(),
          name,
          instructor: String(c.instructor || 'TBA').trim() || 'TBA',
          weekly_hours: Math.max(1, Math.min(20, Number(c.weekly_hours) || 3)),
          target_percentage: 75,
          late_weight: 1.0,
        });
      }

      const slots: PresetSlot[] = [];
      for (const s of parsed.slots ?? []) {
        const rawDay = String(s.day_of_week || '').trim().toUpperCase().slice(0, 3);
        if (!VALID_DAYS.has(rawDay)) continue;

        let courseAbbr = String(s.course_abbr || s.slot_label || '').trim();
        if (!courseAbbr) continue;

        if (!seenAbbr.has(courseAbbr.toUpperCase())) {
          const fuzzy = courses.find(
            (c) =>
              courseAbbr.toUpperCase().includes(c.abbreviation.toUpperCase()) ||
              c.abbreviation.toUpperCase().includes(courseAbbr.toUpperCase())
          );
          if (fuzzy) {
            courseAbbr = fuzzy.abbreviation;
          } else {
            seenAbbr.add(courseAbbr.toUpperCase());
            courses.push({
              abbreviation: courseAbbr,
              code: '',
              name: courseAbbr,
              instructor: 'TBA',
              weekly_hours: Math.max(1, Number(s.period_span) || 1),
              target_percentage: 75,
              late_weight: 1.0,
            });
          }
        } else {
          const canonical = courses.find(
            (c) => c.abbreviation.toUpperCase() === courseAbbr.toUpperCase()
          );
          if (canonical) courseAbbr = canonical.abbreviation;
        }

        slots.push({
          course_abbr: courseAbbr,
          day_of_week: rawDay as PresetSlot['day_of_week'],
          period_start: Math.max(1, Math.min(10, Math.round(Number(s.period_start) || 1))),
          period_span: Math.max(1, Math.min(6, Math.round(Number(s.period_span) || 1))),
          start_time: String(s.start_time || '09:30 AM').trim(),
          end_time: String(s.end_time || '10:20 AM').trim(),
          slot_label: String(s.slot_label || courseAbbr).trim(),
          room_label: String(s.room_label || parsed.termMetadata?.room_label || '').trim(),
        });
      }

      if (courses.length === 0 || slots.length === 0) {
        throw new Error(
          'No timetable courses or schedule periods were detected. Please upload a clearer photo or PDF of your timetable.'
        );
      }

      return {
        termMetadata: {
          semester_label: String(parsed.termMetadata?.semester_label || 'Current Semester').trim(),
          section_label: String(parsed.termMetadata?.section_label || 'Student Timetable').trim(),
          department_label: String(parsed.termMetadata?.department_label || '').trim(),
          room_label: String(parsed.termMetadata?.room_label || '').trim(),
        },
        courses,
        slots,
        notes: String(
          parsed.notes ||
            `Extracted ${courses.length} subjects and ${slots.length} weekly schedule blocks.`
        ).trim(),
      };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : '';
      const retryable = /503|500|429|UNAVAILABLE|RESOURCE_EXHAUSTED|timeout/i.test(msg);
      if (!retryable || attempt === 2) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

export async function parseTimetableWithGemini(
  fileBuffer: Buffer,
  mimeType: string
): Promise<ParsedTimetableResult> {
  const hash = crypto
    .createHash('sha256')
    .update(mimeType)
    .update(fileBuffer)
    .digest('hex');

  const cached = parsedCache.get(hash);
  if (cached) {
    return structuredClone(cached);
  }

  const existingFlight = inFlightParses.get(hash);
  if (existingFlight) {
    const sharedResult = await existingFlight;
    return structuredClone(sharedResult);
  }

  const task = withConcurrencySlot(() => callGeminiWithRetry(fileBuffer, mimeType))
    .then((result) => {
      if (parsedCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = parsedCache.keys().next().value;
        if (oldestKey) parsedCache.delete(oldestKey);
      }
      parsedCache.set(hash, result);
      return result;
    })
    .finally(() => {
      inFlightParses.delete(hash);
    });

  inFlightParses.set(hash, task);
  const result = await task;
  return structuredClone(result);
}
