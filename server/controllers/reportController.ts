import { Request, Response } from 'express';
import db from '../config/db.ts';

export async function getReportsOverview(_req: Request, res: Response): Promise<void> {
  try {
    const [classroomUtilization, facultyWorkload, subjectAllocation, weeklyDistribution] =
      await Promise.all([
        db.query(
          `SELECT rm.id, rm.room_number, rm.building, rm.classroom_type, rm.capacity, rm.availability_status,
                  COUNT(t.id) AS scheduled_slots,
                  ROUND((COUNT(t.id) * 100.0) / 30.0, 1) AS utilization_pct
           FROM classrooms rm
           LEFT JOIN timetable t ON t.classroom_id = rm.id
           GROUP BY rm.id
           ORDER BY scheduled_slots DESC, rm.room_number ASC`
        ),
        db.query(
          `SELECT f.id, f.faculty_code, f.full_name, f.department, f.designation,
                  COUNT(DISTINCT t.id) AS weekly_hours,
                  COUNT(DISTINCT t.subject_id) AS subjects_taught,
                  COUNT(DISTINCT t.section_id) AS sections_covered
           FROM faculty f
           LEFT JOIN timetable t ON t.faculty_id = f.id
           GROUP BY f.id
           ORDER BY weekly_hours DESC, f.full_name ASC`
        ),
        db.query(
          `SELECT s.id, s.subject_code, s.subject_name, s.subject_type, s.weekly_lectures AS required_lectures,
                  c.course_code, sem.semester_name,
                  COALESCE(f.full_name, 'Unassigned') AS faculty_name,
                  COUNT(t.id) AS scheduled_lectures
           FROM subjects s
           JOIN courses c ON s.course_id = c.id
           JOIN semesters sem ON s.semester_id = sem.id
           LEFT JOIN faculty f ON s.assigned_faculty_id = f.id
           LEFT JOIN timetable t ON t.subject_id = s.id
           GROUP BY s.id
           ORDER BY c.course_code ASC, sem.semester_number ASC, s.subject_code ASC`
        ),
        db.query(
          `SELECT day_of_week, COUNT(*) AS total_lectures
           FROM timetable
           GROUP BY day_of_week`
        ),
      ]);

    res.json({
      classroomUtilization,
      facultyWorkload,
      subjectAllocation,
      weeklyDistribution,
    });
  } catch (err) {
    console.error('getReportsOverview error:', err);
    res.status(500).json({ error: 'Failed to generate academic reports.' });
  }
}
