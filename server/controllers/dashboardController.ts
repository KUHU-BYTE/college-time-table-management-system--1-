import { Response } from 'express';
import db from '../config/db.ts';
import { AuthenticatedRequest } from '../middleware/auth.ts';
import { timesOverlap } from '../services/timetableService.ts';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export async function getAdminDashboard(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const [studentsRow, facultyRow, classroomsRow, subjectsRow, timetableRow] = await Promise.all([
      db.queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM students`),
      db.queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM faculty`),
      db.queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM classrooms`),
      db.queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM subjects`),
      db.queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM timetable`),
    ]);

    const jsDay = DAY_NAMES[new Date().getDay()];
    const activeDay = jsDay === 'Sunday' ? 'Monday' : jsDay;

    const todayTimetable = await db.query(
      `SELECT t.id, t.day_of_week, t.start_time, t.end_time,
              c.course_code, sem.semester_name, sec.section_name,
              sub.subject_code, sub.subject_name, sub.subject_type,
              f.full_name AS faculty_name, rm.room_number, rm.building
       FROM timetable t
       JOIN courses c ON t.course_id = c.id
       JOIN semesters sem ON t.semester_id = sem.id
       JOIN sections sec ON t.section_id = sec.id
       JOIN subjects sub ON t.subject_id = sub.id
       JOIN faculty f ON t.faculty_id = f.id
       JOIN classrooms rm ON t.classroom_id = rm.id
       WHERE t.day_of_week = ?
       ORDER BY t.start_time ASC, sec.section_name ASC`,
      [activeDay]
    );

    // Real conflict scan across all timetable rows
    const allSlots = await db.query<{
      id: number;
      day_of_week: string;
      start_time: string;
      end_time: string;
      faculty_id: number;
      classroom_id: number;
      section_id: number;
    }>(`SELECT id, day_of_week, start_time, end_time, faculty_id, classroom_id, section_id FROM timetable`);

    let conflictCount = 0;
    for (let i = 0; i < allSlots.length; i++) {
      for (let j = i + 1; j < allSlots.length; j++) {
        const a = allSlots[i];
        const b = allSlots[j];
        if (a.day_of_week !== b.day_of_week) continue;
        if (!timesOverlap(a.start_time, a.end_time, b.start_time, b.end_time)) continue;
        if (
          Number(a.faculty_id) === Number(b.faculty_id) ||
          Number(a.classroom_id) === Number(b.classroom_id) ||
          Number(a.section_id) === Number(b.section_id)
        ) {
          conflictCount++;
        }
      }
    }

    // Lectures by Day for Academic Overview Chart
    const byDayRows = await db.query<{ day_of_week: string; lectures: number }>(
      `SELECT day_of_week, COUNT(*) as lectures FROM timetable GROUP BY day_of_week`
    );
    const orderedDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayMap = new Map(byDayRows.map((r) => [r.day_of_week, Number(r.lectures)]));
    const weeklyChart = orderedDays.map((day) => ({
      day: day.slice(0, 3),
      fullDay: day,
      lectures: dayMap.get(day) || 0,
    }));

    // Department subject & student breakdown
    const departmentOverview = await db.query<{
      department: string;
      subjects: number;
      lectures: number;
    }>(
      `SELECT c.department, COUNT(DISTINCT s.id) as subjects, COUNT(DISTINCT t.id) as lectures
       FROM courses c
       LEFT JOIN subjects s ON s.course_id = c.id
       LEFT JOIN timetable t ON t.course_id = c.id
       GROUP BY c.department`
    );

    const recentActivities = await db.query(
      `SELECT id, title, message, target_role, created_at FROM notifications ORDER BY id DESC LIMIT 6`
    );

    res.json({
      stats: {
        totalStudents: Number(studentsRow?.cnt || 0),
        totalFaculty: Number(facultyRow?.cnt || 0),
        totalClassrooms: Number(classroomsRow?.cnt || 0),
        totalSubjects: Number(subjectsRow?.cnt || 0),
        totalLectures: Number(timetableRow?.cnt || 0),
        conflictCount,
      },
      activeDay,
      actualToday: jsDay,
      todayTimetable,
      weeklyChart,
      departmentOverview,
      recentActivities,
      requestedBy: req.user?.fullName,
    });
  } catch (err) {
    console.error('getAdminDashboard error:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard statistics.' });
  }
}
