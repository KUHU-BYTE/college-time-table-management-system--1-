import { Request, Response } from 'express';
import db from '../config/db.ts';
import { AuthenticatedRequest } from '../middleware/auth.ts';
import { autoGenerateTimetable, checkTimetableConflicts } from '../services/timetableService.ts';

export async function listTimetable(req: Request, res: Response): Promise<void> {
  try {
    const courseId = req.query.course_id ? Number(req.query.course_id) : null;
    const semesterId = req.query.semester_id ? Number(req.query.semester_id) : null;
    const sectionId = req.query.section_id ? Number(req.query.section_id) : null;
    const day = (req.query.day as string)?.trim() || '';
    const search = (req.query.search as string)?.trim() || '';

    let sql = `
      SELECT t.*, c.course_code, c.course_name, sem.semester_name, sec.section_name,
             sub.subject_code, sub.subject_name, sub.subject_type,
             f.full_name AS faculty_name, f.faculty_code,
             rm.room_number, rm.building, rm.classroom_type
      FROM timetable t
      JOIN courses c ON t.course_id = c.id
      JOIN semesters sem ON t.semester_id = sem.id
      JOIN sections sec ON t.section_id = sec.id
      JOIN subjects sub ON t.subject_id = sub.id
      JOIN faculty f ON t.faculty_id = f.id
      JOIN classrooms rm ON t.classroom_id = rm.id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (courseId) {
      sql += ` AND t.course_id = ?`;
      params.push(courseId);
    }
    if (semesterId) {
      sql += ` AND t.semester_id = ?`;
      params.push(semesterId);
    }
    if (sectionId) {
      sql += ` AND t.section_id = ?`;
      params.push(sectionId);
    }
    if (day) {
      sql += ` AND t.day_of_week = ?`;
      params.push(day);
    }
    if (search) {
      sql += ` AND (sub.subject_name LIKE ? OR sub.subject_code LIKE ? OR f.full_name LIKE ? OR rm.room_number LIKE ? OR c.course_code LIKE ?)`;
      const term = `%${search}%`;
      params.push(term, term, term, term, term);
    }

    sql += ` ORDER BY CASE t.day_of_week
      WHEN 'Monday' THEN 1
      WHEN 'Tuesday' THEN 2
      WHEN 'Wednesday' THEN 3
      WHEN 'Thursday' THEN 4
      WHEN 'Friday' THEN 5
      WHEN 'Saturday' THEN 6
      ELSE 7 END, t.start_time ASC`;

    const rows = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('listTimetable error:', err);
    res.status(500).json({ error: 'Failed to retrieve timetable.' });
  }
}

export async function createTimetableEntry(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const {
      course_id,
      semester_id,
      section_id,
      day_of_week,
      subject_id,
      faculty_id,
      classroom_id,
      start_time,
      end_time,
    } = req.body;

    if (
      !course_id ||
      !semester_id ||
      !section_id ||
      !day_of_week ||
      !subject_id ||
      !faculty_id ||
      !classroom_id ||
      !start_time ||
      !end_time
    ) {
      res.status(400).json({ error: 'All timetable fields are required.' });
      return;
    }

    const conflictCheck = await checkTimetableConflicts({
      course_id: Number(course_id),
      semester_id: Number(semester_id),
      section_id: Number(section_id),
      day_of_week,
      subject_id: Number(subject_id),
      faculty_id: Number(faculty_id),
      classroom_id: Number(classroom_id),
      start_time,
      end_time,
    });

    if (conflictCheck.hasConflict) {
      res.status(409).json({
        error: conflictCheck.conflicts[0],
        conflicts: conflictCheck.conflicts,
      });
      return;
    }

    const result = await db.execute(
      `INSERT INTO timetable (course_id, semester_id, section_id, day_of_week, subject_id, faculty_id, classroom_id, start_time, end_time, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(course_id),
        Number(semester_id),
        Number(section_id),
        day_of_week,
        Number(subject_id),
        Number(faculty_id),
        Number(classroom_id),
        start_time,
        end_time,
        req.user?.userId ?? null,
      ]
    );

    await db.execute(
      `INSERT INTO notifications (target_role, title, message, is_read) VALUES ('ALL', 'Timetable Updated', ?, 0)`,
      [`A new ${day_of_week} (${start_time}–${end_time}) lecture slot was scheduled.`]
    );

    res.status(201).json({ id: result.insertId, message: 'Timetable entry saved without conflicts.' });
  } catch (err) {
    console.error('createTimetableEntry error:', err);
    res.status(500).json({ error: 'Failed to save timetable entry.' });
  }
}

