import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Plus,
  ShieldCheck,
  Users,
  UserSquare2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { extractErrorMessage } from '../services/api';
import { NotificationItem, TimetableEntry } from '../types';

interface DashboardResponse {
  stats: {
    totalStudents: number;
    totalFaculty: number;
    totalClassrooms: number;
    totalSubjects: number;
    totalLectures: number;
    conflictCount: number;
  };
  activeDay: string;
  actualToday: string;
  todayTimetable: TimetableEntry[];
  weeklyChart: { day: string; fullDay: string; lectures: number }[];
  departmentOverview: { department: string; subjects: number; lectures: number }[];
  recentActivities: NotificationItem[];
}

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.get<DashboardResponse>('/dashboard/admin');
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load dashboard metrics.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-slate-200 animate-pulse p-5" />
          ))}
        </div>
        <div className="h-80 bg-white rounded-xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-white rounded-xl border border-red-200 text-red-700 text-sm">
        {error || 'Unable to render dashboard.'}
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Students',
      value: data.stats.totalStudents,
      sub: 'Enrolled across active sections',
      icon: Users,
      accent: 'text-blue-700 bg-blue-50',
      to: '/admin/students',
    },
    {
      label: 'Total Faculty',
      value: data.stats.totalFaculty,
      sub: 'Teaching staff & coordinators',
      icon: UserSquare2,
      accent: 'text-indigo-700 bg-indigo-50',
      to: '/admin/faculty',
    },
    {
      label: 'Total Classrooms',
      value: data.stats.totalClassrooms,
      sub: 'Lecture halls, labs & smart rooms',
      icon: Building2,
      accent: 'text-sky-700 bg-sky-50',
      to: '/admin/classrooms',
    },
    {
      label: 'Total Subjects',
      value: data.stats.totalSubjects,
      sub: `${data.stats.totalLectures} weekly slots scheduled`,
      icon: BookOpen,
      accent: 'text-slate-700 bg-slate-100',
      to: '/admin/subjects',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner + Quick Actions */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Academic Scheduling Overview</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Live database metrics · Today is {data.actualToday} (showing {data.activeDay} schedule)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/admin/timetable')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Create Timetable</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/admin/faculty?new=1')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-blue-700" />
            <span>Add Faculty</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/admin/subjects?new=1')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-blue-700" />
            <span>Add Subject</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/admin/classrooms?new=1')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-blue-700" />
            <span>Add Classroom</span>
          </button>
        </div>
      </div>

      {/* 4 Dynamic KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => navigate(card.to)}
              className="text-left bg-white rounded-xl border border-slate-200 p-5 hover:border-blue-300 transition-colors group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{card.label}</span>
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900 tabular-nums">{card.value}</p>
              <p className="mt-1 text-xs text-slate-500 group-hover:text-blue-700 transition-colors">
                {card.sub}
              </p>
            </button>
          );
        })}
      </div>

      {/* Chart + Conflict & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Academic Overview Chart */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Academic Overview Chart</h3>
              <p className="text-xs text-slate-500">Weekly lecture distribution across working days</p>
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              Total Weekly Lectures: {data.stats.totalLectures}
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyChart} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="lectures" name="Scheduled Lectures" fill="#1d4ed8" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {data.departmentOverview.map((dept) => (
              <div key={dept.department} className="text-xs">
                <p className="font-semibold text-slate-800 truncate">{dept.department}</p>
                <p className="text-slate-500 tabular-nums mt-0.5">
                  {dept.subjects} subjects · {dept.lectures} lectures/wk
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Conflict Status & Recent Activities */}
        <div className="space-y-6">
          {/* Timetable Conflict Status */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Timetable Conflict Status</h3>
              {data.stats.conflictCount === 0 ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              )}
            </div>

            {data.stats.conflictCount === 0 ? (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-emerald-900">Zero Conflicts Detected</p>
                  <p className="text-xs text-emerald-700 mt-0.5">
                    All faculty, classrooms, and student sections are cleanly scheduled.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-amber-900 tabular-nums">
                    {data.stats.conflictCount} Overlap(s) Found
                  </p>
                  <p className="text-xs text-amber-700 mt-0.5">
                    Review conflicting slots in Timetable Management.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate('/admin/timetable')}
              className="mt-3 w-full py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors"
            >
              Open Timetable Scheduler
            </button>
          </div>

          {/* Recent Activities */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Recent Activities</h3>
            <div className="divide-y divide-slate-100">
              {data.recentActivities.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">No recent activity logged.</p>
              ) : (
                data.recentActivities.slice(0, 4).map((act) => (
                  <div key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-xs font-semibold text-slate-800">{act.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{act.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Today's Timetable */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">Today's Timetable ({data.activeDay})</h3>
            <p className="text-xs text-slate-500">Live scheduled lectures across departments and rooms</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/admin/timetable')}
            className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
          >
            View Full Weekly Timetable →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Time Slot</th>
                <th className="py-3 px-4">Course & Section</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Faculty</th>
                <th className="py-3 px-4">Classroom</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {data.todayTimetable.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                    No lectures scheduled for {data.activeDay}. Use Create Timetable to add or auto-generate slots.
                  </td>
                </tr>
              ) : (
                data.todayTimetable.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-blue-600" />
                        {row.start_time} – {row.end_time}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-800">
                      {row.course_code} · {row.semester_name} · {row.section_name}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-semibold text-slate-900">{row.subject_name}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {row.subject_code} · {row.subject_type}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{row.faculty_name}</td>
                    <td className="py-3 px-4 text-xs text-slate-700 font-mono">
                      {row.room_number} <span className="font-sans text-slate-400">({row.building})</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
