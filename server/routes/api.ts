import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.ts';
import {
  bootstrapSystem,
  changePassword,
  forgotPasswordRequest,
  getMe,
  getSetupStatus,
  login,
  logout,
} from '../controllers/authController.ts';
import { getAdminDashboard } from '../controllers/dashboardController.ts';
import {
  createCourse,
  createSection,
  createSemester,
  getAcademicMetadata,
} from '../controllers/academicController.ts';
import {
  createFaculty,
  deleteFaculty,
  getFacultyPortalData,
  listFaculty,
  updateFaculty,
  updateFacultyAvailability,
} from '../controllers/facultyController.ts';
import {
  createStudent,
  deleteStudent,
  getStudentPortalData,
  listStudents,
  updateStudent,
} from '../controllers/studentController.ts';
import {
  createSubject,
  deleteSubject,
  listSubjects,
  updateSubject,
} from '../controllers/subjectController.ts';
import {
  createClassroom,
  deleteClassroom,
  listClassrooms,
  updateClassroom,
} from '../controllers/classroomController.ts';
import {
  createTimetableEntry,
  deleteTimetableEntry,
  listTimetable,
  runAutoGenerate,
  updateTimetableEntry,
  verifyConflictPreview,
} from '../controllers/timetableController.ts';
import { getReportsOverview } from '../controllers/reportController.ts';
import {
  createNotice,
  deleteNotice,
  listNotices,
  listNotifications,
  markAllNotificationsRead,
} from '../controllers/noticeController.ts';
import { getSettings, updateSettings } from '../controllers/settingsController.ts';

const router = Router();

// Health & Auth
router.get('/health', (_req, res) => res.json({ status: 'ok' }));
router.get('/auth/setup-status', getSetupStatus);
router.post('/auth/bootstrap', bootstrapSystem);
router.post('/auth/login', login);
router.post('/auth/logout', logout);
router.post('/auth/forgot-password', forgotPasswordRequest);
router.get('/auth/me', authenticate, getMe);
router.post('/auth/change-password', authenticate, changePassword);

// Admin Dashboard
router.get('/dashboard/admin', authenticate, requireRole('ADMIN'), getAdminDashboard);

// Academic Metadata (Courses, Semesters, Sections)
router.get('/academics', authenticate, getAcademicMetadata);
router.post('/academics/courses', authenticate, requireRole('ADMIN'), createCourse);
router.post('/academics/semesters', authenticate, requireRole('ADMIN'), createSemester);
router.post('/academics/sections', authenticate, requireRole('ADMIN'), createSection);

// Faculty Management & Portal
router.get('/faculty', authenticate, listFaculty);
router.post('/faculty', authenticate, requireRole('ADMIN'), createFaculty);
router.put('/faculty/:id', authenticate, requireRole('ADMIN'), updateFaculty);
router.delete('/faculty/:id', authenticate, requireRole('ADMIN'), deleteFaculty);
router.put('/faculty/:id/availability', authenticate, requireRole('ADMIN', 'FACULTY'), updateFacultyAvailability);
router.get('/faculty-portal/me', authenticate, requireRole('FACULTY'), getFacultyPortalData);

// Student Management & Portal
router.get('/students', authenticate, requireRole('ADMIN', 'FACULTY'), listStudents);
router.post('/students', authenticate, requireRole('ADMIN'), createStudent);
router.put('/students/:id', authenticate, requireRole('ADMIN'), updateStudent);
router.delete('/students/:id', authenticate, requireRole('ADMIN'), deleteStudent);
router.get('/student-portal/me', authenticate, requireRole('STUDENT'), getStudentPortalData);

// Subjects
router.get('/subjects', authenticate, listSubjects);
router.post('/subjects', authenticate, requireRole('ADMIN'), createSubject);
router.put('/subjects/:id', authenticate, requireRole('ADMIN'), updateSubject);
router.delete('/subjects/:id', authenticate, requireRole('ADMIN'), deleteSubject);

// Classrooms
router.get('/classrooms', authenticate, listClassrooms);
router.post('/classrooms', authenticate, requireRole('ADMIN'), createClassroom);
router.put('/classrooms/:id', authenticate, requireRole('ADMIN'), updateClassroom);
router.delete('/classrooms/:id', authenticate, requireRole('ADMIN'), deleteClassroom);

// Timetable & Auto-Generation
router.get('/timetable', authenticate, listTimetable);
router.post('/timetable', authenticate, requireRole('ADMIN'), createTimetableEntry);
router.put('/timetable/:id', authenticate, requireRole('ADMIN'), updateTimetableEntry);
router.delete('/timetable/:id', authenticate, requireRole('ADMIN'), deleteTimetableEntry);
router.post('/timetable/check-conflict', authenticate, requireRole('ADMIN'), verifyConflictPreview);
router.post('/timetable/auto-generate', authenticate, requireRole('ADMIN'), runAutoGenerate);

// Reports
router.get('/reports/overview', authenticate, requireRole('ADMIN', 'FACULTY'), getReportsOverview);

// Notices & Notifications
router.get('/notices', authenticate, listNotices);
router.post('/notices', authenticate, requireRole('ADMIN'), createNotice);
router.delete('/notices/:id', authenticate, requireRole('ADMIN'), deleteNotice);
router.get('/notifications', authenticate, listNotifications);
router.post('/notifications/mark-read', authenticate, markAllNotificationsRead);

// Settings
router.get('/settings', authenticate, getSettings);
router.put('/settings', authenticate, requireRole('ADMIN'), updateSettings);

export default router;
