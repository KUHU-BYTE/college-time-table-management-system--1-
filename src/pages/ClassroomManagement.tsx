import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { Classroom } from '../types';
import { Pagination } from '../components/Pagination';

export const ClassroomManagement: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    room_number: '',
    building: 'Academic Block A',
    floor: '1st Floor',
    classroom_type: 'Lecture Hall' as Classroom['classroom_type'],
    capacity: '60',
    equipment: 'Projector, Whiteboard',
    availability_status: 'Available' as Classroom['availability_status'],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<Classroom[]>('/classrooms', { params: search ? { search } : {} });
      setClassrooms(res.data);
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to load classrooms.') });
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
      room_number: '',
      building: 'Academic Block A',
      floor: '2nd Floor',
      classroom_type: 'Lecture Hall',
      capacity: '60',
      equipment: 'Smart Board, Projector',
      availability_status: 'Available',
    });
    setModalOpen(true);
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNew();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openNew]);

  const openEdit = (room: Classroom) => {
    setEditingId(room.id);
    setForm({
      room_number: room.room_number,
      building: room.building,
      floor: room.floor,
      classroom_type: room.classroom_type,
      capacity: String(room.capacity),
      equipment: room.equipment,
      availability_status: room.availability_status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...form, capacity: Number(form.capacity) };
      if (editingId) {
        await api.put(`/classrooms/${editingId}`, payload);
        setFeedback({ type: 'success', text: 'Classroom updated successfully.' });
      } else {
        await api.post('/classrooms', payload);
        setFeedback({ type: 'success', text: 'Classroom added successfully.' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to save classroom.') });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/classrooms/${id}`);
      setFeedback({ type: 'success', text: 'Classroom removed.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to delete classroom.') });
    }
  };

  const totalPages = Math.max(1, Math.ceil(classrooms.length / pageSize));
  const paged = classrooms.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Classroom Management</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track room capacities, lab workstations, buildings, and availability status to prevent double-booking.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Classroom</span>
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
              placeholder="Search rooms by number, building, type, or equipment..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Room Number</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Room Type</th>
                <th className="py-3 px-4">Capacity</th>
                <th className="py-3 px-4">Equipment</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Loading classrooms...
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No classrooms found.
                  </td>
                </tr>
              ) : (
                paged.map((rm) => (
                  <tr key={rm.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-blue-700">{rm.room_number}</td>
                    <td className="py-3 px-4 text-slate-700">
                      {rm.building} · {rm.floor}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">{rm.classroom_type}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-800">{rm.capacity} seats</td>
                    <td className="py-3 px-4 text-slate-600">{rm.equipment}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          rm.availability_status === 'Available'
                            ? 'text-emerald-700'
                            : rm.availability_status === 'Maintenance'
                              ? 'text-red-600'
                              : 'text-amber-700'
                        }`}
                      >
                        {rm.availability_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(rm)}
                        className="p-1.5 text-slate-500 hover:text-blue-700 rounded-md hover:bg-blue-50"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(rm.id)}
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
          totalItems={classrooms.length}
          onPageChange={setPage}
        />
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Classroom' : 'Add Classroom'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Room Number</label>
                  <input
                    type="text"
                    required
                    value={form.room_number}
                    onChange={(e) => setForm({ ...form, room_number: e.target.value })}
                    placeholder="LH-304"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Building</label>
                  <input
                    type="text"
                    required
                    value={form.building}
                    onChange={(e) => setForm({ ...form, building: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Floor</label>
                  <input
                    type="text"
                    required
                    value={form.floor}
                    onChange={(e) => setForm({ ...form, floor: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                  <select
                    value={form.classroom_type}
                    onChange={(e) =>
                      setForm({ ...form, classroom_type: e.target.value as Classroom['classroom_type'] })
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="Lecture Hall">Lecture Hall</option>
                    <option value="Computer Lab">Computer Lab</option>
                    <option value="Smart Classroom">Smart Classroom</option>
                    <option value="Seminar Room">Seminar Room</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Capacity</label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    required
                    value={form.capacity}
                    onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Available Equipment</label>
                  <input
                    type="text"
                    value={form.equipment}
                    onChange={(e) => setForm({ ...form, equipment: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Availability Status</label>
                  <select
                    value={form.availability_status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        availability_status: e.target.value as Classroom['availability_status'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  >
                    <option value="Available">Available</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Reserved">Reserved</option>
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
                  Save Classroom
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
