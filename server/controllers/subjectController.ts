import { Request, Response } from 'express';
import db from '../config/db.ts';

export async function listSubjects(req: Request, res: Response): Promise<void> {
  try {
    const search = (req.query.search as string)?.trim() || '';
    const courseId = req.query.course_id ? Number(req.query.course_id) : null;
    const semesterId = req.query.semester_id ? Number(req.query.semester_id) : null;

    let sql = `
      SELECT s.*, c.course_code, c.course_name, sem.semester_name,
             f.full_name AS faculty_name, f.faculty_code
      FROM subjects s
      JOIN courses c ON s.course_id = c.id
      JOIN semesters sem ON s.semester_id = sem.id
      LEFT JOIN faculty f ON s.assigned_faculty_id = f.id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (search) {
      sql += ` AND (s.subject_name LIKE ? OR s.subject_code LIKE ? OR s.department LIKE ?)`;
      const term = `%${search}%`;
      params.push(term, term, term);
    }
    if (courseId) {
      sql += ` AND s.course_id = ?`;
      params.push(courseId);
    }
    if (semesterId) {
      sql += ` AND s.semester_id = ?`;
      params.push(semesterId);
    }

    sql += ` ORDER BY s.id DESC`;
    const rows = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('listSubjects error:', err);
    res.status(500).json({ error: 'Failed to load subjects.' });
  }
}

export async function createSubject(req: Request, res: Response): Promise<void> {
  try {
    const {
      subject_code,
      subject_name,
      course_id,
      semester_id,
      department,
      weekly_lectures,
      duration_minutes,
      subject_type,
      assigned_faculty_id,
    } = req.body;

    if (!subject_code || !subject_name || !course_id || !semester_id || !department) {
      res.status(400).json({ error: 'Subject code, name, course, semester, and department are required.' });
      return;
    }

    const facId = assigned_faculty_id ? Number(assigned_faculty_id) : null;
    const result = await db.execute(
      `INSERT INTO subjects (subject_code, subject_name, course_id, semester_id, department, weekly_lectures, duration_minutes, subject_type, assigned_faculty_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        subject_code.trim().toUpperCase(),
        subject_name.trim(),
        Number(course_id),
        Number(semester_id),
        department.trim(),
        Number(weekly_lectures || 3),
        Number(duration_minutes || 60),
        subject_type || 'Theory',
        facId,
      ]
    );

    if (facId) {
      await db.execute(
        `INSERT INTO faculty_subjects (faculty_id, subject_id) VALUES (?, ?)`,
        [facId, result.insertId]
      );
    }

    res.status(201).json({ id: result.insertId, message: 'Subject added successfully.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE') || msg.includes('Duplicate')) {
      res.status(409).json({ error: 'Subject code already exists.' });
      return;
    }
    console.error('createSubject error:', err);
    res.status(500).json({ error: 'Failed to create subject.' });
  }
}

export async function updateSubject(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    const {
      subject_code,
      subject_name,
      course_id,
      semester_id,
      department,
      weekly_lectures,
      duration_minutes,
      subject_type,
      assigned_faculty_id,
    } = req.body;

    const existing = await db.queryOne(`SELECT id FROM subjects WHERE id = ?`, [id]);
    if (!existing) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }

    const facId = assigned_faculty_id ? Number(assigned_faculty_id) : null;
    await db.execute(
      `UPDATE subjects
       SET subject_code = ?, subject_name = ?, course_id = ?, semester_id = ?, department = ?,
           weekly_lectures = ?, duration_minutes = ?, subject_type = ?, assigned_faculty_id = ?
       WHERE id = ?`,
      [
        subject_code.trim().toUpperCase(),
        subject_name.trim(),
        Number(course_id),
        Number(semester_id),
        department.trim(),
        Number(weekly_lectures || 3),
        Number(duration_minutes || 60),
        subject_type || 'Theory',
        facId,
        id,
      ]
    );

    if (facId) {
      const mapping = await db.queryOne(
        `SELECT id FROM faculty_subjects WHERE faculty_id = ? AND subject_id = ?`,
        [facId, id]
      );
      if (!mapping) {
        await db.execute(`INSERT INTO faculty_subjects (faculty_id, subject_id) VALUES (?, ?)`, [
          facId,
          id,
        ]);
      }
    }

    res.json({ message: 'Subject updated successfully.' });
  } catch (err) {
    console.error('updateSubject error:', err);
    res.status(500).json({ error: 'Failed to update subject.' });
  }
}

export async function deleteSubject(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    const result = await db.execute(`DELETE FROM subjects WHERE id = ?`, [id]);
    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    res.json({ message: 'Subject deleted successfully.' });
  } catch (err) {
    console.error('deleteSubject error:', err);
    res.status(500).json({ error: 'Failed to delete subject.' });
  }
}
