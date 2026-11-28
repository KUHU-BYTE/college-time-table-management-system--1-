export type UserRole = 'ADMIN' | 'FACULTY' | 'STUDENT';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  fullName: string;
  createdAt?: string;
}

export interface Course {
  id: number;
  course_code: string;
  course_name: string;
  department: string;
  duration_years: number;
}

export interface Semester {
  id: number;
  course_id: number;
  semester_number: number;
  semester_name: string;
  course_code?: string;
  course_name?: string;
}

export interface Section {
  id: number;
  course_id: number;
  semester_id: number;
  section_name: string;
  strength: number;
  course_code?: string;
  course_name?: string;
  semester_name?: string;
}

export interface Faculty {
  id: number;
  user_id?: number | null;
  faculty_code: string;
  full_name: string;
  department: string;
  email: string;
  contact_number: string;
  designation: string;
  assigned_subjects?: { subject_id: number; subject_code: string; subject_name: string }[];
  availability?: { day_of_week: string; start_time: string; end_time: string; is_available: number }[];
}

export interface Student {
  id: number;
  user_id?: number | null;
  student_code: string;
  enrollment_number: string;
  full_name: string;
  email: string;
  contact_number: string;
  course_id: number;
  semester_id: number;
  section_id: number;
  course_code?: string;
  course_name?: string;
  semester_name?: string;
  section_name?: string;
}

export interface Subject {
  id: number;
  subject_code: string;
  subject_name: string;
  course_id: number;
  semester_id: number;
  department: string;
  weekly_lectures: number;
  duration_minutes: number;
  subject_type: 'Theory' | 'Lab' | 'Tutorial';
  assigned_faculty_id: number | null;
  course_code?: string;
  course_name?: string;
  semester_name?: string;
  faculty_name?: string;
  faculty_code?: string;
}

export interface Classroom {
  id: number;
  room_number: string;
  building: string;
  floor: string;
  classroom_type: 'Lecture Hall' | 'Computer Lab' | 'Seminar Room' | 'Smart Classroom';
  capacity: number;
  equipment: string;
  availability_status: 'Available' | 'Maintenance' | 'Reserved';
}

export interface TimetableEntry {
  id: number;
  course_id: number;
  semester_id: number;
  section_id: number;
  day_of_week: string;
  subject_id: number;
  faculty_id: number;
  classroom_id: number;
  start_time: string;
  end_time: string;
  course_code: string;
  course_name: string;
  semester_name: string;
  section_name: string;
  subject_code: string;
  subject_name: string;
  subject_type: string;
  faculty_name: string;
  faculty_code?: string;
  faculty_email?: string;
  room_number: string;
  building: string;
  floor?: string;
  classroom_type?: string;
}

export interface NoticeItem {
  id: number;
  title: string;
  message: string;
  target_role: string;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  target_role: string;
  is_read: number;
  created_at: string;
}
