import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Edit2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { Faculty, Subject } from '../types';
import { Pagination } from '../components/Pagination';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const SLOTS = [
  ['09:00', '10:00'],
  ['10:00', '11:00'],
  ['11:00', '12:00'],
  ['13:00', '14:00'],
  ['14:00', '15:00'],
  ['15:00', '16:00'],
];

export const FacultyManagement: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    faculty_code: '',
    full_name: '',
    department: 'Computer Science',
    email: '',
    contact_number: '',
    designation: 'Assistant Professor',
    password: '',
    subject_ids: [] as number[],
  });

  // Availability Modal
  const [availFaculty, setAvailFaculty] = useState<Faculty | null>(null);
  const [availGrid, setAvailGrid] = useState<Record<string, boolean>>({});
  const [savingAvail, setSavingAvail] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [facRes, subRes] = await Promise.all([
        api.get<Faculty[]>('/faculty', { params: search ? { search } : {} }),
        api.get<Subject[]>('/subjects'),
      ]);
      setFaculty(facRes.data);
      setSubjects(subRes.data);
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to load faculty list.') });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNew = useCallback(() => {
    setEditingId(null);
    setForm({
      faculty_code: `FAC-${Math.floor(110 + Math.random() * 880)}`,
      full_name: '',
      department: 'Computer Science',
      email: '',
      contact_number: '',
      designation: 'Assistant Professor',
      password: '',
      subject_ids: [],
    });
    setModalOpen(true);
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNew();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openNew]);

  const openEdit = (fac: Faculty) => {
    setEditingId(fac.id);
    setForm({
      faculty_code: fac.faculty_code,
      full_name: fac.full_name,
      department: fac.department,
      email: fac.email,
      contact_number: fac.contact_number,
      designation: fac.designation || 'Assistant Professor',
      password: '',
      subject_ids: fac.assigned_subjects?.map((s) => s.subject_id) || [],
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/faculty/${editingId}`, form);
        setFeedback({ type: 'success', text: 'Faculty details updated.' });
      } else {
        await api.post('/faculty', form);
        setFeedback({ type: 'success', text: 'Faculty member added.' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to save faculty.') });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/faculty/${id}`);
      setFeedback({ type: 'success', text: 'Faculty member removed.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to delete faculty.') });
    }
  };

  const openAvailabilityModal = (fac: Faculty) => {
    setAvailFaculty(fac);
    const map: Record<string, boolean> = {};
    for (const d of DAYS) {
      for (const [s] of SLOTS) {
        const found = fac.availability?.find((a) => a.day_of_week === d && a.start_time === s);
        map[`${d}|${s}`] = found ? Number(found.is_available) === 1 : true;
      }
    }
    setAvailGrid(map);
  };

  const handleSaveAvailability = async () => {
    if (!availFaculty) return;
    setSavingAvail(true);
    try {
      const slotsPayload: { day_of_week: string; start_time: string; end_time: string; is_available: boolean }[] = [];
      for (const d of DAYS) {
        for (const [s, e] of SLOTS) {
          slotsPayload.push({
            day_of_week: d,
            start_time: s,
            end_time: e,
            is_available: availGrid[`${d}|${s}`] !== false,
          });
        }
      }
      await api.put(`/faculty/${availFaculty.id}/availability`, { slots: slotsPayload });
      setFeedback({ type: 'success', text: `Availability updated for ${availFaculty.full_name}.` });
      setAvailFaculty(null);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to save availability.') });
    } finally {
      setSavingAvail(false);
    }
  };

  const toggleSubjectId = (sid: number) => {
    setForm((prev) => {
      const exists = prev.subject_ids.includes(sid);
      return {
        ...prev,
        subject_ids: exists ? prev.subject_ids.filter((id) => id !== sid) : [...prev.subject_ids, sid],
      };
    });
  };

  const totalPages = Math.max(1, Math.ceil(faculty.length / pageSize));
  const paged = faculty.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Faculty Management</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage teaching staff, assigned subjects, portal credentials, and weekly availability.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Faculty</span>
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
              placeholder="Search faculty by name, ID, department, or email..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Faculty ID</th>
                <th className="py-3 px-4">Full Name & Role</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Assigned Subjects</th>
                <th className="py-3 px-4">Portal Login</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Loading faculty records...
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No faculty records found.
                  </td>
                </tr>
              ) : (
                paged.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-blue-700">{f.faculty_code}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{f.full_name}</p>
                      <p className="text-slate-500">{f.designation}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{f.department}</td>
                    <td className="py-3 px-4">
                      <p className="text-slate-800">{f.email}</p>
                      <p className="text-slate-500 font-mono">{f.contact_number}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {f.assigned_subjects && f.assigned_subjects.length > 0
                        ? f.assigned_subjects.map((s) => s.subject_code).join(' · ')
                        : 'None assigned'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {f.user_id ? (
                        <span className="font-semibold text-emerald-700">Active</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEdit(f)}
                          className="font-semibold text-amber-700 hover:text-amber-800 underline"
                        >
                          Set Password
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openAvailabilityModal(f)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md"
                        title="Manage Availability"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>Availability</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(f)}
                        className="p-1.5 text-slate-500 hover:text-blue-700 rounded-md hover:bg-blue-50 ml-1"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(f.id)}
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
          totalItems={faculty.length}
          onPageChange={setPage}
        />
      </div>

      {/* Add / Edit Faculty Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-xl my-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Faculty Member' : 'Add Faculty Member'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Faculty ID</label>
                  <input
                    type="text"
                    required
                    value={form.faculty_code}
                    onChange={(e) => setForm({ ...form, faculty_code: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                  <input
                    type="text"
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  />
                </div>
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Portal Login Password {editingId ? '(leave blank to keep current)' : '(min. 6 chars for login access)'}
                </label>
                <input
                  type="password"
                  minLength={editingId ? undefined : 6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={editingId ? 'Optional new password' : 'Set faculty login password'}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Assign Subjects</label>
                <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {subjects.map((sub) => (
                    <label key={sub.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.subject_ids.includes(sub.id)}
                        onChange={() => toggleSubjectId(sub.id)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span className="truncate">
                        {sub.subject_code} · {sub.subject_name}
                      </span>
                    </label>
                  ))}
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
                  Save Faculty
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Faculty Availability Matrix Modal */}
      {availFaculty && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Weekly Availability · {availFaculty.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Toggle available time slots used by the Automatic Timetable Generator.
                </p>
              </div>
              <button type="button" onClick={() => setAvailFaculty(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-center border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="py-2.5 px-3 text-left font-semibold text-slate-600">Time Slot</th>
                    {DAYS.map((d) => (
                      <th key={d} className="py-2.5 px-2 font-semibold text-slate-700">
                        {d.slice(0, 3)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {SLOTS.map(([start, end]) => (
                    <tr key={start}>
                      <td className="py-2.5 px-3 text-left font-mono text-slate-700 whitespace-nowrap">
                        {start} – {end}
                      </td>
                      {DAYS.map((d) => {
                        const key = `${d}|${start}`;
                        const available = availGrid[key] !== false;
                        return (
                          <td key={key} className="py-2 px-2">
                            <button
                              type="button"
                              onClick={() => setAvailGrid((p) => ({ ...p, [key]: !available }))}
                              className={`w-full py-1.5 rounded-md text-[11px] font-semibold transition-colors ${
                                available
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-400 border border-slate-200'
                              }`}
                            >
                              {available ? 'Open' : 'Off'}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setAvailFaculty(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAvail}
                onClick={handleSaveAvailability}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
              >
                {savingAvail ? 'Saving...' : 'Save Availability'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
