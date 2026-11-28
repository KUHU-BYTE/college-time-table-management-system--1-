import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import db from '../config/db.ts';
import { AuthenticatedRequest, signToken, UserRole } from '../middleware/auth.ts';

export async function getSetupStatus(_req: Request, res: Response): Promise<void> {
  try {
    const countRow = await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM users`);
    const needsSetup = !countRow || Number(countRow.cnt) === 0;
    res.json({
      needsSetup,
      engine: db.engine,
    });
  } catch (err) {
    console.error('getSetupStatus error:', err);
    res.status(500).json({ error: 'Failed to check system setup status.' });
  }
}

export async function bootstrapSystem(req: Request, res: Response): Promise<void> {
  try {
    const existingCount = await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM users`);
    if (existingCount && Number(existingCount.cnt) > 0) {
      res.status(403).json({ error: 'Initial setup has already been completed. Please sign in.' });
      return;
    }

    const { email, fullName, password, seedDemoAccounts } = req.body as {
      email?: string;
      fullName?: string;
      password?: string;
      seedDemoAccounts?: boolean;
    };

    const cleanEmail = (email || 'admin@college.edu').trim().toLowerCase();
    const cleanName = (fullName || 'Dr. S. K. Sharma (Admin)').trim();
    const cleanPassword = (password || '').trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid administrator email address.' });
      return;
    }
    if (cleanPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const passwordHash = await bcrypt.hash(cleanPassword, 10);

    const adminInsert = await db.execute(
      `INSERT INTO users (username, email, password_hash, role, full_name) VALUES (?, ?, ?, 'ADMIN', ?)`,
      [cleanEmail.split('@')[0], cleanEmail, passwordHash, cleanName]
    );

    if (seedDemoAccounts) {
      // Link seeded Faculty #1 (faculty1@college.edu) and Student #1 (student1@college.edu)
      const fac1 = await db.queryOne<{ id: number; full_name: string; email: string }>(
        `SELECT id, full_name, email FROM faculty WHERE id = 1`
      );
      if (fac1) {
        const facUser = await db.execute(
          `INSERT INTO users (username, email, password_hash, role, full_name) VALUES (?, ?, ?, 'FACULTY', ?)`,
          ['faculty1', fac1.email.toLowerCase(), passwordHash, fac1.full_name]
        );
        await db.execute(`UPDATE faculty SET user_id = ? WHERE id = ?`, [facUser.insertId, fac1.id]);
      }

      const stu1 = await db.queryOne<{ id: number; full_name: string; email: string }>(
        `SELECT id, full_name, email FROM students WHERE id = 1`
      );
      if (stu1) {
        const stuUser = await db.execute(
          `INSERT INTO users (username, email, password_hash, role, full_name) VALUES (?, ?, ?, 'STUDENT', ?)`,
          ['student1', stu1.email.toLowerCase(), passwordHash, stu1.full_name]
        );
        await db.execute(`UPDATE students SET user_id = ? WHERE id = ?`, [stuUser.insertId, stu1.id]);
      }
    }

    const token = signToken({
      userId: adminInsert.insertId,
      email: cleanEmail,
      username: cleanEmail.split('@')[0],
      role: 'ADMIN',
      fullName: cleanName,
    });

    res.status(201).json({
      message: 'College Time Table Management System initialized successfully.',
      token,
      user: {
        id: adminInsert.insertId,
        email: cleanEmail,
        username: cleanEmail.split('@')[0],
        role: 'ADMIN',
        fullName: cleanName,
      },
    });
  } catch (err) {
    console.error('bootstrapSystem error:', err);
    res.status(500).json({ error: 'Failed to initialize administrator account.' });
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { identifier, password, role } = req.body as {
      identifier?: string;
      password?: string;
      role?: UserRole;
    };

    const cleanId = (identifier || '').trim().toLowerCase();
    const cleanPass = password || '';

    if (!cleanId || !cleanPass) {
      res.status(400).json({ error: 'Email/username and password are required.' });
      return;
    }

    let user = await db.queryOne<{
      id: number;
      username: string;
      email: string;
      password_hash: string;
      role: UserRole;
      full_name: string;
      is_active: number;
    }>(
      `SELECT id, username, email, password_hash, role, full_name, is_active
       FROM users
       WHERE LOWER(email) = ? OR LOWER(username) = ?
       LIMIT 1`,
      [cleanId, cleanId]
    );

    // Allow Faculty to sign in using Faculty Code (e.g., FAC-101)
    if (!user && (!role || role === 'FACULTY')) {
      const facMatch = await db.queryOne<{ user_id: number | null; email: string }>(
        `SELECT user_id, email FROM faculty WHERE LOWER(faculty_code) = ? OR LOWER(email) = ? LIMIT 1`,
        [cleanId, cleanId]
      );
      if (facMatch) {
        if (facMatch.user_id) {
          user = await db.queryOne(
            `SELECT id, username, email, password_hash, role, full_name, is_active FROM users WHERE id = ?`,
            [facMatch.user_id]
          );
        } else {
          res.status(403).json({
            error:
              'Portal password is not yet set for this Faculty account. Ask the Administrator to set a password in Faculty Management.',
          });
          return;
        }
      }
    }

    // Allow Student to sign in using Student Code or Enrollment Number (e.g., STU-2026-001 / EN2026CS001)
    if (!user && (!role || role === 'STUDENT')) {
      const stuMatch = await db.queryOne<{ user_id: number | null; email: string }>(
        `SELECT user_id, email FROM students WHERE LOWER(student_code) = ? OR LOWER(enrollment_number) = ? OR LOWER(email) = ? LIMIT 1`,
        [cleanId, cleanId, cleanId]
      );
      if (stuMatch) {
        if (stuMatch.user_id) {
          user = await db.queryOne(
            `SELECT id, username, email, password_hash, role, full_name, is_active FROM users WHERE id = ?`,
            [stuMatch.user_id]
          );
        } else {
          res.status(403).json({
            error:
              'Portal password is not yet set for this Student account. Ask the Administrator to set a password in Student Management.',
          });
          return;
        }
      }
    }

    if (!user) {
      res.status(401).json({ error: 'Invalid email/username or password.' });
      return;
    }

    if (Number(user.is_active) === 0) {
      res.status(403).json({ error: 'This account has been deactivated. Contact the Administrator.' });
      return;
    }

    if (role && user.role !== role) {
      res.status(403).json({
        error: `This account belongs to the ${user.role} portal. Please select the ${user.role} login tab.`,
      });
      return;
    }

    const isMatch = await bcrypt.compare(cleanPass, user.password_hash);
    if (!isMatch) {
      res.status(401).json({ error: 'Invalid email/username or password.' });
      return;
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      fullName: user.full_name,
    });

    res.json({
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
        fullName: user.full_name,
      },
    });
  } catch (err) {
    console.error('login error:', err);
    res.status(500).json({ error: 'Authentication failed due to a server error.' });
  }
}

