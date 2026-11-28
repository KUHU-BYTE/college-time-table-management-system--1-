import { Request, Response } from 'express';
import db from '../config/db.ts';

export async function listClassrooms(req: Request, res: Response): Promise<void> {
  try {
    const search = (req.query.search as string)?.trim() || '';
    let sql = `SELECT * FROM classrooms`;
    const params: string[] = [];

    if (search) {
      sql += ` WHERE room_number LIKE ? OR building LIKE ? OR classroom_type LIKE ? OR equipment LIKE ?`;
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }

    sql += ` ORDER BY room_number ASC`;
    const rows = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('listClassrooms error:', err);
    res.status(500).json({ error: 'Failed to load classrooms.' });
  }
}

export async function createClassroom(req: Request, res: Response): Promise<void> {
  try {
    const {
      room_number,
      building,
      floor,
      classroom_type,
      capacity,
      equipment,
      availability_status,
    } = req.body;

    if (!room_number || !building || !floor || !capacity) {
      res.status(400).json({ error: 'Room number, building, floor, and capacity are required.' });
      return;
    }

    const result = await db.execute(
      `INSERT INTO classrooms (room_number, building, floor, classroom_type, capacity, equipment, availability_status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        room_number.trim().toUpperCase(),
        building.trim(),
        floor.trim(),
        classroom_type || 'Lecture Hall',
        Number(capacity),
        (equipment || 'Projector, Whiteboard').trim(),
        availability_status || 'Available',
      ]
    );

    res.status(201).json({ id: result.insertId, message: 'Classroom added successfully.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE') || msg.includes('Duplicate')) {
      res.status(409).json({ error: 'A classroom with this room number already exists.' });
      return;
    }
    console.error('createClassroom error:', err);
    res.status(500).json({ error: 'Failed to create classroom.' });
  }
}

export async function updateClassroom(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    const {
      room_number,
      building,
      floor,
      classroom_type,
      capacity,
      equipment,
      availability_status,
    } = req.body;

    const existing = await db.queryOne(`SELECT id FROM classrooms WHERE id = ?`, [id]);
    if (!existing) {
      res.status(404).json({ error: 'Classroom not found.' });
      return;
    }

    await db.execute(
      `UPDATE classrooms
       SET room_number = ?, building = ?, floor = ?, classroom_type = ?, capacity = ?, equipment = ?, availability_status = ?
       WHERE id = ?`,
      [
        room_number.trim().toUpperCase(),
        building.trim(),
        floor.trim(),
        classroom_type || 'Lecture Hall',
        Number(capacity),
        (equipment || '').trim(),
        availability_status || 'Available',
        id,
      ]
    );

    res.json({ message: 'Classroom updated successfully.' });
  } catch (err) {
    console.error('updateClassroom error:', err);
    res.status(500).json({ error: 'Failed to update classroom.' });
  }
}

export async function deleteClassroom(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    const result = await db.execute(`DELETE FROM classrooms WHERE id = ?`, [id]);
    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Classroom not found.' });
      return;
    }
    res.json({ message: 'Classroom deleted successfully.' });
  } catch (err) {
    console.error('deleteClassroom error:', err);
    res.status(500).json({ error: 'Failed to delete classroom.' });
  }
}
