import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  Clock,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { Faculty, NoticeItem, Subject, TimetableEntry } from '../types';
import { exportCsv, exportTimetablePdf } from '../utils/exportUtils';

interface FacultyPortalResponse {
  faculty: Faculty;
  timetable: TimetableEntry[];
  assignedSubjects: Subject[];
  notices: NoticeItem[];
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const FacultyDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<FacultyPortalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'today' | 'weekly'>('today');

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get<FacultyPortalResponse>('/faculty-portal/me');
        setData(res.data);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load faculty dashboard.'));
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
        {error || 'Unable to load faculty portal.'}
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

  const todayLectures = data.timetable.filter((t) => t.day_of_week === activeDay);
  const uniqueClasses = Array.from(
    new Set(data.timetable.map((t) => `${t.course_code} ${t.semester_name} (${t.section_name})`))
  );

  return (
    <div className="space-y-6">
      {/* Faculty Profile Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-700 font-mono">
            {data.faculty.faculty_code} · {data.faculty.department}
          </p>
          <h2 className="text-2xl font-bold text-slate-900 mt-0.5">{data.faculty.full_name}</h2>
          <p className="text-xs text-slate-500 mt-1">{todayFormatted}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('weekly')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg"
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>View My Timetable</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportTimetablePdf(
                `Faculty Timetable · ${data.faculty.full_name}`,
                `${data.faculty.faculty_code} (${data.faculty.department})`,
                data.timetable,
                `faculty_timetable_${data.faculty.faculty_code}.pdf`
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportCsv(
                `faculty_timetable_${data.faculty.faculty_code}.csv`,
                ['Day', 'Time', 'Class', 'Subject', 'Room'],
                data.timetable.map((t) => [
                  t.day_of_week,
                  `${t.start_time}-${t.end_time}`,
                  `${t.course_code} ${t.semester_name} ${t.section_name}`,
                  `${t.subject_code} ${t.subject_name}`,
                  `${t.room_number} (${t.building})`,
                ])
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/faculty/reports')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>View Reports</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Assigned Subjects</p>
          <p className="text-3xl font-bold text-slate-900 mt-2 tabular-nums">
            {data.assignedSubjects.length}
          </p>
          <p className="text-xs text-slate-500 mt-1 truncate">
            {data.assignedSubjects.map((s) => s.subject_code).join(' · ') || 'None'}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Assigned Classes</p>
          <p className="text-3xl font-bold text-slate-900 mt-2 tabular-nums">{uniqueClasses.length}</p>
          <p className="text-xs text-slate-500 mt-1 truncate">{uniqueClasses.join(' · ') || 'None'}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Weekly Teaching Load</p>
          <p className="text-3xl font-bold text-slate-900 mt-2 tabular-nums">{data.timetable.length} hrs</p>
          <p className="text-xs text-slate-500 mt-1">{todayLectures.length} lectures on {activeDay}</p>
        </div>
      </div>

      {/* Timetable Section */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {tab === 'today' ? `Today's Timetable (${activeDay})` : 'Weekly Teaching Timetable'}
          </h3>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('today')}
              className={`px-3 py-1 text-xs font-semibold rounded-md ${
                tab === 'today' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setTab('weekly')}
              className={`px-3 py-1 text-xs font-semibold rounded-md ${
                tab === 'weekly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Weekly
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Day & Time</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Class Section</th>
                <th className="py-3 px-4">Classroom Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(tab === 'today' ? todayLectures : data.timetable).length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No lectures scheduled for this view.
                  </td>
                </tr>
              ) : (
                (tab === 'today' ? todayLectures : data.timetable)
                  .slice()
                  .sort(
                    (a, b) =>
                      DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week) ||
                      a.start_time.localeCompare(b.start_time)
                  )
                  .map((slot) => (
                    <tr key={slot.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                        <span className="font-sans font-semibold text-slate-900 mr-2">
                          {slot.day_of_week}
                        </span>
                        <span className="inline-flex items-center gap-1 text-blue-700">
                          <Clock className="w-3 h-3" />
                          {slot.start_time} – {slot.end_time}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{slot.subject_name}</p>
                        <p className="font-mono text-slate-500">
                          {slot.subject_code} · {slot.subject_type}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {slot.course_code} · {slot.semester_name} · {slot.section_name}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-mono font-semibold text-slate-900 flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          {slot.room_number}
                        </p>
                        <p className="text-slate-500">
                          {slot.building} · {slot.floor}
                        </p>
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assigned Subjects + Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-900">Assigned Subjects</h3>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {data.assignedSubjects.map((sub) => (
              <div key={sub.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{sub.subject_name}</p>
                  <p className="text-slate-500 font-mono">
                    {sub.subject_code} · {sub.course_code} {sub.semester_name}
                  </p>
                </div>
                <span className="font-mono text-slate-700 tabular-nums">{sub.weekly_lectures} hrs/wk</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Bell className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-900">Department Notices</h3>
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
    </div>
  );
};
