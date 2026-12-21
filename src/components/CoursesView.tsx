import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import type { Course, UserProfile } from '../types';

interface CoursesViewProps {
  user: UserProfile;
  courses: Course[];
  onCreateCourse: (body: {
    abbreviation: string;
    code: string;
    name: string;
    instructor: string;
    weekly_hours: number;
    target_percentage: number;
    late_weight: number;
  }) => Promise<void>;
  onUpdateCourse: (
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
  ) => Promise<void>;
  onDeleteCourse: (courseId: number) => Promise<void>;
  onUpdateProfile: (body: {
    full_name: string;
    semester_label: string;
    section_label: string;
    department_label: string;
    room_label: string;
  }) => Promise<void>;
}

export default function CoursesView({
  user,
  courses,
  onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
  onUpdateProfile,
}: CoursesViewProps) {
  const [showArchived, setShowArchived] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Course modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [abbr, setAbbr] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [instructor, setInstructor] = useState('');
  const [weeklyHours, setWeeklyHours] = useState(4);
  const [targetPct, setTargetPct] = useState(75);
  const [lateWeight, setLateWeight] = useState(1.0);
  const [isActive, setIsActive] = useState(true);
  const [savingCourse, setSavingCourse] = useState(false);

  // Profile / Term settings state
  const [profileName, setProfileName] = useState(user.full_name);
  const [profileSemester, setProfileSemester] = useState(user.semester_label);
  const [profileSection, setProfileSection] = useState(user.section_label);
  const [profileDept, setProfileDept] = useState(user.department_label);
  const [profileRoom, setProfileRoom] = useState(user.room_label);
  const [savingProfile, setSavingProfile] = useState(false);

  const visibleCourses = useMemo(() => {
    return showArchived ? courses : courses.filter((c) => c.is_active === 1);
  }, [courses, showArchived]);

  function openNewModal() {
    setEditingCourse(null);
    setAbbr('');
    setCode('');
    setName('');
    setInstructor('');
    setWeeklyHours(4);
    setTargetPct(75);
    setLateWeight(1.0);
    setIsActive(true);
    setModalOpen(true);
  }

  function openEditModal(course: Course) {
    setEditingCourse(course);
    setAbbr(course.abbreviation);
    setCode(course.code);
    setName(course.name);
    setInstructor(course.instructor);
    setWeeklyHours(course.weekly_hours);
    setTargetPct(course.target_percentage);
    setLateWeight(course.late_weight);
    setIsActive(course.is_active === 1);
    setModalOpen(true);
  }

  async function handleSubmitCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!abbr.trim() || !name.trim()) return;
    setSavingCourse(true);
    try {
      if (editingCourse) {
        await onUpdateCourse(editingCourse.id, {
          abbreviation: abbr.trim(),
          code: code.trim(),
          name: name.trim(),
          instructor: instructor.trim() || 'TBA',
          weekly_hours: weeklyHours,
          target_percentage: targetPct,
          late_weight: lateWeight,
          is_active: isActive,
        });
      } else {
        await onCreateCourse({
          abbreviation: abbr.trim(),
          code: code.trim(),
          name: name.trim(),
          instructor: instructor.trim() || 'TBA',
          weekly_hours: weeklyHours,
          target_percentage: targetPct,
          late_weight: lateWeight,
        });
      }
      setModalOpen(false);
    } finally {
      setSavingCourse(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onUpdateProfile({
        full_name: profileName.trim(),
        semester_label: profileSemester.trim(),
        section_label: profileSection.trim(),
        department_label: profileDept.trim(),
        room_label: profileRoom.trim(),
      });
    } finally {
      setSavingProfile(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Course Roster Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Enrolled Subjects &amp; Policy Roster
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize attendance target percentages, faculty names, and late-credit rules per subject
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-600"
              />
              <span>Show archived</span>
            </label>
            <button
              type="button"
              onClick={openNewModal}
              className="px-3.5 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Subject</span>
            </button>
          </div>
        </div>

        {visibleCourses.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-slate-500">
            No subjects found. Add a subject or upload a timetable to populate your roster.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Subject</th>
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Faculty</th>
                  <th className="py-3 px-4 font-semibold text-right">Hrs/Wk</th>
                  <th className="py-3 px-4 font-semibold text-right">Target</th>
                  <th className="py-3 px-4 font-semibold text-right">Late Credit</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleCourses.map((c) => (
                  <tr
                    key={c.id}
                    className={`hover:bg-slate-50/70 ${c.is_active === 0 ? 'opacity-60' : ''}`}
                  >
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900">{c.abbreviation}</span>
                      <span className="text-slate-600"> · {c.name}</span>
                      {c.is_active === 0 && (
                        <span className="ml-2 text-[11px] text-slate-400">(Archived)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                      {c.code || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{c.instructor}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-700">
                      {c.weekly_hours}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-slate-900">
                      {c.target_percentage}%
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-600">
                      {c.late_weight === 1 ? '1.0x' : c.late_weight === 0.5 ? '0.5x' : '0.0x'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {confirmDeleteId === c.id ? (
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteCourse(c.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[11px] text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 rounded cursor-pointer"
                            title="Edit subject"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(c.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                            title="Delete subject"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* Academic Profile & Term Metadata */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Academic Term &amp; Profile Details
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Displayed on your timetable header and printable semester attendance transcripts
        </p>

        <form onSubmit={handleSaveProfile} className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Student Name
            </label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Class / Section
            </label>
            <input
              type="text"
              value={profileSection}
              onChange={(e) => setProfileSection(e.target.value)}
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Department
            </label>
            <input
              type="text"
              value={profileDept}
              onChange={(e) => setProfileDept(e.target.value)}
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Semester Label
            </label>
            <input
              type="text"
              value={profileSemester}
              onChange={(e) => setProfileSemester(e.target.value)}
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Default Room No
            </label>
            <input
              type="text"
              value={profileRoom}
              onChange={(e) => setProfileRoom(e.target.value)}
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="h-9 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {savingProfile ? 'Saving...' : 'Save Term Details'}
            </button>
          </div>
        </form>
      </section>

      {/* Add / Edit Course Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingCourse ? 'Edit subject' : 'Add subject'}
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingCourse ? `Edit Subject — ${editingCourse.abbreviation}` : 'Add New Subject'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCourse} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Abbreviation *
                  </label>
                  <input
                    type="text"
                    required
                    value={abbr}
                    onChange={(e) => setAbbr(e.target.value)}
                    placeholder="e.g. DMGT"
                    className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Subject Code
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. 23ABS9913"
                    className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Full Subject Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Discrete Mathematics & Graph Theory"
                  className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Faculty / Instructor
                </label>
                <input
                  type="text"
                  value={instructor}
                  onChange={(e) => setInstructor(e.target.value)}
                  placeholder="e.g. Dr. S. Jilani Begum"
                  className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Weekly Hours
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={weeklyHours}
                    onChange={(e) => setWeeklyHours(Number(e.target.value))}
                    className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Target %
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={targetPct}
                    onChange={(e) => setTargetPct(Number(e.target.value))}
                    className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Late Credit
                  </label>
                  <select
                    value={lateWeight}
                    onChange={(e) => setLateWeight(Number(e.target.value))}
                    className="w-full h-9 px-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                  >
                    <option value={1}>1.0 (Full)</option>
                    <option value={0.5}>0.5 (Half)</option>
                    <option value={0}>0.0 (Absent)</option>
                  </select>
                </div>
              </div>

              {editingCourse && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600"
                  />
                  <span>Active in current semester</span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCourse}
                  className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg cursor-pointer"
                >
                  {savingCourse ? 'Saving...' : editingCourse ? 'Update Subject' : 'Create Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
