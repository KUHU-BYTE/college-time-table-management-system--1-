import { Request, Response } from 'express';
import db from '../config/db.ts';

export async function getSettings(_req: Request, res: Response): Promise<void> {
  try {
    const rows = await db.query<{ setting_key: string; setting_value: string }>(
      `SELECT setting_key, setting_value FROM settings`
    );
    const settingsObj: Record<string, string> = {};
    for (const r of rows) {
      settingsObj[r.setting_key] = r.setting_value;
    }
    res.json(settingsObj);
  } catch (err) {
    console.error('getSettings error:', err);
    res.status(500).json({ error: 'Failed to fetch settings.' });
  }
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  try {
    const payload = req.body as Record<string, string>;
    for (const [key, value] of Object.entries(payload)) {
      if (!key) continue;
      const existing = await db.queryOne(`SELECT id FROM settings WHERE setting_key = ?`, [key]);
      if (existing) {
        await db.execute(`UPDATE settings SET setting_value = ? WHERE setting_key = ?`, [
          String(value),
          key,
        ]);
      } else {
        await db.execute(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)`, [
          key,
          String(value),
        ]);
      }
    }
    res.json({ message: 'Institution settings saved successfully.' });
  } catch (err) {
    console.error('updateSettings error:', err);
    res.status(500).json({ error: 'Failed to update settings.' });
  }
}