export async function logout(_req: Request, res: Response): Promise<void> {
  res.json({ message: 'Logged out successfully.' });
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const user = await db.queryOne<{
      id: number;
      username: string;
      email: string;
      role: UserRole;
      full_name: string;
      created_at: string;
    }>(`SELECT id, username, email, role, full_name, created_at FROM users WHERE id = ?`, [
      req.user.userId,
    ]);
    if (!user) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    let profile: Record<string, unknown> | null = null;
    if (user.role === 'FACULTY') {
      profile = await db.queryOne(
        `SELECT * FROM faculty WHERE user_id = ? OR LOWER(email) = LOWER(?)`,
        [user.id, user.email]
      );
    } else if (user.role === 'STUDENT') {
      profile = await db.queryOne(
        `SELECT s.*, c.course_code, c.course_name, sem.semester_name, sec.section_name
         FROM students s
         JOIN courses c ON s.course_id = c.id
         JOIN semesters sem ON s.semester_id = sem.id
         JOIN sections sec ON s.section_id = sec.id
         WHERE s.user_id = ? OR LOWER(s.email) = LOWER(?)`,
        [user.id, user.email]
      );
    }

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        fullName: user.full_name,
        createdAt: user.created_at,
      },
      profile,
    });
  } catch (err) {
    console.error('getMe error:', err);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
}

export async function changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (!currentPassword || !newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'Provide current password and a new password (min 6 characters).' });
      return;
    }

    const user = await db.queryOne<{ id: number; password_hash: string }>(
      `SELECT id, password_hash FROM users WHERE id = ?`,
      [req.user.userId]
    );
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await db.execute(`UPDATE users SET password_hash = ? WHERE id = ?`, [nextHash, user.id]);
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    console.error('changePassword error:', err);
    res.status(500).json({ error: 'Failed to update password.' });
  }
}

export async function forgotPasswordRequest(req: Request, res: Response): Promise<void> {
  try {
    const { email } = req.body as { email?: string };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Please provide a valid institutional email address.' });
      return;
    }

    const user = await db.queryOne<{ id: number; full_name: string }>(
      `SELECT id, full_name FROM users WHERE LOWER(email) = ?`,
      [cleanEmail]
    );

    if (user) {
      await db.execute(
        `INSERT INTO notifications (target_role, title, message, is_read) VALUES ('ADMIN', 'Password Reset Requested', ?, 0)`,
        [`User ${user.full_name} (${cleanEmail}) requested a password reset from the login screen.`]
      );
    }

    // Generic non-enumerating success message
    res.json({
      message:
        'If an account matches that email, the College Administrator has been notified to issue a temporary reset.',
    });
  } catch (err) {
    console.error('forgotPasswordRequest error:', err);
    res.status(500).json({ error: 'Unable to submit password reset request.' });
  }
}
