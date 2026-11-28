import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { Course, Section, Semester, Student } from '../types';
import { Pagination } from '../components/Pagination';

export const StudentManagement: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    student_code: '',
    enrollment_number: '',
    full_name: '',
    email: '',
    contact_number: '',
    course_id: '',
    semester_id: '',
    section_id: '',
    password: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, acadRes] = await Promise.all([
        api.get<Student[]>('/students', { params: search ? { search } : {} }),
        api.get<{ courses: Course[]; semesters: Semester[]; sections: Section[] }>('/academics'),
      ]);
      setStudents(stuRes.data);
      setCourses(acadRes.data.courses);
      setSemesters(acadRes.data.semesters);
      setSections(acadRes.data.sections);
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to load students.') });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNew = () => {
    setEditingId(null);
    const defaultCourse = courses[0]?.id ? String(courses[0].id) : '';
    const defaultSem = semesters.find((s) => String(s.course_id) === defaultCourse)?.id;
    const defaultSec = sections.find((s) => String(s.semester_id) === String(defaultSem))?.id;
    setForm({
      student_code: `STU-2026-${Math.floor(100 + Math.random() * 899)}`,
      enrollment_number: `EN2026${Math.floor(1000 + Math.random() * 8999)}`,
      full_name: '',
      email: '',
      contact_number: '',
      course_id: defaultCourse,
      semester_id: defaultSem ? String(defaultSem) : '',
      section_id: defaultSec ? String(defaultSec) : '',
      password: '',
    });
    setModalOpen(true);
  };

  const openEdit = (stu: Student) => {
    setEditingId(stu.id);
    setForm({
      student_code: stu.student_code,
      enrollment_number: stu.enrollment_number,
      full_name: stu.full_name,
      email: stu.email,
      contact_number: stu.contact_number,
      course_id: String(stu.course_id),
      semester_id: String(stu.semester_id),
      section_id: String(stu.section_id),
      password: '',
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
        section_id: Number(form.section_id),
      };
      if (editingId) {
        await api.put(`/students/${editingId}`, payload);
        setFeedback({ type: 'success', text: 'Student details updated.' });
      } else {
        await api.post('/students', payload);
        setFeedback({ type: 'success', text: 'Student added successfully.' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to save student.') });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/students/${id}`);
      setFeedback({ type: 'success', text: 'Student removed.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to delete student.') });
    }
  };

  const modalSemesters = semesters.filter((s) => String(s.course_id) === form.course_id);
  const modalSections = sections.filter((s) => String(s.semester_id) === form.semester_id);
  const totalPages = Math.max(1, Math.ceil(students.length / pageSize));
  const paged = students.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Student Management</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Register students, assign courses, semesters, and sections, and provision Student Portal logins.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Student</span>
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
              placeholder="Search student by name, ID, enrollment no, or email..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Student ID</th>
                <th className="py-3 px-4">Enrollment</th>
                <th className="py-3 px-4">Full Name</th>
                <th className="py-3 px-4">Course & Section</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Portal Login</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Loading students...
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No student records found.
                  </td>
                </tr>
              ) : (
                paged.map((stu) => (
                  <tr key={stu.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-blue-700">{stu.student_code}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">{stu.enrollment_number}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{stu.full_name}</td>
                    <td className="py-3 px-4 text-slate-700">
                      {stu.course_code} · {stu.semester_name} · {stu.section_name}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-slate-800">{stu.email}</p>
                      <p className="text-slate-500 font-mono">{stu.contact_number}</p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {stu.user_id ? (
                        <span className="font-semibold text-emerald-700">Active</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEdit(stu)}
                          className="font-semibold text-amber-700 hover:text-amber-800 underline"
                        >
                          Set Password
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(stu)}
                        className="p-1.5 text-slate-500 hover:text-blue-700 rounded-md hover:bg-blue-50"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(stu.id)}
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
          totalItems={students.length}
          onPageChange={setPage}
        />
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-xl my-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Student' : 'Add Student'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Student ID</label>
                  <input
                    type="text"
                    required
                    value={form.student_code}
                    onChange={(e) => setForm({ ...form, student_code: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Enrollment Number</label>
                  <input
                    type="text"
                    required
                    value={form.enrollment_number}
                    onChange={(e) => setForm({ ...form, enrollment_number: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Number</label>
                  <input
                    type="text"
                    required
                    value={form.contact_number}
                    onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                  <select
                    required
                    value={form.course_id}
                    onChange={(e) => {
                      const cid = e.target.value;
                      const firstSem = semesters.find((s) => String(s.course_id) === cid);
                      const firstSec = sections.find((s) => String(s.semester_id) === String(firstSem?.id));
                      setForm({
                        ...form,
                        course_id: cid,
                        semester_id: firstSem ? String(firstSem.id) : '',
                        section_id: firstSec ? String(firstSec.id) : '',
                      });
                    }}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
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
                    required
                    value={form.semester_id}
                    onChange={(e) => {
                      const sid = e.target.value;
                      const firstSec = sections.find((s) => String(s.semester_id) === sid);
                      setForm({
                        ...form,
                        semester_id: sid,
                        section_id: firstSec ? String(firstSec.id) : '',
                      });
                    }}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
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
                    required
                    value={form.section_id}
                    onChange={(e) => setForm({ ...form, section_id: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    {modalSections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.section_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Student Portal Password {editingId ? '(optional)' : '(min. 6 chars for login access)'}
                </label>
                <input
                  type="password"
                  minLength={editingId ? undefined : 6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Set student login password"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                />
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
                  Save Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
