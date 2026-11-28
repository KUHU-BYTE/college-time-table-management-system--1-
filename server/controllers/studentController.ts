import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import db from '../config/db.ts';
import { AuthenticatedRequest } from '../middleware/auth.ts';

export async function listStudents(req: Request, res: Response): Promise<void> {
  try {
    const search = (req.query.search as string)?.trim() || '';
    const courseId = req.query.course_id ? Number(req.query.course_id) : null;
    const semesterId = req.query.semester_id ? Number(req.query.semester_id) : null;

    let sql = `
      SELECT s.*, c.course_code, c.course_name, sem.semester_name, sec.section_name
      FROM students s
      JOIN courses c ON s.course_id = c.id
      JOIN semesters sem ON s.semester_id = sem.id
      JOIN sections sec ON s.section_id = sec.id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (search) {
      sql += ` AND (s.full_name LIKE ? OR s.student_code LIKE ? OR s.enrollment_number LIKE ? OR s.email LIKE ?)`;
      const term = `%${search}%`;
      params.push(term, term, term, term);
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
    console.error('listStudents error:', err);
    res.status(500).json({ error: 'Failed to load student records.' });
  }
}

export async function createStudent(req: Request, res: Response): Promise<void> {
  try {
    const {
      student_code,
      enrollment_number,
      full_name,
      email,
      contact_number,
      course_id,
      semester_id,
      section_id,
      password,
    } = req.body;

    if (
      !student_code ||
      !enrollment_number ||
      !full_name ||
      !email ||
      !contact_number ||
      !course_id ||
      !semester_id ||
      !section_id
    ) {
      res.status(400).json({ error: 'All student fields including course, semester, and section are required.' });
      return;
    }

    if (password && password.trim().length > 0 && password.trim().length < 6) {
      res.status(400).json({ error: 'Portal password must be at least 6 characters long.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    let userId: number | null = null;

    if (password && password.trim().length >= 6) {
      const hash = await bcrypt.hash(password.trim(), 10);
      const uRes = await db.execute(
        `INSERT INTO users (username, email, password_hash, role, full_name) VALUES (?, ?, ?, 'STUDENT', ?)`,
        [cleanEmail.split('@')[0], cleanEmail, hash, full_name.trim()]
      );
      userId = uRes.insertId;
    }

    const stuRes = await db.execute(
      `INSERT INTO students (user_id, student_code, enrollment_number, full_name, email, contact_number, course_id, semester_id, section_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        student_code.trim().toUpperCase(),
        enrollment_number.trim().toUpperCase(),
        full_name.trim(),
        cleanEmail,
        contact_number.trim(),
        Number(course_id),
        Number(semester_id),
        Number(section_id),
      ]
    );

    res.status(201).json({ id: stuRes.insertId, message: 'Student added successfully.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE') || msg.includes('Duplicate')) {
      res.status(409).json({ error: 'Student ID, Enrollment Number, or Email already exists.' });
      return;
    }
    console.error('createStudent error:', err);
    res.status(500).json({ error: 'Failed to create student record.' });
  }
}

