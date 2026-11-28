import bcrypt from 'bcryptjs';
import db from '../config/db.ts';

export async function initializeDatabase(): Promise<void> {
  await db.connect();
  if (db.engine === 'sqlite') {
    await db.execRaw(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('ADMIN', 'FACULTY', 'STUDENT')),
        full_name TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS courses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        course_code TEXT NOT NULL UNIQUE,
        course_name TEXT NOT NULL,
        department TEXT NOT NULL,
        duration_years INTEGER NOT NULL DEFAULT 4,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS semesters (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        semester_number INTEGER NOT NULL,
        semester_name TEXT NOT NULL,
        UNIQUE (course_id, semester_number)
      );

      CREATE TABLE IF NOT EXISTS sections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
        section_name TEXT NOT NULL,
        strength INTEGER NOT NULL DEFAULT 60,
        UNIQUE (course_id, semester_id, section_name)
      );

      CREATE TABLE IF NOT EXISTS faculty (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NULL UNIQUE REFERENCES users(id) ON DELETE SET NULL,
        faculty_code TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        department TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        contact_number TEXT NOT NULL,
        designation TEXT DEFAULT 'Assistant Professor',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS students (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NULL UNIQUE REFERENCES users(id) ON DELETE SET NULL,
        student_code TEXT NOT NULL UNIQUE,
        enrollment_number TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        contact_number TEXT NOT NULL,
        course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
        semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE RESTRICT,
        section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS subjects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_code TEXT NOT NULL UNIQUE,
        subject_name TEXT NOT NULL,
        course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
        department TEXT NOT NULL,
        weekly_lectures INTEGER NOT NULL DEFAULT 3,
        duration_minutes INTEGER NOT NULL DEFAULT 60,
        subject_type TEXT NOT NULL DEFAULT 'Theory' CHECK (subject_type IN ('Theory', 'Lab', 'Tutorial')),
        assigned_faculty_id INTEGER NULL REFERENCES faculty(id) ON DELETE SET NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS classrooms (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_number TEXT NOT NULL UNIQUE,
        building TEXT NOT NULL,
        floor TEXT NOT NULL,
        classroom_type TEXT NOT NULL DEFAULT 'Lecture Hall' CHECK (classroom_type IN ('Lecture Hall', 'Computer Lab', 'Seminar Room', 'Smart Classroom')),
        capacity INTEGER NOT NULL DEFAULT 60,
        equipment TEXT DEFAULT 'Projector, Whiteboard',
        availability_status TEXT NOT NULL DEFAULT 'Available' CHECK (availability_status IN ('Available', 'Maintenance', 'Reserved')),
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS faculty_subjects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        faculty_id INTEGER NOT NULL REFERENCES faculty(id) ON DELETE CASCADE,
        subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        UNIQUE (faculty_id, subject_id)
      );

      CREATE TABLE IF NOT EXISTS faculty_availability (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        faculty_id INTEGER NOT NULL REFERENCES faculty(id) ON DELETE CASCADE,
        day_of_week TEXT NOT NULL CHECK (day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        is_available INTEGER NOT NULL DEFAULT 1,
        UNIQUE (faculty_id, day_of_week, start_time)
      );

      CREATE TABLE IF NOT EXISTS timetable (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
        section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
        day_of_week TEXT NOT NULL CHECK (day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
        subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        faculty_id INTEGER NOT NULL REFERENCES faculty(id) ON DELETE CASCADE,
        classroom_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS notices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        target_role TEXT NOT NULL DEFAULT 'ALL' CHECK (target_role IN ('ALL', 'ADMIN', 'FACULTY', 'STUDENT')),
        created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NULL REFERENCES users(id) ON DELETE CASCADE,
        target_role TEXT NOT NULL DEFAULT 'ALL' CHECK (target_role IN ('ALL', 'ADMIN', 'FACULTY', 'STUDENT')),
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        setting_key TEXT NOT NULL UNIQUE,
        setting_value TEXT NOT NULL,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);
  }

  await seedAcademicCatalog();
  await syncAdminFromEnvIfPresent();
}

async function seedAcademicCatalog(): Promise<void> {
  const existingCourse = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM courses');
  if (existingCourse && Number(existingCourse.cnt) > 0) {
    return;
  }

  // Courses
  await db.execute(
    `INSERT INTO courses (id, course_code, course_name, department, duration_years) VALUES
      (1, 'BTECH-CS', 'B.Tech Computer Science', 'Computer Science', 4),
      (2, 'BCA', 'Bachelor of Computer Applications', 'Computer Applications', 3),
      (3, 'BTECH-IT', 'B.Tech Information Technology', 'Information Technology', 4)`
  );

  // Semesters
  await db.execute(
    `INSERT INTO semesters (id, course_id, semester_number, semester_name) VALUES
      (1, 1, 1, 'Semester 1'),
      (2, 1, 3, 'Semester 3'),
      (3, 1, 5, 'Semester 5'),
      (4, 2, 3, 'Semester 3'),
      (5, 3, 3, 'Semester 3')`
  );

  // Sections
  await db.execute(
    `INSERT INTO sections (id, course_id, semester_id, section_name, strength) VALUES
      (1, 1, 2, 'Section A', 55),
      (2, 1, 2, 'Section B', 52),
      (3, 1, 3, 'Section A', 50),
      (4, 2, 4, 'Section A', 45),
      (5, 3, 5, 'Section A', 54)`
  );

  // Faculty
  await db.execute(
    `INSERT INTO faculty (id, faculty_code, full_name, department, email, contact_number, designation) VALUES
      (1, 'FAC-101', 'Dr. Arvind Mehta', 'Computer Science', 'faculty1@college.edu', '+91 98100 11221', 'Professor'),
      (2, 'FAC-102', 'Prof. Sneha Iyer', 'Computer Science', 'sneha.iyer@college.edu', '+91 98100 11222', 'Associate Professor'),
      (3, 'FAC-103', 'Dr. Rajesh Nair', 'Information Technology', 'rajesh.nair@college.edu', '+91 98100 11223', 'Professor'),
      (4, 'FAC-104', 'Prof. Kavita Deshmukh', 'Computer Applications', 'kavita.d@college.edu', '+91 98100 11224', 'Assistant Professor'),
      (5, 'FAC-105', 'Prof. Vikram Malhotra', 'Computer Science', 'vikram.m@college.edu', '+91 98100 11225', 'Assistant Professor'),
      (6, 'FAC-106', 'Dr. Priya Raman', 'Mathematics', 'priya.r@college.edu', '+91 98100 11226', 'Associate Professor')`
  );

  // Classrooms
  await db.execute(
    `INSERT INTO classrooms (id, room_number, building, floor, classroom_type, capacity, equipment, availability_status) VALUES
      (1, 'LH-201', 'Academic Block A', '2nd Floor', 'Lecture Hall', 70, 'Smart Board, Projector, Audio System', 'Available'),
      (2, 'LH-202', 'Academic Block A', '2nd Floor', 'Lecture Hall', 65, 'Projector, Whiteboard', 'Available'),
      (3, 'LAB-101', 'Computing Wing', '1st Floor', 'Computer Lab', 60, '60 Workstations, Dual Monitors, Projector', 'Available'),
      (4, 'SC-301', 'Academic Block B', '3rd Floor', 'Smart Classroom', 60, 'Interactive Display, Video Conferencing', 'Available'),
      (5, 'LAB-102', 'Computing Wing', '1st Floor', 'Computer Lab', 55, '55 Workstations, Network Rack, Projector', 'Available'),
      (6, 'SR-401', 'Academic Block B', '4th Floor', 'Seminar Room', 45, 'Conference Audio, 4K Display', 'Available')`
  );

  // Subjects
  await db.execute(
    `INSERT INTO subjects (id, subject_code, subject_name, course_id, semester_id, department, weekly_lectures, duration_minutes, subject_type, assigned_faculty_id) VALUES
      (1, 'CS301', 'Data Structures & Algorithms', 1, 2, 'Computer Science', 4, 60, 'Theory', 1),
      (2, 'CS302', 'Database Management Systems', 1, 2, 'Computer Science', 3, 60, 'Theory', 2),
      (3, 'CS303', 'Operating Systems', 1, 2, 'Computer Science', 3, 60, 'Theory', 5),
      (4, 'CS304', 'Computer Networks', 1, 2, 'Computer Science', 3, 60, 'Theory', 3),
      (5, 'CS305L', 'DBMS & SQL Lab', 1, 2, 'Computer Science', 2, 60, 'Lab', 2),
      (6, 'MA301', 'Discrete Mathematics', 1, 2, 'Mathematics', 3, 60, 'Theory', 6),
      (7, 'CS501', 'Software Engineering', 1, 3, 'Computer Science', 3, 60, 'Theory', 1),
      (8, 'CS502', 'Artificial Intelligence', 1, 3, 'Computer Science', 3, 60, 'Theory', 5),
      (9, 'BCA301', 'Web Application Development', 2, 4, 'Computer Applications', 4, 60, 'Theory', 4),
      (10, 'IT301', 'Cloud Architecture', 3, 5, 'Information Technology', 3, 60, 'Theory', 3)`
  );

  // Faculty-Subjects mapping
  await db.execute(
    `INSERT INTO faculty_subjects (faculty_id, subject_id) VALUES
      (1, 1), (1, 7),
      (2, 2), (2, 5),
      (5, 3), (5, 8),
      (3, 4), (3, 10),
      (6, 6),
      (4, 9)`
  );

  // Default Faculty Availability (Mon-Fri 09:00-16:00 excluding 12:00-13:00 break)
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const slots = [
    ['09:00', '10:00'],
    ['10:00', '11:00'],
    ['11:00', '12:00'],
    ['13:00', '14:00'],
    ['14:00', '15:00'],
    ['15:00', '16:00'],
  ];
  for (let facId = 1; facId <= 6; facId++) {
    for (const day of days) {
      for (const [start, end] of slots) {
        await db.execute(
          `INSERT INTO faculty_availability (faculty_id, day_of_week, start_time, end_time, is_available) VALUES (?, ?, ?, ?, 1)`,
          [facId, day, start, end]
        );
      }
    }
  }

  // Students
  await db.execute(
    `INSERT INTO students (id, student_code, enrollment_number, full_name, email, contact_number, course_id, semester_id, section_id) VALUES
      (1, 'STU-2026-001', 'EN2026CS001', 'Aarav Sharma', 'student1@college.edu', '+91 98200 22101', 1, 2, 1),
      (2, 'STU-2026-002', 'EN2026CS002', 'Diya Verma', 'diya.verma@college.edu', '+91 98200 22102', 1, 2, 1),
      (3, 'STU-2026-003', 'EN2026CS003', 'Rohan Kulkarni', 'rohan.k@college.edu', '+91 98200 22103', 1, 2, 2),
      (4, 'STU-2026-004', 'EN2026CS004', 'Ananya Patel', 'ananya.p@college.edu', '+91 98200 22104', 1, 3, 3),
      (5, 'STU-2026-005', 'EN2026BCA01', 'Kabir Joshi', 'kabir.j@college.edu', '+91 98200 22105', 2, 4, 4),
      (6, 'STU-2026-006', 'EN2026IT001', 'Meera Krishnan', 'meera.k@college.edu', '+91 98200 22106', 3, 5, 5),
      (7, 'STU-2026-007', 'EN2026CS005', 'Siddharth Rao', 'siddharth.r@college.edu', '+91 98200 22107', 1, 2, 1),
      (8, 'STU-2026-008', 'EN2026CS006', 'Ishita Gupta', 'ishita.g@college.edu', '+91 98200 22108', 1, 2, 2)`
  );

  // Conflict-free initial Timetable entries
  await db.execute(
    `INSERT INTO timetable (course_id, semester_id, section_id, day_of_week, subject_id, faculty_id, classroom_id, start_time, end_time) VALUES
      (1, 2, 1, 'Monday', 1, 1, 1, '09:00', '10:00'),
      (1, 2, 1, 'Monday', 2, 2, 1, '10:00', '11:00'),
      (1, 2, 1, 'Monday', 3, 5, 2, '11:00', '12:00'),
      (1, 2, 1, 'Monday', 5, 2, 3, '13:00', '14:00'),
      (1, 2, 1, 'Tuesday', 4, 3, 1, '09:00', '10:00'),
      (1, 2, 1, 'Tuesday', 6, 6, 4, '10:00', '11:00'),
      (1, 2, 1, 'Tuesday', 1, 1, 1, '11:00', '12:00'),
      (1, 2, 1, 'Wednesday', 2, 2, 1, '09:00', '10:00'),
      (1, 2, 1, 'Wednesday', 3, 5, 2, '10:00', '11:00'),
      (1, 2, 1, 'Wednesday', 6, 6, 4, '13:00', '14:00'),
      (1, 2, 1, 'Thursday', 1, 1, 1, '09:00', '10:00'),
      (1, 2, 1, 'Thursday', 4, 3, 2, '10:00', '11:00'),
      (1, 2, 1, 'Thursday', 5, 2, 3, '14:00', '15:00'),
      (1, 2, 1, 'Friday', 3, 5, 1, '09:00', '10:00'),
      (1, 2, 1, 'Friday', 2, 2, 4, '10:00', '11:00'),
      (1, 2, 1, 'Friday', 4, 3, 2, '11:00', '12:00'),
      (1, 2, 2, 'Monday', 2, 2, 2, '09:00', '10:00'),
      (1, 2, 2, 'Monday', 1, 1, 2, '10:00', '11:00'),
      (1, 2, 2, 'Tuesday', 5, 2, 5, '09:00', '10:00'),
      (1, 3, 3, 'Monday', 7, 1, 4, '11:00', '12:00'),
      (1, 3, 3, 'Wednesday', 8, 5, 4, '11:00', '12:00'),
      (2, 4, 4, 'Monday', 9, 4, 6, '09:00', '10:00'),
      (3, 5, 5, 'Tuesday', 10, 3, 4, '11:00', '12:00')`
  );

  // Notices
  await db.execute(
    `INSERT INTO notices (title, message, target_role) VALUES
      ('Fall Semester Academic Schedule Published', 'All departments have finalized core lecture timings for Semester 3 and Semester 5. Please check room assignments before 09:00 AM.', 'ALL'),
      ('Database Systems Lab Slot Relocation', 'CS305L practical sessions for Section A have been assigned to Computing Wing LAB-101 with dual-monitor workstations.', 'STUDENT'),
      ('Faculty Availability Update Window', 'Faculty members are requested to review their weekly availability slots before next Monday automatic scheduling.', 'FACULTY'),
      ('Academic Audit & Zero-Conflict Verification', 'Automated conflict detection is active across all classrooms, faculty schedules, and student sections.', 'ADMIN')`
  );

  // Notifications
  await db.execute(
    `INSERT INTO notifications (target_role, title, message, is_read) VALUES
      ('ALL', 'Timetable Published', 'Fall 2026 weekly academic timetable has been published without conflicts.', 0),
      ('FACULTY', 'Room Assignment Confirmed', 'Dr. Arvind Mehta assigned to LH-201 for Data Structures & Algorithms (CS301).', 0),
      ('STUDENT', 'Lab Session Scheduled', 'DBMS & SQL Lab (CS305L) scheduled in LAB-101 on Monday and Thursday.', 0)`
  );

  // Settings
  await db.execute(
    `INSERT INTO settings (setting_key, setting_value) VALUES
      ('college_name', 'St. Xavier Institute of Technology'),
      ('academic_year', '2026-2027'),
      ('working_days', 'Monday,Tuesday,Wednesday,Thursday,Friday'),
      ('day_start_time', '09:00'),
      ('day_end_time', '16:00'),
      ('break_start_time', '12:00'),
      ('break_end_time', '13:00'),
      ('lecture_duration', '60')`
  );
}

async function syncAdminFromEnvIfPresent(): Promise<void> {
  const envAdminPass = process.env.ADMIN_PASSWORD?.trim();
  if (!envAdminPass) return;

  const existingAdmin = await db.queryOne<{ id: number }>(
    `SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1`
  );
  const hash = await bcrypt.hash(envAdminPass, 10);

  if (existingAdmin) {
    await db.execute(`UPDATE users SET password_hash = ? WHERE id = ?`, [hash, existingAdmin.id]);
  } else {
    await db.execute(
      `INSERT INTO users (username, email, password_hash, role, full_name) VALUES ('admin', 'admin@college.edu', ?, 'ADMIN', 'System Administrator')`,
      [hash]
    );
  }

  // Also ensure sample Faculty #1 and Student #1 accounts are provisioned and linked if not yet created
  const existingFacUser = await db.queryOne<{ id: number }>(
    `SELECT id FROM users WHERE role = 'FACULTY' LIMIT 1`
  );
  if (!existingFacUser) {
    const fac1 = await db.queryOne<{ id: number; full_name: string; email: string }>(
      `SELECT id, full_name, email FROM faculty ORDER BY id ASC LIMIT 1`
    );
    if (fac1) {
      const existingByEmail = await db.queryOne<{ id: number }>(
        `SELECT id FROM users WHERE LOWER(email) = LOWER(?)`,
        [fac1.email]
      );
      let facUserId = existingByEmail?.id;
      if (!facUserId) {
        const res = await db.execute(
          `INSERT INTO users (username, email, password_hash, role, full_name) VALUES (?, ?, ?, 'FACULTY', ?)`,
          ['faculty1', fac1.email.toLowerCase(), hash, fac1.full_name]
        );
        facUserId = res.insertId;
      }
      await db.execute(`UPDATE faculty SET user_id = ? WHERE id = ?`, [facUserId, fac1.id]);
    }
  }

  const existingStuUser = await db.queryOne<{ id: number }>(
    `SELECT id FROM users WHERE role = 'STUDENT' LIMIT 1`
  );
  if (!existingStuUser) {
    const stu1 = await db.queryOne<{ id: number; full_name: string; email: string }>(
      `SELECT id, full_name, email FROM students ORDER BY id ASC LIMIT 1`
    );
    if (stu1) {
      const existingByEmail = await db.queryOne<{ id: number }>(
        `SELECT id FROM users WHERE LOWER(email) = LOWER(?)`,
        [stu1.email]
      );
      let stuUserId = existingByEmail?.id;
      if (!stuUserId) {
        const res = await db.execute(
          `INSERT INTO users (username, email, password_hash, role, full_name) VALUES (?, ?, ?, 'STUDENT', ?)`,
          ['student1', stu1.email.toLowerCase(), hash, stu1.full_name]
        );
        stuUserId = res.insertId;
      }
      await db.execute(`UPDATE students SET user_id = ? WHERE id = ?`, [stuUserId, stu1.id]);
    }
  }
}
