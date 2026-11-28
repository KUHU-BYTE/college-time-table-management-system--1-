import React, { useEffect, useState } from 'react';
import { Bell, Building2, Clock, Download, GraduationCap } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { NoticeItem, Student, TimetableEntry } from '../types';
import { exportTimetablePdf } from '../utils/exportUtils';

interface StudentPortalResponse {
  student: Student;
  timetable: TimetableEntry[];
  notices: NoticeItem[];
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export const StudentDashboard: React.FC = () => {
  const [data, setData] = useState<StudentPortalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState<'weekly' | 'today'>('weekly');

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get<StudentPortalResponse>('/student-portal/me');
        setData(res.data);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load student timetable.'));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-white rounded-xl border border-red-200 text-red-700 text-sm">
        {error || 'Student dashboard unavailable.'}
      </div>
    );
  }

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const activeDay = todayName === 'Sunday' ? 'Monday' : todayName;
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const todaySlots = data.timetable.filter((t) => t.day_of_week === activeDay);

  return (
    <div className="space-y-6">
      {/* Student Profile Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-mono font-semibold text-blue-700">
              {data.student.student_code} · Enrollment {data.student.enrollment_number}
            </p>
            <h2 className="text-2xl font-bold text-slate-900">{data.student.full_name}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {data.student.course_name} · {data.student.semester_name} · {data.student.section_name} ·{' '}
              {todayFormatted}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            exportTimetablePdf(
              `Class Timetable · ${data.student.course_code} ${data.student.semester_name} (${data.student.section_name})`,
              `Student: ${data.student.full_name} (${data.student.student_code})`,
              data.timetable,
              `class_timetable_${data.student.student_code}.pdf`
            )
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg self-start lg:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Timetable as PDF</span>
        </button>
      </div>

      {/* View Switch & Class Timetable */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {view === 'weekly' ? 'My Weekly Class Timetable' : `Today's Lectures (${activeDay})`}
            </h3>
            <p className="text-xs text-slate-500">
              {data.student.course_code} · {data.student.semester_name} · {data.student.section_name}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setView('weekly')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                view === 'weekly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Weekly Timetable
            </button>
            <button
              type="button"
              onClick={() => setView('today')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                view === 'today' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Today's Classes ({todaySlots.length})
            </button>
          </div>
        </div>

        {view === 'weekly' ? (
          <div className="p-4 overflow-x-auto">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 min-w-[860px]">
              {DAYS.map((day) => {
                const slots = data.timetable.filter((t) => t.day_of_week === day);
                return (
                  <div key={day} className="border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                    <div
                      className={`px-3.5 py-2.5 flex items-center justify-between ${
                        day === activeDay ? 'bg-blue-700 text-white' : 'bg-[#0F1E36] text-white'
                      }`}
                    >
                      <span className="text-xs font-bold">{day}</span>
                      <span className="text-[11px] opacity-80 tabular-nums">{slots.length}</span>
                    </div>
                    <div className="p-2.5 space-y-2.5 flex-1 bg-slate-50/50">
                      {slots.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-6">No classes</p>
                      ) : (
                        slots.map((slot) => (
                          <div key={slot.id} className="bg-white rounded-lg border border-slate-200 p-3 space-y-1">
                            <p className="text-[11px] font-mono font-semibold text-blue-700 tabular-nums">
                              {slot.start_time} – {slot.end_time}
                            </p>
                            <p className="text-xs font-bold text-slate-900 leading-snug">
                              {slot.subject_name}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500">{slot.subject_code}</p>
                            <p className="text-[11px] text-slate-700">{slot.faculty_name}</p>
                            <p className="text-[11px] text-slate-500 flex items-center gap-1">
                              <Building2 className="w-3 h-3" />
                              <span className="font-mono font-semibold">{slot.room_number}</span>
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
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Faculty Name</th>
                  <th className="py-3 px-4">Classroom Number</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {todaySlots.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      No classes scheduled for {activeDay}.
                    </td>
                  </tr>
                ) : (
                  todaySlots.map((slot) => (
                    <tr key={slot.id}>
                      <td className="py-3 px-4 font-mono tabular-nums text-blue-700 font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          {slot.start_time} – {slot.end_time}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{slot.subject_name}</p>
                        <p className="font-mono text-slate-500">{slot.subject_code}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{slot.faculty_name}</td>
                      <td className="py-3 px-4 font-mono text-slate-800">
                        {slot.room_number} ({slot.building})
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Notices */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center gap-2 mb-3">
          <Bell className="w-4 h-4 text-blue-700" />
          <h3 className="text-sm font-bold text-slate-900">Student Notices & Announcements</h3>
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {data.notices.map((n) => (
            <div key={n.id} className="py-2.5">
              <p className="font-semibold text-slate-900">{n.title}</p>
              <p className="text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