export async function updateTimetableEntry(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    const {
      course_id,
      semester_id,
      section_id,
      day_of_week,
      subject_id,
      faculty_id,
      classroom_id,
      start_time,
      end_time,
    } = req.body;

    const existing = await db.queryOne(`SELECT id FROM timetable WHERE id = ?`, [id]);
    if (!existing) {
      res.status(404).json({ error: 'Timetable entry not found.' });
      return;
    }

    const conflictCheck = await checkTimetableConflicts({
      course_id: Number(course_id),
      semester_id: Number(semester_id),
      section_id: Number(section_id),
      day_of_week,
      subject_id: Number(subject_id),
      faculty_id: Number(faculty_id),
      classroom_id: Number(classroom_id),
      start_time,
      end_time,
      exclude_timetable_id: id,
    });

    if (conflictCheck.hasConflict) {
      res.status(409).json({
        error: conflictCheck.conflicts[0],
        conflicts: conflictCheck.conflicts,
      });
      return;
    }

    await db.execute(
      `UPDATE timetable
       SET course_id = ?, semester_id = ?, section_id = ?, day_of_week = ?, subject_id = ?,
           faculty_id = ?, classroom_id = ?, start_time = ?, end_time = ?
       WHERE id = ?`,
      [
        Number(course_id),
        Number(semester_id),
        Number(section_id),
        day_of_week,
        Number(subject_id),
        Number(faculty_id),
        Number(classroom_id),
        start_time,
        end_time,
        id,
      ]
    );

    res.json({ message: 'Timetable entry updated successfully.' });
  } catch (err) {
    console.error('updateTimetableEntry error:', err);
    res.status(500).json({ error: 'Failed to update timetable entry.' });
  }
}

export async function deleteTimetableEntry(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    const result = await db.execute(`DELETE FROM timetable WHERE id = ?`, [id]);
    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Timetable entry not found.' });
      return;
    }
    res.json({ message: 'Timetable entry deleted.' });
  } catch (err) {
    console.error('deleteTimetableEntry error:', err);
    res.status(500).json({ error: 'Failed to delete timetable entry.' });
  }
}

export async function verifyConflictPreview(req: Request, res: Response): Promise<void> {
  try {
    const result = await checkTimetableConflicts(req.body);
    res.json(result);
  } catch (err) {
    console.error('verifyConflictPreview error:', err);
    res.status(500).json({ error: 'Failed to validate conflicts.' });
  }
}

export async function runAutoGenerate(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const {
      course_id,
      semester_id,
      section_id,
      working_days,
      day_start_time,
      day_end_time,
      break_start_time,
      break_end_time,
      clear_existing,
    } = req.body;

    if (!course_id || !semester_id || !section_id) {
      res.status(400).json({ error: 'Please select Course, Semester, and Section before auto-generating.' });
      return;
    }

    const days =
      Array.isArray(working_days) && working_days.length > 0
        ? working_days
        : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

    const result = await autoGenerateTimetable({
      course_id: Number(course_id),
      semester_id: Number(semester_id),
      section_id: Number(section_id),
      working_days: days,
      day_start_time: day_start_time || '09:00',
      day_end_time: day_end_time || '16:00',
      break_start_time: break_start_time || '12:00',
      break_end_time: break_end_time || '13:00',
      clear_existing: Boolean(clear_existing),
      created_by: req.user?.userId ?? null,
    });

    if (result.createdCount > 0) {
      await db.execute(
        `INSERT INTO notifications (target_role, title, message, is_read) VALUES ('ALL', 'Auto-Generated Timetable', ?, 0)`,
        [`Automatic scheduler generated ${result.createdCount} conflict-free lecture slot(s).`]
      );
    }

    res.status(result.success ? 200 : 422).json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Automatic timetable generation failed.';
    res.status(400).json({ error: msg });
  }
}
