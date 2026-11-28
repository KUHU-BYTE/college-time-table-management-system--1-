import db from '../config/db.ts';

export interface ConflictCheckInput {
  course_id: number;
  semester_id: number;
  section_id: number;
  day_of_week: string;
  subject_id: number;
  faculty_id: number;
  classroom_id: number;
  start_time: string;
  end_time: string;
  exclude_timetable_id?: number;
}

export interface ConflictResult {
  hasConflict: boolean;
  conflicts: string[];
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function timesOverlap(s1: string, e1: string, s2: string, e2: string): boolean {
  const a1 = timeToMinutes(s1);
  const b1 = timeToMinutes(e1);
  const a2 = timeToMinutes(s2);
  const b2 = timeToMinutes(e2);
  return a1 < b2 && a2 < b1;
}

export async function checkTimetableConflicts(input: ConflictCheckInput): Promise<ConflictResult> {
  const conflicts: string[] = [];

  if (timeToMinutes(input.start_time) >= timeToMinutes(input.end_time)) {
    conflicts.push('End time must be strictly after start time.');
    return { hasConflict: true, conflicts };
  }

  // Check classroom existence, status & capacity vs section strength
  const classroom = await db.queryOne<{
    id: number;
    room_number: string;
    capacity: number;
    availability_status: string;
  }>(`SELECT id, room_number, capacity, availability_status FROM classrooms WHERE id = ?`, [
    input.classroom_id,
  ]);

  if (!classroom) {
    conflicts.push('Selected classroom does not exist.');
  } else {
    if (classroom.availability_status !== 'Available') {
      conflicts.push(
        `Classroom ${classroom.room_number} is currently marked as "${classroom.availability_status}".`
      );
    }
    const section = await db.queryOne<{ section_name: string; strength: number }>(
      `SELECT section_name, strength FROM sections WHERE id = ?`,
      [input.section_id]
    );
    if (section && classroom.capacity < section.strength) {
      conflicts.push(
        `Classroom ${classroom.room_number} capacity (${classroom.capacity}) is smaller than ${section.section_name} strength (${section.strength}).`
      );
    }
  }

  // Check faculty availability if availability records exist for this faculty on this day
  const facAvailRows = await db.query<{
    start_time: string;
    end_time: string;
    is_available: number;
  }>(
    `SELECT start_time, end_time, is_available FROM faculty_availability WHERE faculty_id = ? AND day_of_week = ?`,
    [input.faculty_id, input.day_of_week]
  );

  if (facAvailRows.length > 0) {
    const blocked = facAvailRows.some(
      (slot) =>
        Number(slot.is_available) === 0 &&
        timesOverlap(input.start_time, input.end_time, slot.start_time, slot.end_time)
    );
    if (blocked) {
      const fac = await db.queryOne<{ full_name: string }>(
        `SELECT full_name FROM faculty WHERE id = ?`,
        [input.faculty_id]
      );
      conflicts.push(
        `${fac?.full_name || 'Faculty'} is marked unavailable on ${input.day_of_week} during ${input.start_time}–${input.end_time}.`
      );
    }
  }

  // Check overlapping timetable rows on the same day
  const existingRows = await db.query<{
    id: number;
    section_id: number;
    faculty_id: number;
    classroom_id: number;
    start_time: string;
    end_time: string;
    subject_name: string;
    faculty_name: string;
    room_number: string;
    section_name: string;
  }>(
    `SELECT t.id, t.section_id, t.faculty_id, t.classroom_id, t.start_time, t.end_time,
            sub.subject_name, f.full_name AS faculty_name, c.room_number, sec.section_name
     FROM timetable t
     JOIN subjects sub ON t.subject_id = sub.id
     JOIN faculty f ON t.faculty_id = f.id
     JOIN classrooms c ON t.classroom_id = c.id
     JOIN sections sec ON t.section_id = sec.id
     WHERE t.day_of_week = ?`,
    [input.day_of_week]
  );

  for (const row of existingRows) {
    if (input.exclude_timetable_id && Number(row.id) === Number(input.exclude_timetable_id)) {
      continue;
    }
    if (!timesOverlap(input.start_time, input.end_time, row.start_time, row.end_time)) {
      continue;
    }

    if (Number(row.faculty_id) === Number(input.faculty_id)) {
      conflicts.push(
        `Faculty conflict: ${row.faculty_name} is already teaching ${row.subject_name} (${row.section_name}) from ${row.start_time} to ${row.end_time} on ${input.day_of_week}.`
      );
    }
    if (Number(row.classroom_id) === Number(input.classroom_id)) {
      conflicts.push(
        `Classroom conflict: Room ${row.room_number} is already booked for ${row.subject_name} (${row.section_name}) from ${row.start_time} to ${row.end_time} on ${input.day_of_week}.`
      );
    }
    if (Number(row.section_id) === Number(input.section_id)) {
      conflicts.push(
        `Section conflict: ${row.section_name} already has ${row.subject_name} scheduled from ${row.start_time} to ${row.end_time} on ${input.day_of_week}.`
      );
    }
  }

  return {
    hasConflict: conflicts.length > 0,
    conflicts,
  };
}

export interface AutoGenerateOptions {
  course_id: number;
  semester_id: number;
  section_id: number;
  working_days: string[];
  day_start_time: string;
  day_end_time: string;
  break_start_time: string;
  break_end_time: string;
  clear_existing?: boolean;
  created_by?: number | null;
}

export interface AutoGenerateResult {
  success: boolean;
  createdCount: number;
  entries: Record<string, unknown>[];
  unscheduled: { subject_code: string; subject_name: string; remaining: number; reason: string }[];
  message: string;
}

export async function autoGenerateTimetable(opts: AutoGenerateOptions): Promise<AutoGenerateResult> {
  const section = await db.queryOne<{
    id: number;
    section_name: string;
    strength: number;
    course_id: number;
    semester_id: number;
  }>(`SELECT id, section_name, strength, course_id, semester_id FROM sections WHERE id = ?`, [
    opts.section_id,
  ]);

  if (!section) {
    throw new Error('Selected section was not found.');
  }

  const subjects = await db.query<{
    id: number;
    subject_code: string;
    subject_name: string;
    weekly_lectures: number;
    duration_minutes: number;
    subject_type: 'Theory' | 'Lab' | 'Tutorial';
    assigned_faculty_id: number | null;
  }>(
    `SELECT id, subject_code, subject_name, weekly_lectures, duration_minutes, subject_type, assigned_faculty_id
     FROM subjects
     WHERE course_id = ? AND semester_id = ?
     ORDER BY subject_type DESC, weekly_lectures DESC`,
    [opts.course_id, opts.semester_id]
  );

  if (subjects.length === 0) {
    throw new Error('No subjects are configured for the selected Course and Semester.');
  }

  const classrooms = await db.query<{
    id: number;
    room_number: string;
    classroom_type: string;
    capacity: number;
    availability_status: string;
  }>(
    `SELECT id, room_number, classroom_type, capacity, availability_status
     FROM classrooms
     WHERE availability_status = 'Available' AND capacity >= ?
     ORDER BY capacity ASC`,
    [section.strength]
  );

  if (classrooms.length === 0) {
    throw new Error(
      `No available classroom can accommodate ${section.section_name} (strength ${section.strength}). Increase room capacity or mark a classroom Available.`
    );
  }

  if (opts.clear_existing) {
    await db.execute(
      `DELETE FROM timetable WHERE course_id = ? AND semester_id = ? AND section_id = ?`,
      [opts.course_id, opts.semester_id, opts.section_id]
    );
  }

  // Load faculty_subjects fallback mapping
  const facSubMappings = await db.query<{ faculty_id: number; subject_id: number }>(
    `SELECT faculty_id, subject_id FROM faculty_subjects`
  );

  // Load faculty availability
  const allAvailability = await db.query<{
    faculty_id: number;
    day_of_week: string;
    start_time: string;
    end_time: string;
    is_available: number;
  }>(`SELECT faculty_id, day_of_week, start_time, end_time, is_available FROM faculty_availability`);

  // Load existing timetable slots across ALL courses/sections so faculty & rooms don't double-book
  const existingSlots = await db.query<{
    day_of_week: string;
    start_time: string;
    end_time: string;
    faculty_id: number;
    classroom_id: number;
    section_id: number;
    subject_id: number;
  }>(
    `SELECT day_of_week, start_time, end_time, faculty_id, classroom_id, section_id, subject_id FROM timetable`
  );

  // Track already-scheduled counts for this section if clear_existing = false
  const scheduledPerSubject = new Map<number, number>();
  const subjectOnDay = new Map<string, number>();
  for (const s of existingSlots) {
    if (Number(s.section_id) === Number(opts.section_id)) {
      scheduledPerSubject.set(s.subject_id, (scheduledPerSubject.get(s.subject_id) || 0) + 1);
      const key = `${s.day_of_week}:${s.subject_id}`;
      subjectOnDay.set(key, (subjectOnDay.get(key) || 0) + 1);
    }
  }

  const dayStart = timeToMinutes(opts.day_start_time || '09:00');
  const dayEnd = timeToMinutes(opts.day_end_time || '16:00');
  const breakStart = timeToMinutes(opts.break_start_time || '12:00');
  const breakEnd = timeToMinutes(opts.break_end_time || '13:00');

  const isFacultyBlocked = (facId: number, day: string, start: string, end: string): boolean => {
    const facDays = allAvailability.filter((a) => Number(a.faculty_id) === facId && a.day_of_week === day);
    if (facDays.length === 0) return false;
    return facDays.some(
      (a) => Number(a.is_available) === 0 && timesOverlap(start, end, a.start_time, a.end_time)
    );
  };

  const hasConflictInMemory = (
    day: string,
    start: string,
    end: string,
    facId: number,
    roomId: number,
    secId: number
  ): boolean => {
    return existingSlots.some(
      (slot) =>
        slot.day_of_week === day &&
        timesOverlap(start, end, slot.start_time, slot.end_time) &&
        (Number(slot.faculty_id) === facId ||
          Number(slot.classroom_id) === roomId ||
          Number(slot.section_id) === secId)
    );
  };

  const insertedIds: number[] = [];
  const unscheduled: { subject_code: string; subject_name: string; remaining: number; reason: string }[] = [];

  for (const sub of subjects) {
    const candidateFacultyIds: number[] = [];
    if (sub.assigned_faculty_id) candidateFacultyIds.push(Number(sub.assigned_faculty_id));
    for (const m of facSubMappings) {
      if (Number(m.subject_id) === Number(sub.id) && !candidateFacultyIds.includes(Number(m.faculty_id))) {
        candidateFacultyIds.push(Number(m.faculty_id));
      }
    }

    if (candidateFacultyIds.length === 0) {
      unscheduled.push({
        subject_code: sub.subject_code,
        subject_name: sub.subject_name,
        remaining: sub.weekly_lectures,
        reason: 'No faculty member is assigned to this subject.',
      });
      continue;
    }

    // Order rooms: prefer Lab rooms for Lab subjects, Lecture/Smart halls for Theory
    const orderedRooms = [...classrooms].sort((a, b) => {
      const aMatch =
        sub.subject_type === 'Lab'
          ? a.classroom_type === 'Computer Lab'
            ? 0
            : 1
          : a.classroom_type !== 'Computer Lab'
            ? 0
            : 1;
      const bMatch =
        sub.subject_type === 'Lab'
          ? b.classroom_type === 'Computer Lab'
            ? 0
            : 1
          : b.classroom_type !== 'Computer Lab'
            ? 0
            : 1;
      return aMatch - bMatch || a.capacity - b.capacity;
    });

    const alreadyScheduled = scheduledPerSubject.get(sub.id) || 0;
    let remaining = Math.max(0, Number(sub.weekly_lectures) - alreadyScheduled);
    const duration = Number(sub.duration_minutes) || 60;

    // Build candidate time slots across the week, prioritizing days with fewer lectures of this subject
    const daySlots: { day: string; start: string; end: string }[] = [];
    for (const day of opts.working_days) {
      for (let t = dayStart; t + duration <= dayEnd; t += 60) {
        const slotEnd = t + duration;
        // Skip slots overlapping break
        if (t < breakEnd && breakStart < slotEnd) {
          continue;
        }
        daySlots.push({
          day,
          start: minutesToTime(t),
          end: minutesToTime(slotEnd),
        });
      }
    }

    // Round-robin pass: first allow max 1 lecture per day per subject for balanced weekly spread,
    // then allow a 2nd slot on a day only if remaining lectures still need placement.
    for (const maxPerDay of [1, 2]) {
      if (remaining <= 0) break;

      // Sort days by fewest lectures currently scheduled for this section to spread load evenly
      const sortedSlots = [...daySlots].sort((a, b) => {
        const countA = existingSlots.filter((s) => Number(s.section_id) === opts.section_id && s.day_of_week === a.day).length;
        const countB = existingSlots.filter((s) => Number(s.section_id) === opts.section_id && s.day_of_week === b.day).length;
        if (countA !== countB) return countA - countB;
        return timeToMinutes(a.start) - timeToMinutes(b.start);
      });

      for (const slot of sortedSlots) {
        if (remaining <= 0) break;
        const daySubKey = `${slot.day}:${sub.id}`;
        if ((subjectOnDay.get(daySubKey) || 0) >= maxPerDay) continue;

        let placed = false;
        for (const facId of candidateFacultyIds) {
          if (isFacultyBlocked(facId, slot.day, slot.start, slot.end)) continue;

          for (const room of orderedRooms) {
            if (!hasConflictInMemory(slot.day, slot.start, slot.end, facId, room.id, opts.section_id)) {
              const res = await db.execute(
                `INSERT INTO timetable (course_id, semester_id, section_id, day_of_week, subject_id, faculty_id, classroom_id, start_time, end_time, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                  opts.course_id,
                  opts.semester_id,
                  opts.section_id,
                  slot.day,
                  sub.id,
                  facId,
                  room.id,
                  slot.start,
                  slot.end,
                  opts.created_by ?? null,
                ]
              );
              insertedIds.push(res.insertId);
              existingSlots.push({
                day_of_week: slot.day,
                start_time: slot.start,
                end_time: slot.end,
                faculty_id: facId,
                classroom_id: room.id,
                section_id: opts.section_id,
                subject_id: sub.id,
              });
              subjectOnDay.set(daySubKey, (subjectOnDay.get(daySubKey) || 0) + 1);
              remaining--;
              placed = true;
              break;
            }
          }
          if (placed) break;
        }
      }
    }

    if (remaining > 0) {
      unscheduled.push({
        subject_code: sub.subject_code,
        subject_name: sub.subject_name,
        remaining,
        reason: 'Insufficient conflict-free faculty/classroom slots within the selected working hours.',
      });
    }
  }

  let entries: Record<string, unknown>[] = [];
  if (insertedIds.length > 0) {
    const placeholders = insertedIds.map(() => '?').join(',');
    entries = await db.query(
      `SELECT t.*, c.course_code, c.course_name, sem.semester_name, sec.section_name,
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
       WHERE t.id IN (${placeholders})`,
      insertedIds
    );
  }

  if (insertedIds.length === 0 && unscheduled.length > 0) {
    return {
      success: false,
      createdCount: 0,
      entries: [],
      unscheduled,
      message: `Unable to schedule lectures: ${unscheduled.map((u) => `${u.subject_code} (${u.reason})`).join('; ')}`,
    };
  }

  return {
    success: true,
    createdCount: insertedIds.length,
    entries,
    unscheduled,
    message:
      unscheduled.length === 0
        ? `Successfully generated ${insertedIds.length} conflict-free timetable lectures.`
        : `Generated ${insertedIds.length} lectures. ${unscheduled.length} subject(s) had remaining unscheduled slots due to availability or room constraints.`,
  };
}
