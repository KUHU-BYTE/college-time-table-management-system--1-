-- =============================================================================
-- COLLEGE TIME TABLE MANAGEMENT SYSTEM
-- Database: college_timetable_db (MySQL 8.0+ / MySQL Workbench)
-- =============================================================================

CREATE DATABASE IF NOT EXISTS college_timetable_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE college_timetable_db;

-- 1. USERS TABLE (Authentication & Role-Based Access Control)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'FACULTY', 'STUDENT') NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_email (email)
) ENGINE=InnoDB;

-- 2. COURSES TABLE
CREATE TABLE IF NOT EXISTS courses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course_code VARCHAR(20) NOT NULL UNIQUE,
  course_name VARCHAR(150) NOT NULL,
  department VARCHAR(100) NOT NULL,
  duration_years INT NOT NULL DEFAULT 4,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. SEMESTERS TABLE
CREATE TABLE IF NOT EXISTS semesters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course_id INT NOT NULL,
  semester_number INT NOT NULL,
  semester_name VARCHAR(50) NOT NULL,
  UNIQUE KEY uq_course_semester (course_id, semester_number),
  CONSTRAINT fk_semesters_course
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. SECTIONS TABLE
CREATE TABLE IF NOT EXISTS sections (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course_id INT NOT NULL,
  semester_id INT NOT NULL,
  section_name VARCHAR(20) NOT NULL,
  strength INT NOT NULL DEFAULT 60,
  UNIQUE KEY uq_course_sem_sec (course_id, semester_id, section_name),
  CONSTRAINT fk_sections_course
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  CONSTRAINT fk_sections_semester
    FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. FACULTY TABLE
CREATE TABLE IF NOT EXISTS faculty (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL UNIQUE,
  faculty_code VARCHAR(30) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  department VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  contact_number VARCHAR(30) NOT NULL,
  designation VARCHAR(100) DEFAULT 'Assistant Professor',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_faculty_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_faculty_dept (department)
) ENGINE=InnoDB;

-- 6. STUDENTS TABLE
CREATE TABLE IF NOT EXISTS students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL UNIQUE,
  student_code VARCHAR(30) NOT NULL UNIQUE,
  enrollment_number VARCHAR(50) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  contact_number VARCHAR(30) NOT NULL,
  course_id INT NOT NULL,
  semester_id INT NOT NULL,
  section_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_students_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_students_course
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE RESTRICT,
  CONSTRAINT fk_students_semester
    FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE RESTRICT,
  CONSTRAINT fk_students_section
    FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE RESTRICT,
  INDEX idx_students_class (course_id, semester_id, section_id)
) ENGINE=InnoDB;

-- 7. SUBJECTS TABLE
CREATE TABLE IF NOT EXISTS subjects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subject_code VARCHAR(30) NOT NULL UNIQUE,
  subject_name VARCHAR(150) NOT NULL,
  course_id INT NOT NULL,
  semester_id INT NOT NULL,
  department VARCHAR(100) NOT NULL,
  weekly_lectures INT NOT NULL DEFAULT 3,
  duration_minutes INT NOT NULL DEFAULT 60,
  subject_type ENUM('Theory', 'Lab', 'Tutorial') NOT NULL DEFAULT 'Theory',
  assigned_faculty_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_subjects_course
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  CONSTRAINT fk_subjects_semester
    FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE CASCADE,
  CONSTRAINT fk_subjects_faculty
    FOREIGN KEY (assigned_faculty_id) REFERENCES faculty(id) ON DELETE SET NULL,
  INDEX idx_subjects_course_sem (course_id, semester_id)
) ENGINE=InnoDB;

-- 8. CLASSROOMS TABLE
CREATE TABLE IF NOT EXISTS classrooms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  room_number VARCHAR(30) NOT NULL UNIQUE,
  building VARCHAR(100) NOT NULL,
  floor VARCHAR(30) NOT NULL,
  classroom_type ENUM('Lecture Hall', 'Computer Lab', 'Seminar Room', 'Smart Classroom') NOT NULL DEFAULT 'Lecture Hall',
  capacity INT NOT NULL DEFAULT 60,
  equipment VARCHAR(255) DEFAULT 'Projector, Whiteboard',
  availability_status ENUM('Available', 'Maintenance', 'Reserved') NOT NULL DEFAULT 'Available',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_classrooms_status (availability_status)
) ENGINE=InnoDB;

