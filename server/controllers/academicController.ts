import { Request, Response } from 'express';
import db from '../config/db.ts';

export async function getAcademicMetadata(_req: Request, res: Response): Promise<void> {
  try {
    const [courses, semesters, sections] = await Promise.all([
      db.query(`SELECT * FROM courses ORDER BY course_name ASC`),
      db.query(
        `SELECT sem.*, c.course_code, c.course_name
         FROM semesters sem
         JOIN courses c ON sem.course_id = c.id
         ORDER BY c.course_name ASC, sem.semester_number ASC`
      ),
      db.query(
        `SELECT sec.*, c.course_code, c.course_name, sem.semester_name, sem.semester_number
         FROM sections sec
         JOIN courses c ON sec.course_id = c.id
         JOIN semesters sem ON sec.semester_id = sem.id
         ORDER BY c.course_name ASC, sem.semester_number ASC, sec.section_name ASC`
      ),
    ]);

    res.json({ courses, semesters, sections });
  } catch (err) {
    console.error('getAcademicMetadata error:', err);
    res.status(500).json({ error: 'Failed to load courses, semesters, and sections.' });
  }
}

export async function createCourse(req: Request, res: Response): Promise<void> {
  try {
    const { course_code, course_name, department, duration_years } = req.body;
    if (!course_code || !course_name || !department) {
      res.status(400).json({ error: 'Course code, name, and department are required.' });
      return;
    }
    const result = await db.execute(
      `INSERT INTO courses (course_code, course_name, department, duration_years) VALUES (?, ?, ?, ?)`,
      [course_code.trim().toUpperCase(), course_name.trim(), department.trim(), Number(duration_years || 4)]
    );
    const created = await db.queryOne(`SELECT * FROM courses WHERE id = ?`, [result.insertId]);
    res.status(201).json(created);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE') || msg.includes('Duplicate')) {
      res.status(409).json({ error: 'A course with this course code already exists.' });
      return;
    }
    res.status(500).json({ error: 'Failed to create course.' });
  }
}

export async function createSemester(req: Request, res: Response): Promise<void> {
  try {
    const { course_id, semester_number, semester_name } = req.body;
    if (!course_id || !semester_number) {
      res.status(400).json({ error: 'Course and semester number are required.' });
      return;
    }
    const label = semester_name?.trim() || `Semester ${semester_number}`;
    const result = await db.execute(
      `INSERT INTO semesters (course_id, semester_number, semester_name) VALUES (?, ?, ?)`,
      [Number(course_id), Number(semester_number), label]
    );
    const created = await db.queryOne(`SELECT * FROM semesters WHERE id = ?`, [result.insertId]);
    res.status(201).json(created);
  } catch {
    res.status(400).json({ error: 'Unable to create semester (it may already exist for this course).' });
  }
}

export async function createSection(req: Request, res: Response): Promise<void> {
  try {
    const { course_id, semester_id, section_name, strength } = req.body;
    if (!course_id || !semester_id || !section_name) {
      res.status(400).json({ error: 'Course, semester, and section name are required.' });
      return;
    }
    const result = await db.execute(
      `INSERT INTO sections (course_id, semester_id, section_name, strength) VALUES (?, ?, ?, ?)`,
      [Number(course_id), Number(semester_id), section_name.trim(), Number(strength || 60)]
    );
    const created = await db.queryOne(`SELECT * FROM sections WHERE id = ?`, [result.insertId]);
    res.status(201).json(created);
  } catch {
    res.status(400).json({ error: 'Unable to create section (it may already exist for this semester).' });
  }
}
