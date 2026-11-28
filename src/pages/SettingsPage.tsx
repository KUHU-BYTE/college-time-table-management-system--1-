import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Course, NoticeItem, Semester } from '../types';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [settings, setSettings] = useState<Record<string, string>>({
    college_name: 'St. Xavier Institute of Technology',
    academic_year: '2026-2027',
    working_days: 'Monday,Tuesday,Wednesday,Thursday,Friday',
    day_start_time: '09:00',
    day_end_time: '16:00',
    break_start_time: '12:00',
    break_end_time: '13:00',
  });
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);

  const [newNotice, setNewNotice] = useState({ title: '', message: '', target_role: 'ALL' });
  const [publishingNotice, setPublishingNotice] = useState(false);
  const [newCourse, setNewCourse] = useState({ course_code: '', course_name: '', department: '' });
  const [newSection, setNewSection] = useState({ course_id: '', semester_id: '', section_name: '', strength: '60' });
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAll = async () => {
    try {
      const [setRes, notRes, acadRes] = await Promise.all([
        api.get<Record<string, string>>('/settings'),
        api.get<NoticeItem[]>('/notices'),
        api.get<{ courses: Course[]; semesters: Semester[] }>('/academics'),
      ]);
      setSettings((prev) => ({ ...prev, ...setRes.data }));
      setNotices(notRes.data);
      setCourses(acadRes.data.courses);
      setSemesters(acadRes.data.semesters);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/settings', settings);
      setFeedback({ type: 'success', text: 'Institution scheduling settings saved.' });
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to save settings.') });
    }
  };

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newNotice.title.trim();
    const message = newNotice.message.trim();
    if (!title || !message) {
      setFeedback({ type: 'error', text: 'Notice title and message are required.' });
      return;
    }

    setPublishingNotice(true);
    try {
      await api.post('/notices', {
        title,
        message,
        target_role: newNotice.target_role,
      });
      setNewNotice({ title: '', message: '', target_role: 'ALL' });
      setFeedback({ type: 'success', text: 'Notice published and notifications sent.' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to publish notice.') });
    } finally {
      setPublishingNotice(false);
    }
  };

  const handleDeleteNotice = async (id: number) => {
    await api.delete(`/notices/${id}`);
    await loadAll();
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/academics/courses', newCourse);
      setNewCourse({ course_code: '', course_name: '', department: '' });
      setFeedback({ type: 'success', text: 'Course added.' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to add course.') });
    }
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/academics/sections', {
        course_id: Number(newSection.course_id),
        semester_id: Number(newSection.semester_id),
        section_name: newSection.section_name,
        strength: Number(newSection.strength),
      });
      setNewSection({ course_id: '', semester_id: '', section_name: '', strength: '60' });
      setFeedback({ type: 'success', text: 'Section added.' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to add section.') });
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-xl font-bold text-slate-900">Settings & Notices</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          {isAdmin
            ? 'Configure college scheduling parameters, academic sections, and broadcast notices.'
            : 'View institution scheduling hours and campus notices.'}
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <AlertCircle className="w-4 h-4" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Institution Scheduling Settings */}
      <form onSubmit={handleSaveSettings} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Academic Calendar & Timings</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Institution Name</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={settings.college_name || ''}
              onChange={(e) => setSettings({ ...settings, college_name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Academic Year</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={settings.academic_year || ''}
              onChange={(e) => setSettings({ ...settings, academic_year: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Day Start / End</label>
            <div className="flex gap-2">
              <input
                type="time"
                disabled={!isAdmin}
                value={settings.day_start_time || '09:00'}
                onChange={(e) => setSettings({ ...settings, day_start_time: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono disabled:bg-slate-50"
              />
              <input
                type="time"
                disabled={!isAdmin}
                value={settings.day_end_time || '16:00'}
                onChange={(e) => setSettings({ ...settings, day_end_time: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono disabled:bg-slate-50"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Break Start / End</label>
            <div className="flex gap-2">
              <input
                type="time"
                disabled={!isAdmin}
                value={settings.break_start_time || '12:00'}
                onChange={(e) => setSettings({ ...settings, break_start_time: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono disabled:bg-slate-50"
              />
              <input
                type="time"
                disabled={!isAdmin}
                value={settings.break_end_time || '13:00'}
                onChange={(e) => setSettings({ ...settings, break_end_time: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono disabled:bg-slate-50"
              />
            </div>
          </div>
        </div>
        {isAdmin && (
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            Save Scheduling Settings
          </button>
        )}
      </form>

      {/* Admin Quick Course & Section Management */}
      {isAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form onSubmit={handleAddCourse} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Add New Course</h3>
            <input
              type="text"
              required
              placeholder="Course Code (e.g. MCA)"
              value={newCourse.course_code}
              onChange={(e) => setNewCourse({ ...newCourse, course_code: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
            />
            <input
              type="text"
              required
              placeholder="Course Name"
              value={newCourse.course_name}
              onChange={(e) => setNewCourse({ ...newCourse, course_name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
            <input
              type="text"
              required
              placeholder="Department"
              value={newCourse.department}
              onChange={(e) => setNewCourse({ ...newCourse, department: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 text-white font-semibold rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Course</span>
            </button>
          </form>

          <form onSubmit={handleAddSection} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Add New Section</h3>
            <select
              required
              value={newSection.course_id}
              onChange={(e) => setNewSection({ ...newSection, course_id: e.target.value, semester_id: '' })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            >
              <option value="">Select Course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.course_code} · {c.course_name}
                </option>
              ))}
            </select>
            <select
              required
              value={newSection.semester_id}
              onChange={(e) => setNewSection({ ...newSection, semester_id: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            >
              <option value="">Select Semester</option>
              {semesters
                .filter((s) => String(s.course_id) === newSection.course_id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.semester_name}
                  </option>
                ))}
            </select>
            <div className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Section Name (e.g. Section C)"
                value={newSection.section_name}
                onChange={(e) => setNewSection({ ...newSection, section_name: e.target.value })}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300"
              />
              <input
                type="number"
                min={10}
                max={200}
                required
                value={newSection.strength}
                onChange={(e) => setNewSection({ ...newSection, strength: e.target.value })}
                className="w-24 px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 text-white font-semibold rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Section</span>
            </button>
          </form>
        </div>
      )}

      {/* Notices Management */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900">College Notices</h3>
        {isAdmin && (
          <form onSubmit={handlePublishNotice} className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs pb-4 border-b border-slate-100">
            <input
              type="text"
              required
              placeholder="Notice Title"
              value={newNotice.title}
              onChange={(e) => setNewNotice({ ...newNotice, title: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300"
            />
            <input
              type="text"
              required
              placeholder="Notice message..."
              value={newNotice.message}
              onChange={(e) => setNewNotice({ ...newNotice, message: e.target.value })}
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300"
            />
            <div className="flex gap-2">
              <select
                value={newNotice.target_role}
                onChange={(e) => setNewNotice({ ...newNotice, target_role: e.target.value })}
                className="px-2.5 py-2 rounded-lg border border-slate-300"
              >
                <option value="ALL">All</option>
                <option value="FACULTY">Faculty</option>
                <option value="STUDENT">Student</option>
              </select>
              <button
                type="submit"
                disabled={publishingNotice}
                className="px-3.5 py-2 bg-blue-700 text-white font-semibold rounded-lg whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
              >
                {publishingNotice ? 'Publishing...' : 'Publish'}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100 text-xs">
          {notices.map((n) => (
            <div key={n.id} className="py-3 flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-slate-900">
                  {n.title}{' '}
                  <span className="font-mono text-[11px] text-blue-700 font-normal ml-2">
                    ({n.target_role})
                  </span>
                </p>
                <p className="text-slate-600 mt-0.5">{n.message}</p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleDeleteNotice(n.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