export async function updateStudent(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    const {
      student_code,
      enrollment_number,
      full_name,
      email,
      contact_number,
      course_id,
      semester_id,
      section_id,
      password,
    } = req.body;

    if (password && password.trim().length > 0 && password.trim().length < 6) {
      res.status(400).json({ error: 'Portal password must be at least 6 characters long.' });
      return;
    }

    const existing = await db.queryOne<{ id: number; user_id: number | null; email: string }>(
      `SELECT id, user_id, email FROM students WHERE id = ?`,
      [id]
    );
    if (!existing) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const cleanEmail = (email || existing.email).trim().toLowerCase();

    await db.execute(
      `UPDATE students
       SET student_code = ?, enrollment_number = ?, full_name = ?, email = ?, contact_number = ?, course_id = ?, semester_id = ?, section_id = ?
       WHERE id = ?`,
      [
        student_code.trim().toUpperCase(),
        enrollment_number.trim().toUpperCase(),
        full_name.trim(),
        cleanEmail,
        contact_number.trim(),
        Number(course_id),
        Number(semester_id),
        Number(section_id),
        id,
      ]
    );

    if (existing.user_id) {
      await db.execute(`UPDATE users SET full_name = ?, email = ? WHERE id = ?`, [
        full_name.trim(),
        cleanEmail,
        existing.user_id,
      ]);
      if (password && password.trim().length >= 6) {
        const hash = await bcrypt.hash(password.trim(), 10);
        await db.execute(`UPDATE users SET password_hash = ? WHERE id = ?`, [hash, existing.user_id]);
      }
    } else if (password && password.trim().length >= 6) {
      const hash = await bcrypt.hash(password.trim(), 10);
      const existingUserByEmail = await db.queryOne<{ id: number }>(
        `SELECT id FROM users WHERE LOWER(email) = ?`,
        [cleanEmail]
      );
      if (existingUserByEmail) {
        await db.execute(`UPDATE users SET password_hash = ?, full_name = ?, role = 'STUDENT' WHERE id = ?`, [
          hash,
          full_name.trim(),
          existingUserByEmail.id,
        ]);
        await db.execute(`UPDATE students SET user_id = ? WHERE id = ?`, [existingUserByEmail.id, id]);
      } else {
        const uRes = await db.execute(
          `INSERT INTO users (username, email, password_hash, role, full_name) VALUES (?, ?, ?, 'STUDENT', ?)`,
          [cleanEmail.split('@')[0], cleanEmail, hash, full_name.trim()]
        );
        await db.execute(`UPDATE students SET user_id = ? WHERE id = ?`, [uRes.insertId, id]);
      }
    }

    res.json({ message: 'Student updated successfully.' });
  } catch (err) {
    console.error('updateStudent error:', err);
    res.status(500).json({ error: 'Failed to update student record.' });
  }
}

export async function deleteStudent(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    const existing = await db.queryOne<{ id: number; user_id: number | null }>(
      `SELECT id, user_id FROM students WHERE id = ?`,
      [id]
    );
    if (!existing) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    await db.execute(`DELETE FROM students WHERE id = ?`, [id]);
    if (existing.user_id) {
      await db.execute(`DELETE FROM users WHERE id = ?`, [existing.user_id]);
    }
    res.json({ message: 'Student deleted successfully.' });
  } catch (err) {
    console.error('deleteStudent error:', err);
    res.status(500).json({ error: 'Failed to delete student record.' });
  }
}

export async function getStudentPortalData(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const student = await db.queryOne<{
      id: number;
      course_id: number;
      semester_id: number;
      section_id: number;
    }>(
      `SELECT s.*, c.course_code, c.course_name, sem.semester_name, sec.section_name
       FROM students s
       JOIN courses c ON s.course_id = c.id
       JOIN semesters sem ON s.semester_id = sem.id
       JOIN sections sec ON s.section_id = sec.id
       WHERE s.user_id = ? OR LOWER(s.email) = LOWER(?)
       LIMIT 1`,
      [req.user.userId, req.user.email]
    );

    if (!student) {
      res.status(404).json({ error: 'Student profile is not linked to this account.' });
      return;
    }

    const timetable = await db.query(
      `SELECT t.*, c.course_code, c.course_name, sem.semester_name, sec.section_name,
              sub.subject_code, sub.subject_name, sub.subject_type,
              f.full_name AS faculty_name, f.faculty_code, f.email AS faculty_email,
              rm.room_number, rm.building, rm.floor, rm.classroom_type
       FROM timetable t
       JOIN courses c ON t.course_id = c.id
       JOIN semesters sem ON t.semester_id = sem.id
       JOIN sections sec ON t.section_id = sec.id
       JOIN subjects sub ON t.subject_id = sub.id
       JOIN faculty f ON t.faculty_id = f.id
       JOIN classrooms rm ON t.classroom_id = rm.id
       WHERE t.course_id = ? AND t.semester_id = ? AND t.section_id = ?
       ORDER BY t.start_time ASC`,
      [student.course_id, student.semester_id, student.section_id]
    );

    const notices = await db.query(
      `SELECT * FROM notices WHERE target_role IN ('ALL', 'STUDENT') ORDER BY id DESC LIMIT 10`
    );

    res.json({
      student,
      timetable,
      notices,
    });
  } catch (err) {
    console.error('getStudentPortalData error:', err);
    res.status(500).json({ error: 'Failed to load student dashboard data.' });
  }
}
