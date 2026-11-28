import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { Course, Faculty, Semester, Subject } from '../types';
import { Pagination } from '../components/Pagination';

export const SubjectManagement: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [facultyList, setFacultyList] = useState<Faculty[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    subject_code: '',
    subject_name: '',
    course_id: '',
    semester_id: '',
    department: 'Computer Science',
    weekly_lectures: '3',
    duration_minutes: '60',
    subject_type: 'Theory' as 'Theory' | 'Lab' | 'Tutorial',
    assigned_faculty_id: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [subRes, acadRes, facRes] = await Promise.all([
        api.get<Subject[]>('/subjects', { params: search ? { search } : {} }),
        api.get<{ courses: Course[]; semesters: Semester[] }>('/academics'),
        api.get<Faculty[]>('/faculty'),
      ]);
      setSubjects(subRes.data);
      setCourses(acadRes.data.courses);
      setSemesters(acadRes.data.semesters);
      setFacultyList(facRes.data);
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to load subjects.') });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNew = useCallback(() => {
    setEditingId(null);
    const defaultCourse = courses[0]?.id ? String(courses[0].id) : '';
    const defaultSem = semesters.find((s) => String(s.course_id) === defaultCourse)?.id;
    setForm({
      subject_code: '',
      subject_name: '',
      course_id: defaultCourse,
      semester_id: defaultSem ? String(defaultSem) : '',
      department: courses[0]?.department || 'Computer Science',
      weekly_lectures: '3',
      duration_minutes: '60',
      subject_type: 'Theory',
      assigned_faculty_id: facultyList[0]?.id ? String(facultyList[0].id) : '',
    });
    setModalOpen(true);
  }, [courses, semesters, facultyList]);

  useEffect(() => {
    if (searchParams.get('new') === '1' && courses.length > 0) {
      openNew();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openNew, courses.length]);

  const openEdit = (sub: Subject) => {
    setEditingId(sub.id);
    setForm({
      subject_code: sub.subject_code,
      subject_name: sub.subject_name,
      course_id: String(sub.course_id),
      semester_id: String(sub.semester_id),
      department: sub.department,
      weekly_lectures: String(sub.weekly_lectures),
      duration_minutes: String(sub.duration_minutes),
      subject_type: sub.subject_type,
      assigned_faculty_id: sub.assigned_faculty_id ? String(sub.assigned_faculty_id) : '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        course_id: Number(form.course_id),
        semester_id: Number(form.semester_id),
        weekly_lectures: Number(form.weekly_lectures),
        duration_minutes: Number(form.duration_minutes),
        assigned_faculty_id: form.assigned_faculty_id ? Number(form.assigned_faculty_id) : null,
      };
      if (editingId) {
        await api.put(`/subjects/${editingId}`, payload);
        setFeedback({ type: 'success', text: 'Subject updated successfully.' });
      } else {
        await api.post('/subjects', payload);
        setFeedback({ type: 'success', text: 'Subject added successfully.' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to save subject.') });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/subjects/${id}`);
      setFeedback({ type: 'success', text: 'Subject deleted.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to delete subject.') });
    }
  };

  const modalSemesters = semesters.filter((s) => String(s.course_id) === form.course_id);
  const totalPages = Math.max(1, Math.ceil(subjects.length / pageSize));
  const paged = subjects.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Subject Management</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Define course subjects, weekly lecture requirements, duration, and primary faculty coordinators.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Subject</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search subjects by code, name, or department..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Subject Name</th>
                <th className="py-3 px-4">Course & Semester</th>
                <th className="py-3 px-4">Weekly Load</th>
                <th className="py-3 px-4">Assigned Faculty</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Loading subjects...
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No subjects found.
                  </td>
                </tr>
              ) : (
                paged.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-blue-700">{sub.subject_code}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{sub.subject_name}</p>
                      <p className="text-slate-500">
                        {sub.department} · {sub.subject_type}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {sub.course_code} · {sub.semester_name}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {sub.weekly_lectures} / wk · {sub.duration_minutes}m
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {sub.faculty_name || <span className="text-amber-600">Unassigned</span>}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(sub)}
                        className="p-1.5 text-slate-500 hover:text-blue-700 rounded-md hover:bg-blue-50"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(sub.id)}
                        className="p-1.5 text-slate-500 hover:text-red-600 rounded-md hover:bg-red-50 ml-1"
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
          totalItems={subjects.length}
          onPageChange={setPage}
        />
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-xl my-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Subject' : 'Add New Subject'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Code</label>
                  <input
                    type="text"
                    required
                    value={form.subject_code}
                    onChange={(e) => setForm({ ...form, subject_code: e.target.value })}
                    placeholder="CS401"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Name</label>
                  <input
                    type="text"
                    required
                    value={form.subject_name}
                    onChange={(e) => setForm({ ...form, subject_name: e.target.value })}
                    placeholder="Machine Learning"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                  <select
                    required
                    value={form.course_id}
                    onChange={(e) => {
                      const cid = e.target.value;
                      const matchedCourse = courses.find((c) => String(c.id) === cid);
                      const firstSem = semesters.find((s) => String(s.course_id) === cid);
                      setForm({
                        ...form,
                        course_id: cid,
                        semester_id: firstSem ? String(firstSem.id) : '',
                        department: matchedCourse?.department || form.department,
                      });
                    }}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.course_code} · {c.course_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    required
                    value={form.semester_id}
                    onChange={(e) => setForm({ ...form, semester_id: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    {modalSemesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.semester_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                  <select
                    value={form.subject_type}
                    onChange={(e) =>
                      setForm({ ...form, subject_type: e.target.value as 'Theory' | 'Lab' | 'Tutorial' })
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="Theory">Theory</option>
                    <option value="Lab">Lab</option>
                    <option value="Tutorial">Tutorial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lectures / Week</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    required
                    value={form.weekly_lectures}
                    onChange={(e) => setForm({ ...form, weekly_lectures: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (mins)</label>
                  <input
                    type="number"
                    min={30}
                    max={180}
                    step={15}
                    required
                    value={form.duration_minutes}
                    onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    required
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Faculty</label>
                  <select
                    value={form.assigned_faculty_id}
                    onChange={(e) => setForm({ ...form, assigned_faculty_id: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="">Unassigned</option>
                    {facultyList.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Save Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
