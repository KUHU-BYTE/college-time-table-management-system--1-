import { Request, Response } from 'express';
import db from '../config/db.ts';
import { AuthenticatedRequest } from '../middleware/auth.ts';

export async function listNotices(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const role = req.user?.role || 'ALL';
    const sql =
      role === 'ADMIN'
        ? `SELECT * FROM notices ORDER BY id DESC`
        : `SELECT * FROM notices WHERE target_role IN ('ALL', ?) ORDER BY id DESC`;
    const rows = role === 'ADMIN' ? await db.query(sql) : await db.query(sql, [role]);
    res.json(rows);
  } catch (err) {
    console.error('listNotices error:', err);
    res.status(500).json({ error: 'Failed to load notices.' });
  }
}

export async function createNotice(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const { title, message, target_role } = req.body;
    if (typeof title !== 'string' || typeof message !== 'string' || !title.trim() || !message.trim()) {
      res.status(400).json({ error: 'Notice title and message are required.' });
      return;
    }
    const role = typeof target_role === 'string' ? target_role.trim().toUpperCase() : 'ALL';
    if (!['ALL', 'FACULTY', 'STUDENT'].includes(role)) {
      res.status(400).json({ error: 'Invalid notice audience.' });
      return;
    }
    const result = await db.execute(
      `INSERT INTO notices (title, message, target_role, created_by) VALUES (?, ?, ?, ?)`,
      [title.trim(), message.trim(), role, req.user?.userId ?? null]
    );
    await db.execute(
      `INSERT INTO notifications (target_role, title, message, is_read) VALUES (?, ?, ?, 0)`,
      [role, `Notice: ${title.trim()}`, message.trim()]
    );
    res.status(201).json({ id: result.insertId, message: 'Notice published.' });
  } catch (err) {
    console.error('createNotice error:', err);
    res.status(500).json({ error: 'Failed to publish notice.' });
  }
}

export async function deleteNotice(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    await db.execute(`DELETE FROM notices WHERE id = ?`, [id]);
    res.json({ message: 'Notice deleted.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete notice.' });
  }
}

export async function listNotifications(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const role = req.user?.role || 'ALL';
    const sql =
      role === 'ADMIN'
        ? `SELECT * FROM notifications ORDER BY id DESC LIMIT 20`
        : `SELECT * FROM notifications WHERE target_role IN ('ALL', ?) OR user_id = ? ORDER BY id DESC LIMIT 20`;
    const rows =
      role === 'ADMIN'
        ? await db.query(sql)
        : await db.query(sql, [role, req.user?.userId ?? 0]);
    res.json(rows);
  } catch (err) {
    console.error('listNotifications error:', err);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
}

export async function markAllNotificationsRead(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const role = req.user?.role || 'ALL';
    if (role === 'ADMIN') {
      await db.execute(`UPDATE notifications SET is_read = 1`);
    } else {
      await db.execute(
        `UPDATE notifications SET is_read = 1 WHERE target_role IN ('ALL', ?) OR user_id = ?`,
        [role, req.user?.userId ?? 0]
      );
    }
    res.json({ message: 'Notifications marked as read.' });
  } catch {
    res.status(500).json({ error: 'Failed to update notifications.' });
  }
}