-- 9. FACULTY_SUBJECTS TABLE (Many-to-Many Faculty <-> Subjects)
CREATE TABLE IF NOT EXISTS faculty_subjects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  subject_id INT NOT NULL,
  UNIQUE KEY uq_faculty_subject (faculty_id, subject_id),
  CONSTRAINT fk_fs_faculty
    FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE,
  CONSTRAINT fk_fs_subject
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. FACULTY_AVAILABILITY TABLE
CREATE TABLE IF NOT EXISTS faculty_availability (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  day_of_week ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday') NOT NULL,
  start_time VARCHAR(5) NOT NULL,
  end_time VARCHAR(5) NOT NULL,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_fac_day_time (faculty_id, day_of_week, start_time),
  CONSTRAINT fk_fa_faculty
    FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. TIMETABLE TABLE
CREATE TABLE IF NOT EXISTS timetable (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course_id INT NOT NULL,
  semester_id INT NOT NULL,
  section_id INT NOT NULL,
  day_of_week ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday') NOT NULL,
  subject_id INT NOT NULL,
  faculty_id INT NOT NULL,
  classroom_id INT NOT NULL,
  start_time VARCHAR(5) NOT NULL,
  end_time VARCHAR(5) NOT NULL,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tt_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  CONSTRAINT fk_tt_semester FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE CASCADE,
  CONSTRAINT fk_tt_section FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE,
  CONSTRAINT fk_tt_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_tt_faculty FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE,
  CONSTRAINT fk_tt_classroom FOREIGN KEY (classroom_id) REFERENCES classrooms(id) ON DELETE CASCADE,
  CONSTRAINT fk_tt_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_tt_day_time (day_of_week, start_time, end_time),
  INDEX idx_tt_section (section_id, day_of_week),
  INDEX idx_tt_faculty (faculty_id, day_of_week),
  INDEX idx_tt_classroom (classroom_id, day_of_week)
) ENGINE=InnoDB;

-- 12. NOTICES TABLE
CREATE TABLE IF NOT EXISTS notices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  target_role ENUM('ALL', 'ADMIN', 'FACULTY', 'STUDENT') NOT NULL DEFAULT 'ALL',
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notices_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 13. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  target_role ENUM('ALL', 'ADMIN', 'FACULTY', 'STUDENT') NOT NULL DEFAULT 'ALL',
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 14. SETTINGS TABLE
CREATE TABLE IF NOT EXISTS settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(100) NOT NULL UNIQUE,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =============================================================================
-- SAMPLE SEED DATA (Academic Catalog, Faculty, Classrooms, Students, Timetable)
-- =============================================================================

INSERT IGNORE INTO courses (id, course_code, course_name, department, duration_years) VALUES
  (1, 'BTECH-CS', 'B.Tech Computer Science', 'Computer Science', 4),
  (2, 'BCA', 'Bachelor of Computer Applications', 'Computer Applications', 3),
  (3, 'BTECH-IT', 'B.Tech Information Technology', 'Information Technology', 4);

INSERT IGNORE INTO semesters (id, course_id, semester_number, semester_name) VALUES
  (1, 1, 1, 'Semester 1'),
  (2, 1, 3, 'Semester 3'),
  (3, 1, 5, 'Semester 5'),
  (4, 2, 3, 'Semester 3'),
  (5, 3, 3, 'Semester 3');

INSERT IGNORE INTO sections (id, course_id, semester_id, section_name, strength) VALUES
  (1, 1, 2, 'Section A', 55),
  (2, 1, 2, 'Section B', 52),
  (3, 1, 3, 'Section A', 50),
  (4, 2, 4, 'Section A', 45),
  (5, 3, 5, 'Section A', 54);

INSERT IGNORE INTO faculty (id, faculty_code, full_name, department, email, contact_number, designation) VALUES
  (1, 'FAC-101', 'Dr. Arvind Mehta', 'Computer Science', 'faculty1@college.edu', '+91 98100 11221', 'Professor'),
  (2, 'FAC-102', 'Prof. Sneha Iyer', 'Computer Science', 'sneha.iyer@college.edu', '+91 98100 11222', 'Associate Professor'),
  (3, 'FAC-103', 'Dr. Rajesh Nair', 'Information Technology', 'rajesh.nair@college.edu', '+91 98100 11223', 'Professor'),
  (4, 'FAC-104', 'Prof. Kavita Deshmukh', 'Computer Applications', 'kavita.d@college.edu', '+91 98100 11224', 'Assistant Professor'),
  (5, 'FAC-105', 'Prof. Vikram Malhotra', 'Computer Science', 'vikram.m@college.edu', '+91 98100 11225', 'Assistant Professor');

INSERT IGNORE INTO classrooms (id, room_number, building, floor, classroom_type, capacity, equipment, availability_status) VALUES
  (1, 'LH-201', 'Academic Block A', '2nd Floor', 'Lecture Hall', 70, 'Smart Board, Projector, Audio System', 'Available'),
  (2, 'LH-202', 'Academic Block A', '2nd Floor', 'Lecture Hall', 65, 'Projector, Whiteboard', 'Available'),
  (3, 'LAB-101', 'Computing Wing', '1st Floor', 'Computer Lab', 60, '60 Workstations, Dual Monitors, Projector', 'Available'),
  (4, 'SC-301', 'Academic Block B', '3rd Floor', 'Smart Classroom', 60, 'Interactive Display, Video Conferencing', 'Available'),
  (5, 'LAB-102', 'Computing Wing', '1st Floor', 'Computer Lab', 55, '55 Workstations, Network Rack, Projector', 'Available');

INSERT IGNORE INTO subjects (id, subject_code, subject_name, course_id, semester_id, department, weekly_lectures, duration_minutes, subject_type, assigned_faculty_id) VALUES
  (1, 'CS301', 'Data Structures & Algorithms', 1, 2, 'Computer Science', 4, 60, 'Theory', 1),
  (2, 'CS302', 'Database Management Systems', 1, 2, 'Computer Science', 3, 60, 'Theory', 2),
  (3, 'CS303', 'Operating Systems', 1, 2, 'Computer Science', 3, 60, 'Theory', 5),
  (4, 'CS304', 'Computer Networks', 1, 2, 'Computer Science', 3, 60, 'Theory', 3),
  (5, 'CS305L', 'DBMS & SQL Lab', 1, 2, 'Computer Science', 2, 60, 'Lab', 2),
  (6, 'CS501', 'Software Engineering', 1, 3, 'Computer Science', 3, 60, 'Theory', 1),
  (7, 'CS502', 'Artificial Intelligence', 1, 3, 'Computer Science', 3, 60, 'Theory', 5),
  (8, 'BCA301', 'Web Application Development', 2, 4, 'Computer Applications', 4, 60, 'Theory', 4),
  (9, 'IT301', 'Cloud Architecture', 3, 5, 'Information Technology', 3, 60, 'Theory', 3);

INSERT IGNORE INTO students (id, student_code, enrollment_number, full_name, email, contact_number, course_id, semester_id, section_id) VALUES
  (1, 'STU-2026-001', 'EN2026CS001', 'Aarav Sharma', 'student1@college.edu', '+91 98200 22101', 1, 2, 1),
  (2, 'STU-2026-002', 'EN2026CS002', 'Diya Verma', 'diya.verma@college.edu', '+91 98200 22102', 1, 2, 1),
  (3, 'STU-2026-003', 'EN2026CS003', 'Rohan Kulkarni', 'rohan.k@college.edu', '+91 98200 22103', 1, 2, 2),
  (4, 'STU-2026-004', 'EN2026CS004', 'Ananya Patel', 'ananya.p@college.edu', '+91 98200 22104', 1, 3, 3),
  (5, 'STU-2026-005', 'EN2026BCA01', 'Kabir Joshi', 'kabir.j@college.edu', '+91 98200 22105', 2, 4, 4),
  (6, 'STU-2026-006', 'EN2026IT001', 'Meera Krishnan', 'meera.k@college.edu', '+91 98200 22106', 3, 5, 5);

INSERT IGNORE INTO notices (id, title, message, target_role) VALUES
  (1, 'Fall Semester Academic Schedule Published', 'All departments have finalized core lecture timings for Semester 3 and Semester 5. Please check room assignments before 09:00 AM.', 'ALL'),
  (2, 'Database Systems Lab Slot Relocation', 'CS305L practical sessions for Section A have been assigned to Computing Wing LAB-101 with dual-monitor workstations.', 'STUDENT'),
  (3, 'Faculty Availability Update Window', 'Faculty members are requested to review their weekly availability slots before next Monday automatic scheduling.', 'FACULTY');

INSERT IGNORE INTO settings (setting_key, setting_value) VALUES
  ('college_name', 'St. Xavier Institute of Technology'),
  ('academic_year', '2026-2027'),
  ('working_days', 'Monday,Tuesday,Wednesday,Thursday,Friday'),
  ('day_start_time', '09:00'),
  ('day_end_time', '16:00'),
  ('break_start_time', '12:00'),
  ('break_end_time', '13:00'),
  ('lecture_duration', '60');
