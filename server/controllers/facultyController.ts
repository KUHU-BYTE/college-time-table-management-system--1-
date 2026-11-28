import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import db from '../config/db.ts';
import { AuthenticatedRequest } from '../middleware/auth.ts';

export async function listFaculty(req: Request, res: Response): Promise<void> {
  try {
    const search = (req.query.search as string)?.trim() || '';
    let sql = `
      SELECT f.*, u.username, u.is_active
      FROM faculty f
      LEFT JOIN users u ON f.user_id = u.id
    `;
    const params: string[] = [];
    if (search) {
      sql += ` WHERE f.full_name LIKE ? OR f.faculty_code LIKE ? OR f.department LIKE ? OR f.email LIKE ?`;
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }
    sql += ` ORDER BY f.id DESC`;

    const facultyRows = await db.query<{ id: number } & Record<string, unknown>>(sql, params);

    const assignments = await db.query<{
      faculty_id: number;
      subject_id: number;
      subject_code: string;
      subject_name: string;
    }>(
      `SELECT fs.faculty_id, s.id AS subject_id, s.subject_code, s.subject_name
       FROM faculty_subjects fs
       JOIN subjects s ON fs.subject_id = s.id`
    );

    const availRows = await db.query<{
      faculty_id: number;
      day_of_week: string;
      start_time: string;
      end_time: string;
      is_available: number;
    }>(`SELECT faculty_id, day_of_week, start_time, end_time, is_available FROM faculty_availability`);

    const enriched = facultyRows.map((f) => ({
      ...f,
      assigned_subjects: assignments.filter((a) => Number(a.faculty_id) === Number(f.id)),
      availability: availRows.filter((a) => Number(a.faculty_id) === Number(f.id)),
    }));

    res.json(enriched);
  } catch (err) {
    console.error('listFaculty error:', err);
    res.status(500).json({ error: 'Failed to retrieve faculty records.' });
  }
}

