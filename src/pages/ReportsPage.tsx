import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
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
import { exportCsv, exportGenericTablePdf, exportTimetablePdf } from '../utils/exportUtils';
import { TimetableEntry } from '../types';

interface ReportsResponse {
  classroomUtilization: {
    id: number;
    room_number: string;
    building: string;
    classroom_type: string;
    capacity: number;
    availability_status: string;
    scheduled_slots: number;
    utilization_pct: number;
  }[];
  facultyWorkload: {
    id: number;
    faculty_code: string;
    full_name: string;
    department: string;
    designation: string;
    weekly_hours: number;
    subjects_taught: number;
    sections_covered: number;
  }[];
  subjectAllocation: {
    id: number;
    subject_code: string;
    subject_name: string;
    subject_type: string;
    required_lectures: number;
    course_code: string;
    semester_name: string;
    faculty_name: string;
    scheduled_lectures: number;
  }[];
}

export const ReportsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'weekly' | 'faculty' | 'classroom' | 'subject'>('weekly');
  const [reports, setReports] = useState<ReportsResponse | null>(null);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [repRes, ttRes] = await Promise.all([
          api.get<ReportsResponse>('/reports/overview'),
          api.get<TimetableEntry[]>('/timetable'),
        ]);
        setReports(repRes.data);
        setTimetable(ttRes.data);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load reports.'));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }

  if (error || !reports) {
    return (
      <div className="p-6 bg-white rounded-xl border border-red-200 text-red-700 text-sm">
        {error || 'Reports unavailable.'}
      </div>
    );
  }

  const tabs = [
    { id: 'weekly' as const, label: 'Weekly & Class Timetable' },
    { id: 'faculty' as const, label: 'Faculty Workload' },
    { id: 'classroom' as const, label: 'Classroom Utilization' },
    { id: 'subject' as const, label: 'Subject Allocation' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Academic Reports & Exports</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Live database analytics for weekly schedules, faculty teaching loads, classroom utilization, and subject fulfillment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === tab.id ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'weekly' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Master Weekly Timetable Report</h3>
              <p className="text-xs text-slate-500">All scheduled student class & faculty lectures ({timetable.length} total)</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportTimetablePdf(
                    'Weekly Timetable Report',
                    'All Courses, Faculty & Classrooms',
                    timetable,
                    'weekly_timetable_report.pdf'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportCsv(
                    'weekly_timetable_report.csv',
                    ['Day', 'Start', 'End', 'Course', 'Semester', 'Section', 'Subject', 'Faculty', 'Classroom'],
                    timetable.map((t) => [
                      t.day_of_week,
                      t.start_time,
                      t.end_time,
                      t.course_code,
                      t.semester_name,
                      t.section_name,
                      `${t.subject_code} ${t.subject_name}`,
                      t.faculty_name,
                      t.room_number,
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Day & Time</th>
                  <th className="py-3 px-4">Class Section</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Faculty</th>
                  <th className="py-3 px-4">Room</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {timetable.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                      <span className="font-sans font-semibold text-slate-900 mr-2">{row.day_of_week}</span>
                      {row.start_time}–{row.end_time}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {row.course_code} · {row.semester_name} · {row.section_name}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {row.subject_code} · {row.subject_name}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{row.faculty_name}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-700">{row.room_number}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'faculty' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Faculty Timetable Workload Report</h3>
              <p className="text-xs text-slate-500">Weekly lecture hours and sections assigned per faculty member</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportGenericTablePdf(
                    'Faculty Workload Report',
                    'Weekly Teaching Hours & Subject Assignments',
                    ['Code', 'Faculty Name', 'Department', 'Subjects', 'Sections', 'Weekly Hours'],
                    reports.facultyWorkload.map((f) => [
                      f.faculty_code,
                      f.full_name,
                      f.department,
                      f.subjects_taught,
                      f.sections_covered,
                      f.weekly_hours,
                    ]),
                    'faculty_workload_report.pdf'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportCsv(
                    'faculty_workload_report.csv',
                    ['Code', 'Faculty Name', 'Department', 'Subjects', 'Sections', 'Weekly Hours'],
                    reports.facultyWorkload.map((f) => [
                      f.faculty_code,
                      f.full_name,
                      f.department,
                      f.subjects_taught,
                      f.sections_covered,
                      f.weekly_hours,
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 text-slate-700 rounded-lg"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="p-4 border-b border-slate-100 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reports.facultyWorkload}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="full_name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="weekly_hours" name="Weekly Hours" fill="#1d4ed8" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Faculty ID</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Subjects Taught</th>
                  <th className="py-3 px-4">Sections</th>
                  <th className="py-3 px-4 text-right">Weekly Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.facultyWorkload.map((f) => (
                  <tr key={f.id}>
                    <td className="py-3 px-4 font-mono text-blue-700 font-semibold">{f.faculty_code}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{f.full_name}</td>
                    <td className="py-3 px-4 text-slate-700">{f.department}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{f.subjects_taught}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{f.sections_covered}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{f.weekly_hours} hrs</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'classroom' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Classroom Utilization Report</h3>
              <p className="text-xs text-slate-500">Weekly room occupancy out of 30 standard weekly slots</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportGenericTablePdf(
                    'Classroom Utilization Report',
                    'Room Occupancy & Capacity Breakdown',
                    ['Room', 'Building', 'Type', 'Capacity', 'Scheduled Slots', 'Utilization %'],
                    reports.classroomUtilization.map((r) => [
                      r.room_number,
                      r.building,
                      r.classroom_type,
                      r.capacity,
                      r.scheduled_slots,
                      `${r.utilization_pct}%`,
                    ]),
                    'classroom_utilization_report.pdf'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportCsv(
                    'classroom_utilization_report.csv',
                    ['Room', 'Building', 'Type', 'Capacity', 'Scheduled Slots', 'Utilization %'],
                    reports.classroomUtilization.map((r) => [
                      r.room_number,
                      r.building,
                      r.classroom_type,
                      r.capacity,
                      r.scheduled_slots,
                      r.utilization_pct,
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 text-slate-700 rounded-lg"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Building & Type</th>
                  <th className="py-3 px-4">Capacity</th>
                  <th className="py-3 px-4">Scheduled Slots</th>
                  <th className="py-3 px-4">Utilization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.classroomUtilization.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-mono font-semibold text-blue-700">{r.room_number}</td>
                    <td className="py-3 px-4 text-slate-700">
                      {r.building} · {r.classroom_type}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">{r.capacity}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{r.scheduled_slots} / 30</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full"
                            style={{ width: `${Math.min(100, Number(r.utilization_pct || 0))}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-slate-700">{r.utilization_pct}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'subject' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Subject Allocation Report</h3>
              <p className="text-xs text-slate-500">Required weekly lectures vs currently scheduled slots</p>
            </div>
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  'subject_allocation_report.csv',
                  ['Code', 'Subject', 'Course', 'Semester', 'Faculty', 'Required/Wk', 'Scheduled'],
                  reports.subjectAllocation.map((s) => [
                    s.subject_code,
                    s.subject_name,
                    s.course_code,
                    s.semester_name,
                    s.faculty_name,
                    s.required_lectures,
                    s.scheduled_lectures,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 text-slate-700 rounded-lg"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Subject Name</th>
                  <th className="py-3 px-4">Course & Sem</th>
                  <th className="py-3 px-4">Coordinator</th>
                  <th className="py-3 px-4 text-right">Required / Scheduled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.subjectAllocation.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-mono font-semibold text-blue-700">{s.subject_code}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{s.subject_name}</td>
                    <td className="py-3 px-4 text-slate-700">
                      {s.course_code} · {s.semester_name}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{s.faculty_name}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {s.required_lectures} req /{' '}
                      <span
                        className={
                          s.scheduled_lectures >= s.required_lectures
                            ? 'text-emerald-700 font-bold'
                            : 'text-amber-700 font-bold'
                        }
                      >
                        {s.scheduled_lectures} sched
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
