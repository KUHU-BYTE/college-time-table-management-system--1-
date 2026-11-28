import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import {
  Classroom,
  Course,
  Faculty,
  Section,
  Semester,
  Subject,
  TimetableEntry,
} from '../types';
import { Pagination } from '../components/Pagination';
import { exportCsv, exportTimetablePdf } from '../utils/exportUtils';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIME_SLOTS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
];

export const TimetableManagement: React.FC = () => {
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [facultyList, setFacultyList] = useState<Faculty[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters & view mode
  const [viewMode, setViewMode] = useState<'table' | 'weekly'>('table');
  const [search, setSearch] = useState('');
  const [filterCourse, setFilterCourse] = useState('');
  const [filterSemester, setFilterSemester] = useState('');
  const [filterSection, setFilterSection] = useState('');
  const [filterDay, setFilterDay] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Manual Entry Modal
  const [manualOpen, setManualOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formState, setFormState] = useState({
    course_id: '',
    semester_id: '',
    section_id: '',
    day_of_week: 'Monday',
    subject_id: '',
    faculty_id: '',
    classroom_id: '',
    start_time: '09:00',
    end_time: '10:00',
  });
  const [conflictList, setConflictList] = useState<string[]>([]);
  const [savingManual, setSavingManual] = useState(false);

  // Auto-Generate Modal
  const [autoOpen, setAutoOpen] = useState(false);
  const [autoForm, setAutoForm] = useState({
    course_id: '',
    semester_id: '',
    section_id: '',
    working_days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    day_start_time: '09:00',
    day_end_time: '16:00',
    break_start_time: '12:00',
    break_end_time: '13:00',
    clear_existing: true,
  });
  const [autoResult, setAutoResult] = useState<{
    message: string;
    unscheduled: { subject_code: string; subject_name: string; remaining: number; reason: string }[];
  } | null>(null);
  const [generating, setGenerating] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ttRes, acadRes, subRes, facRes, roomRes] = await Promise.all([
        api.get<TimetableEntry[]>('/timetable'),
        api.get<{ courses: Course[]; semesters: Semester[]; sections: Section[] }>('/academics'),
        api.get<Subject[]>('/subjects'),
        api.get<Faculty[]>('/faculty'),
        api.get<Classroom[]>('/classrooms'),
      ]);
      setEntries(ttRes.data);
      setCourses(acadRes.data.courses);
      setSemesters(acadRes.data.semesters);
      setSections(acadRes.data.sections);
      setSubjects(subRes.data);
      setFacultyList(facRes.data);
      setClassrooms(roomRes.data);
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to load timetable data.') });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (filterCourse && String(e.course_id) !== filterCourse) return false;
      if (filterSemester && String(e.semester_id) !== filterSemester) return false;
      if (filterSection && String(e.section_id) !== filterSection) return false;
      if (filterDay && e.day_of_week !== filterDay) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${e.subject_name} ${e.subject_code} ${e.faculty_name} ${e.room_number} ${e.course_code} ${e.section_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, filterCourse, filterSemester, filterSection, filterDay, search]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const pagedEntries = filteredEntries.slice((page - 1) * pageSize, page * pageSize);

  const openNewManual = () => {
    setEditingId(null);
    const defaultCourse = courses[0]?.id ? String(courses[0].id) : '';
    const defaultSem = semesters.find((s) => String(s.course_id) === defaultCourse)?.id;
    const defaultSec = sections.find((s) => String(s.semester_id) === String(defaultSem))?.id;
    const defaultSub = subjects.find((s) => String(s.semester_id) === String(defaultSem));
    setFormState({
      course_id: defaultCourse,
      semester_id: defaultSem ? String(defaultSem) : '',
      section_id: defaultSec ? String(defaultSec) : '',
      day_of_week: 'Monday',
      subject_id: defaultSub ? String(defaultSub.id) : '',
      faculty_id: defaultSub?.assigned_faculty_id ? String(defaultSub.assigned_faculty_id) : facultyList[0]?.id ? String(facultyList[0].id) : '',
      classroom_id: classrooms[0]?.id ? String(classrooms[0].id) : '',
      start_time: '09:00',
      end_time: '10:00',
    });
    setConflictList([]);
    setManualOpen(true);
  };

  const openEditManual = (entry: TimetableEntry) => {
    setEditingId(entry.id);
    setFormState({
      course_id: String(entry.course_id),
      semester_id: String(entry.semester_id),
      section_id: String(entry.section_id),
      day_of_week: entry.day_of_week,
      subject_id: String(entry.subject_id),
      faculty_id: String(entry.faculty_id),
      classroom_id: String(entry.classroom_id),
      start_time: entry.start_time,
      end_time: entry.end_time,
    });
    setConflictList([]);
    setManualOpen(true);
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setConflictList([]);
    setSavingManual(true);
    try {
      const payload = {
        course_id: Number(formState.course_id),
        semester_id: Number(formState.semester_id),
        section_id: Number(formState.section_id),
        day_of_week: formState.day_of_week,
        subject_id: Number(formState.subject_id),
        faculty_id: Number(formState.faculty_id),
        classroom_id: Number(formState.classroom_id),
        start_time: formState.start_time,
        end_time: formState.end_time,
      };
      if (editingId) {
        await api.put(`/timetable/${editingId}`, payload);
        setFeedback({ type: 'success', text: 'Timetable entry updated without conflicts.' });
      } else {
        await api.post('/timetable', payload);
        setFeedback({ type: 'success', text: 'New timetable lecture saved without conflicts.' });
      }
      setManualOpen(false);
      await loadAll();
    } catch (err: unknown) {
      const msg = extractErrorMessage(err, 'Failed to save timetable slot.');
      setConflictList([msg]);
    } finally {
      setSavingManual(false);
    }
  };

  const handleDeleteEntry = async (id: number) => {
    try {
      await api.delete(`/timetable/${id}`);
      setFeedback({ type: 'success', text: 'Timetable entry deleted.' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to delete entry.') });
    }
  };

  const openAutoGenerator = () => {
    const defaultCourse = courses[0]?.id ? String(courses[0].id) : '';
    const defaultSem = semesters.find((s) => String(s.course_id) === defaultCourse)?.id;
    const defaultSec = sections.find((s) => String(s.semester_id) === String(defaultSem))?.id;
    setAutoForm((prev) => ({
      ...prev,
      course_id: defaultCourse,
      semester_id: defaultSem ? String(defaultSem) : '',
      section_id: defaultSec ? String(defaultSec) : '',
    }));
    setAutoResult(null);
    setAutoOpen(true);
  };

  const handleAutoGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setAutoResult(null);
    try {
      const res = await api.post<{
        success: boolean;
        createdCount: number;
        message: string;
        unscheduled: { subject_code: string; subject_name: string; remaining: number; reason: string }[];
      }>('/timetable/auto-generate', {
        ...autoForm,
        course_id: Number(autoForm.course_id),
        semester_id: Number(autoForm.semester_id),
        section_id: Number(autoForm.section_id),
      });
      setAutoResult({
        message: res.data.message,
        unscheduled: res.data.unscheduled || [],
      });
      setFeedback({ type: 'success', text: res.data.message });
      await loadAll();
    } catch (err) {
      setAutoResult({
        message: extractErrorMessage(err, 'Auto-generation could not place lectures.'),
        unscheduled: [],
      });
    } finally {
      setGenerating(false);
    }
  };

  const toggleAutoDay = (day: string) => {
    setAutoForm((prev) => {
      const exists = prev.working_days.includes(day);
      const next = exists ? prev.working_days.filter((d) => d !== day) : [...prev.working_days, day];
      return { ...prev, working_days: next };
    });
  };

  const modalSemesters = semesters.filter((s) => String(s.course_id) === formState.course_id);
  const modalSections = sections.filter((s) => String(s.semester_id) === formState.semester_id);
  const modalSubjects = subjects.filter(
    (s) => String(s.course_id) === formState.course_id && String(s.semester_id) === formState.semester_id
  );

  const autoSemesters = semesters.filter((s) => String(s.course_id) === autoForm.course_id);
  const autoSections = sections.filter((s) => String(s.semester_id) === autoForm.semester_id);

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Timetable Management</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Create manual lecture slots with real-time conflict prevention or run the automatic constraint scheduler.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openAutoGenerator}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F1E36] hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-300" />
            <span>Auto Generate Timetable</span>
          </button>
          <button
            type="button"
            onClick={openNewManual}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Timetable Entry</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportTimetablePdf(
                'College Weekly Timetable',
                `${filteredEntries.length} Scheduled Lectures`,
                filteredEntries,
                'college_timetable.pdf'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportCsv(
                'college_timetable.csv',
                ['Day', 'Start', 'End', 'Course', 'Semester', 'Section', 'Subject', 'Faculty', 'Room'],
                filteredEntries.map((e) => [
                  e.day_of_week,
                  e.start_time,
                  e.end_time,
                  e.course_code,
                  e.semester_name,
                  e.section_name,
                  `${e.subject_code} - ${e.subject_name}`,
                  e.faculty_name,
                  e.room_number,
                ])
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="p-1 hover:opacity-70">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search, Filters & View Switch */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search subject, faculty, room, or course..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Table View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'weekly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Weekly Grid
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            value={filterCourse}
            onChange={(e) => {
              setFilterCourse(e.target.value);
              setFilterSemester('');
              setFilterSection('');
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.course_code} · {c.course_name}
              </option>
            ))}
          </select>

          <select
            value={filterSemester}
            onChange={(e) => {
              setFilterSemester(e.target.value);
              setFilterSection('');
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="">All Semesters</option>
            {semesters
              .filter((s) => !filterCourse || String(s.course_id) === filterCourse)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.course_code} · {s.semester_name}
                </option>
              ))}
          </select>

          <select
            value={filterSection}
            onChange={(e) => {
              setFilterSection(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="">All Sections</option>
            {sections
              .filter((s) => !filterSemester || String(s.semester_id) === filterSemester)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.course_code} {s.semester_name} · {s.section_name}
                </option>
              ))}
          </select>

          <select
            value={filterDay}
            onChange={(e) => {
              setFilterDay(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="">All Days</option>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Content: Table View or Weekly Matrix */}
      {loading ? (
        <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />
      ) : viewMode === 'table' ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Day & Time</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Faculty</th>
                  <th className="py-3 px-4">Classroom</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pagedEntries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No timetable entries match your filters.
                    </td>
                  </tr>
                ) : (
                  pagedEntries.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{row.day_of_week}</p>
                        <p className="font-mono text-slate-500 tabular-nums">
                          {row.start_time} – {row.end_time}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <span className="font-semibold text-slate-900">{row.course_code}</span> ·{' '}
                        {row.semester_name} · {row.section_name}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{row.subject_name}</p>
                        <p className="font-mono text-slate-500">
                          {row.subject_code} · {row.subject_type}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{row.faculty_name}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {row.room_number} <span className="font-sans text-slate-400">({row.building})</span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditManual(row)}
                          className="p-1.5 text-slate-500 hover:text-blue-700 rounded-md hover:bg-blue-50"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(row.id)}
                          className="p-1.5 text-slate-500 hover:text-red-600 rounded-md hover:bg-red-50 ml-1"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={filteredEntries.length}
            onPageChange={setPage}
          />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto p-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 min-w-[900px]">
            {DAYS.slice(0, 5).map((day) => {
              const dayRows = filteredEntries.filter((e) => e.day_of_week === day);
              return (
                <div key={day} className="border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                  <div className="bg-[#0F1E36] text-white px-3.5 py-2.5 flex items-center justify-between">
                    <span className="text-xs font-bold">{day}</span>
                    <span className="text-[11px] text-blue-200 tabular-nums">{dayRows.length} slots</span>
                  </div>
                  <div className="p-2.5 space-y-2.5 flex-1 bg-slate-50/50">
                    {dayRows.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6">No classes</p>
                    ) : (
                      dayRows.map((slot) => (
                        <div
                          key={slot.id}
                          className="bg-white rounded-lg border border-slate-200 p-3 space-y-1 hover:border-blue-300 transition-colors"
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono text-blue-700 font-semibold tabular-nums">
                            <span>
                              {slot.start_time} – {slot.end_time}
                            </span>
                            <span>{slot.room_number}</span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 leading-snug">
                            {slot.subject_code} · {slot.subject_name}
                          </p>
                          <p className="text-[11px] text-slate-600">{slot.faculty_name}</p>
                          <p className="text-[11px] text-slate-400">
                            {slot.course_code} · {slot.section_name}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Manual Create / Edit Modal */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 shadow-xl my-8">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-blue-700" />
                <h3 className="text-lg font-bold text-slate-900">
                  {editingId ? 'Edit Timetable Slot' : 'Manual Timetable Entry'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {conflictList.length > 0 && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 space-y-1">
                {conflictList.map((c, idx) => (
                  <p key={idx} className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{c}</span>
                  </p>
                ))}
              </div>
            )}

            <form onSubmit={handleSaveManual} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                  <select
                    value={formState.course_id}
                    onChange={(e) => {
                      const cid = e.target.value;
                      const firstSem = semesters.find((s) => String(s.course_id) === cid);
                      const firstSec = sections.find((s) => String(s.semester_id) === String(firstSem?.id));
                      setFormState((p) => ({
                        ...p,
                        course_id: cid,
                        semester_id: firstSem ? String(firstSem.id) : '',
                        section_id: firstSec ? String(firstSec.id) : '',
                        subject_id: '',
                      }));
                    }}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="">Select Course</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.course_code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    value={formState.semester_id}
                    onChange={(e) => {
                      const sid = e.target.value;
                      const firstSec = sections.find((s) => String(s.semester_id) === sid);
                      setFormState((p) => ({
                        ...p,
                        semester_id: sid,
                        section_id: firstSec ? String(firstSec.id) : '',
                      }));
                    }}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="">Select Semester</option>
                    {modalSemesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.semester_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
                  <select
                    value={formState.section_id}
                    onChange={(e) => setFormState((p) => ({ ...p, section_id: e.target.value }))}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="">Select Section</option>
                    {modalSections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.section_name} (Cap {s.strength})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                  <select
                    value={formState.subject_id}
                    onChange={(e) => {
                      const subId = e.target.value;
                      const matched = subjects.find((s) => String(s.id) === subId);
                      setFormState((p) => ({
                        ...p,
                        subject_id: subId,
                        faculty_id: matched?.assigned_faculty_id
                          ? String(matched.assigned_faculty_id)
                          : p.faculty_id,
                      }));
                    }}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="">Select Subject</option>
                    {(modalSubjects.length > 0 ? modalSubjects : subjects).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.subject_code} · {s.subject_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Faculty</label>
                  <select
                    value={formState.faculty_id}
                    onChange={(e) => setFormState((p) => ({ ...p, faculty_id: e.target.value }))}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="">Select Faculty</option>
                    {facultyList.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.full_name} ({f.department})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Classroom</label>
                  <select
                    value={formState.classroom_id}
                    onChange={(e) => setFormState((p) => ({ ...p, classroom_id: e.target.value }))}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="">Select Classroom</option>
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.room_number} · {c.classroom_type} (Cap {c.capacity})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Day</label>
                  <select
                    value={formState.day_of_week}
                    onChange={(e) => setFormState((p) => ({ ...p, day_of_week: e.target.value }))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Start</label>
                    <select
                      value={formState.start_time}
                      onChange={(e) => setFormState((p) => ({ ...p, start_time: e.target.value }))}
                      className="w-full px-2 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                    >
                      {TIME_SLOTS.slice(0, -1).map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">End</label>
                    <select
                      value={formState.end_time}
                      onChange={(e) => setFormState((p) => ({ ...p, end_time: e.target.value }))}
                      className="w-full px-2 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                    >
                      {TIME_SLOTS.slice(1).map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setManualOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
                >
                  {savingManual ? 'Validating & Saving...' : 'Save Timetable'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Automatic Timetable Generator Modal */}
      {autoOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 shadow-xl my-8">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-700" />
                <h3 className="text-lg font-bold text-slate-900">Automatic Timetable Generator</h3>
              </div>
              <button
                type="button"
                onClick={() => setAutoOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Evaluates subject weekly lecture counts, assigned faculty, faculty availability matrices, room capacities, lab preferences, and break timings to build a conflict-free weekly schedule from database records.
            </p>

            {autoResult && (
              <div className="mb-4 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                <p className="font-semibold text-slate-900">{autoResult.message}</p>
                {autoResult.unscheduled.length > 0 && (
                  <ul className="list-disc pl-4 text-amber-800 space-y-1">
                    {autoResult.unscheduled.map((u) => (
                      <li key={u.subject_code}>
                        {u.subject_code} ({u.subject_name}): {u.remaining} lecture(s) unscheduled — {u.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <form onSubmit={handleAutoGenerate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                  <select
                    value={autoForm.course_id}
                    onChange={(e) => {
                      const cid = e.target.value;
                      const firstSem = semesters.find((s) => String(s.course_id) === cid);
                      const firstSec = sections.find((s) => String(s.semester_id) === String(firstSem?.id));
                      setAutoForm((p) => ({
                        ...p,
                        course_id: cid,
                        semester_id: firstSem ? String(firstSem.id) : '',
                        section_id: firstSec ? String(firstSec.id) : '',
                      }));
                    }}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="">Select Course</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.course_code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    value={autoForm.semester_id}
                    onChange={(e) => {
                      const sid = e.target.value;
                      const firstSec = sections.find((s) => String(s.semester_id) === sid);
                      setAutoForm((p) => ({
                        ...p,
                        semester_id: sid,
                        section_id: firstSec ? String(firstSec.id) : '',
                      }));
                    }}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="">Select Semester</option>
                    {autoSemesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.semester_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
                  <select
                    value={autoForm.section_id}
                    onChange={(e) => setAutoForm((p) => ({ ...p, section_id: e.target.value }))}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="">Select Section</option>
                    {autoSections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.section_name} (Strength {s.strength})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Working Days</label>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS.map((day) => {
                    const active = autoForm.working_days.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleAutoDay(day)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {day.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Day Start</label>
                  <input
                    type="time"
                    value={autoForm.day_start_time}
                    onChange={(e) => setAutoForm((p) => ({ ...p, day_start_time: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Day End</label>
                  <input
                    type="time"
                    value={autoForm.day_end_time}
                    onChange={(e) => setAutoForm((p) => ({ ...p, day_end_time: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Break Start</label>
                  <input
                    type="time"
                    value={autoForm.break_start_time}
                    onChange={(e) => setAutoForm((p) => ({ ...p, break_start_time: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Break End</label>
                  <input
                    type="time"
                    value={autoForm.break_end_time}
                    onChange={(e) => setAutoForm((p) => ({ ...p, break_end_time: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={autoForm.clear_existing}
                  onChange={(e) => setAutoForm((p) => ({ ...p, clear_existing: e.target.checked }))}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Replace existing timetable entries for this section before generating</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAutoOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={generating}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
                >
                  {generating ? 'Running Scheduler...' : 'Run Auto-Generation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