export async function createFaculty(req: Request, res: Response): Promise<void> {
  try {
    const {
      faculty_code,
      full_name,
      department,
      email,
      contact_number,
      designation,
      password,
      subject_ids,
    } = req.body as {
      faculty_code?: string;
      full_name?: string;
      department?: string;
      email?: string;
      contact_number?: string;
      designation?: string;
      password?: string;
      subject_ids?: number[];
    };

    if (!faculty_code || !full_name || !department || !email || !contact_number) {
      res.status(400).json({ error: 'All required faculty fields must be filled.' });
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
        `INSERT INTO users (username, email, password_hash, role, full_name) VALUES (?, ?, ?, 'FACULTY', ?)`,
        [cleanEmail.split('@')[0], cleanEmail, hash, full_name.trim()]
      );
      userId = uRes.insertId;
    }

    const facRes = await db.execute(
      `INSERT INTO faculty (user_id, faculty_code, full_name, department, email, contact_number, designation)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        faculty_code.trim().toUpperCase(),
        full_name.trim(),
        department.trim(),
        cleanEmail,
        contact_number.trim(),
        (designation || 'Assistant Professor').trim(),
      ]
    );

    const newFacId = facRes.insertId;

    if (Array.isArray(subject_ids)) {
      for (const sid of subject_ids) {
        await db.execute(
          `INSERT INTO faculty_subjects (faculty_id, subject_id) VALUES (?, ?)`,
          [newFacId, Number(sid)]
        );
      }
    }

    // Initialize default availability slots
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const slots = [
      ['09:00', '10:00'],
      ['10:00', '11:00'],
      ['11:00', '12:00'],
      ['13:00', '14:00'],
      ['14:00', '15:00'],
      ['15:00', '16:00'],
    ];
    for (const day of days) {
      for (const [start, end] of slots) {
        await db.execute(
          `INSERT INTO faculty_availability (faculty_id, day_of_week, start_time, end_time, is_available) VALUES (?, ?, ?, ?, 1)`,
          [newFacId, day, start, end]
        );
      }
    }

    res.status(201).json({ id: newFacId, message: 'Faculty member added successfully.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE') || msg.includes('Duplicate')) {
      res.status(409).json({ error: 'Faculty code or email already exists.' });
      return;
    }
    console.error('createFaculty error:', err);
    res.status(500).json({ error: 'Failed to create faculty record.' });
  }
}

export async function updateFaculty(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    const {
      faculty_code,
      full_name,
      department,
      email,
      contact_number,
      designation,
      password,
      subject_ids,
    } = req.body;

    if (password && password.trim().length > 0 && password.trim().length < 6) {
      res.status(400).json({ error: 'Portal password must be at least 6 characters long.' });
      return;
    }

    const existing = await db.queryOne<{ id: number; user_id: number | null; email: string }>(
      `SELECT id, user_id, email FROM faculty WHERE id = ?`,
      [id]
    );
    if (!existing) {
      res.status(404).json({ error: 'Faculty member not found.' });
      return;
    }

    const cleanEmail = (email || existing.email).trim().toLowerCase();

    await db.execute(
      `UPDATE faculty SET faculty_code = ?, full_name = ?, department = ?, email = ?, contact_number = ?, designation = ? WHERE id = ?`,
      [
        faculty_code.trim().toUpperCase(),
        full_name.trim(),
        department.trim(),
        cleanEmail,
        contact_number.trim(),
        (designation || 'Assistant Professor').trim(),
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
        await db.execute(`UPDATE users SET password_hash = ?, full_name = ?, role = 'FACULTY' WHERE id = ?`, [
          hash,
          full_name.trim(),
          existingUserByEmail.id,
        ]);
        await db.execute(`UPDATE faculty SET user_id = ? WHERE id = ?`, [existingUserByEmail.id, id]);
      } else {
        const uRes = await db.execute(
          `INSERT INTO users (username, email, password_hash, role, full_name) VALUES (?, ?, ?, 'FACULTY', ?)`,
          [cleanEmail.split('@')[0], cleanEmail, hash, full_name.trim()]
        );
        await db.execute(`UPDATE faculty SET user_id = ? WHERE id = ?`, [uRes.insertId, id]);
      }
    }

    if (Array.isArray(subject_ids)) {
      await db.execute(`DELETE FROM faculty_subjects WHERE faculty_id = ?`, [id]);
      for (const sid of subject_ids) {
        await db.execute(`INSERT INTO faculty_subjects (faculty_id, subject_id) VALUES (?, ?)`, [
          id,
          Number(sid),
        ]);
      }
    }

    res.json({ message: 'Faculty record updated successfully.' });
  } catch (err) {
    console.error('updateFaculty error:', err);
    res.status(500).json({ error: 'Failed to update faculty record.' });
  }
}

export async function deleteFaculty(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    const existing = await db.queryOne<{ id: number; user_id: number | null }>(
      `SELECT id, user_id FROM faculty WHERE id = ?`,
      [id]
    );
    if (!existing) {
      res.status(404).json({ error: 'Faculty member not found.' });
      return;
    }

    await db.execute(`DELETE FROM faculty WHERE id = ?`, [id]);
    if (existing.user_id) {
      await db.execute(`DELETE FROM users WHERE id = ?`, [existing.user_id]);
    }
    res.json({ message: 'Faculty member deleted successfully.' });
  } catch (err) {
    console.error('deleteFaculty error:', err);
    res.status(500).json({ error: 'Failed to delete faculty member.' });
  }
}

export async function updateFacultyAvailability(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    if (req.user?.role === 'FACULTY') {
      const owned = await db.queryOne<{ id: number }>(
        `SELECT id FROM faculty WHERE id = ? AND (user_id = ? OR LOWER(email) = LOWER(?))`,
        [id, req.user.userId, req.user.email]
      );
      if (!owned) {
        res.status(403).json({ error: 'You can only update your own availability schedule.' });
        return;
      }
    }
    const { slots } = req.body as {
      slots: { day_of_week: string; start_time: string; end_time: string; is_available: boolean }[];
    };

    if (!Array.isArray(slots)) {
      res.status(400).json({ error: 'Slots array is required.' });
      return;
    }

    await db.execute(`DELETE FROM faculty_availability WHERE faculty_id = ?`, [id]);
    for (const slot of slots) {
      await db.execute(
        `INSERT INTO faculty_availability (faculty_id, day_of_week, start_time, end_time, is_available) VALUES (?, ?, ?, ?, ?)`,
        [id, slot.day_of_week, slot.start_time, slot.end_time, slot.is_available ? 1 : 0]
      );
    }
    res.json({ message: 'Faculty availability updated successfully.' });
  } catch (err) {
    console.error('updateFacultyAvailability error:', err);
    res.status(500).json({ error: 'Failed to save faculty availability.' });
  }
}

export async function getFacultyPortalData(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const faculty = await db.queryOne<{ id: number; full_name: string; faculty_code: string; department: string }>(
      `SELECT * FROM faculty WHERE user_id = ? OR LOWER(email) = LOWER(?) LIMIT 1`,
      [req.user.userId, req.user.email]
    );

    if (!faculty) {
      res.status(404).json({ error: 'Faculty profile is not linked to this user account.' });
      return;
    }

    const timetable = await db.query(
      `SELECT t.*, c.course_code, c.course_name, sem.semester_name, sec.section_name,
              sub.subject_code, sub.subject_name, sub.subject_type,
              rm.room_number, rm.building, rm.floor, rm.classroom_type
       FROM timetable t
       JOIN courses c ON t.course_id = c.id
       JOIN semesters sem ON t.semester_id = sem.id
       JOIN sections sec ON t.section_id = sec.id
       JOIN subjects sub ON t.subject_id = sub.id
       JOIN classrooms rm ON t.classroom_id = rm.id
       WHERE t.faculty_id = ?
       ORDER BY t.start_time ASC`,
      [faculty.id]
    );

    const assignedSubjects = await db.query(
      `SELECT DISTINCT s.*, c.course_code, sem.semester_name
       FROM subjects s
       JOIN courses c ON s.course_id = c.id
       JOIN semesters sem ON s.semester_id = sem.id
       LEFT JOIN faculty_subjects fs ON fs.subject_id = s.id
       WHERE s.assigned_faculty_id = ? OR fs.faculty_id = ?`,
      [faculty.id, faculty.id]
    );

    const notices = await db.query(
      `SELECT * FROM notices WHERE target_role IN ('ALL', 'FACULTY') ORDER BY id DESC LIMIT 10`
    );

    res.json({
      faculty,
      timetable,
      assignedSubjects,
      notices,
    });
  } catch (err) {
    console.error('getFacultyPortalData error:', err);
    res.status(500).json({ error: 'Failed to load faculty dashboard data.' });
  }
}
