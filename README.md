# College Time Table Management System

A complete, full-stack web application for managing college academic schedules, faculty workloads, classrooms, subjects, students, and conflict-free weekly timetables with dedicated **Admin**, **Faculty**, and **Student** portals.

## Features

- **Role-Based Authentication & Security**: JWT authentication, `bcryptjs` password hashing, and strict role-based access control (`ADMIN`, `FACULTY`, `STUDENT`).
- **Admin Dashboard**: Real-time statistics from the database (`Total Students`, `Total Faculty`, `Total Classrooms`, `Total Subjects`), live conflict status audit, interactive weekly lecture charts, quick actions, and today's schedule.
- **Manual Timetable Creation**: Create, edit, search, and filter timetable entries by Course, Semester, Section, and Day with real-time faculty, classroom, capacity, and section conflict detection.
- **Automatic Timetable Generation**: Constraint-satisfaction scheduling engine that assigns lectures based on subject weekly load, faculty subject mappings, faculty availability matrices, classroom capacities, lab vs lecture room matching, and break timings.
- **Faculty, Subject, Classroom & Student Modules**: Full CRUD management with search, pagination, subject assignments, and faculty weekly availability configuration.
- **Faculty & Student Portals**: Dedicated dashboards displaying personalized today/weekly timetables, assigned rooms, notices, and one-click **PDF / CSV** downloads.
- **Academic Reports**: Weekly Timetable, Faculty Workload, Classroom Utilization, and Subject Allocation reports with PDF and CSV export.

## Technology Stack

- **Frontend**: React 19, Vite, React Router DOM, Tailwind CSS, Axios, Recharts, Lucide Icons, jsPDF & jspdf-autotable
- **Backend**: Node.js, Express.js, TypeScript (`tsx`), JSON Web Tokens (`jsonwebtoken`), `bcryptjs`
- **Database**: MySQL (`mysql2/promise` + `database/college_timetable_db.sql` for MySQL Workbench) with built-in SQLite (`node:sqlite`) fallback when `MYSQL_HOST` is not set

## Project Structure

```text
├── database/
│   └── college_timetable_db.sql     # Complete MySQL Workbench schema & seed script
├── docs/
│   └── COMPLETE_BEGINNER_GUIDE_AND_VIVA.md
├── server/
│   ├── config/db.ts                 # Dual MySQL / SQLite relational database connector
│   ├── controllers/                 # Express REST API controllers
│   ├── middleware/auth.ts           # JWT verification & role authorization
│   ├── routes/api.ts                # REST API route definitions
│   ├── services/timetableService.ts # Conflict detector & auto-scheduler algorithm
│   └── utils/seed.ts                # Database table bootstrap & academic catalog seed
├── src/
│   ├── components/                  # Layout, Sidebar, Header, Pagination
│   ├── context/AuthContext.tsx      # Authentication state provider
│   ├── pages/                       # Admin, Faculty, Student, Login, Reports, Settings
│   ├── services/api.ts              # Axios client with Bearer token interceptor
│   ├── types/index.ts               # Shared TypeScript interfaces
│   ├── utils/exportUtils.ts         # PDF and CSV export generators
│   ├── App.tsx                      # React Router & protected route guards
│   └── main.tsx                     # Application entry point
├── server.ts                        # Express + Vite server on port 3000
├── .env.example                     # Environment variable template
└── package.json
```

## Installation & Execution

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```
- **Quick Start (Built-in SQLite)**: Leave `MYSQL_HOST` blank in `.env` and start immediately.
- **MySQL Workbench Mode**: Open MySQL Workbench, run `database/college_timetable_db.sql`, and set `MYSQL_HOST=localhost`, `MYSQL_USER=root`, `MYSQL_PASSWORD=your_password`, and `MYSQL_DATABASE=college_timetable_db` in `.env`.

### 3. Run the Application
```bash
npm run dev
```
Open **http://localhost:3000** in your browser. On first launch, complete the **First-Time Institution Setup** form to create your Administrator password (and optionally enable sample Faculty & Student logins for testing).

## Production Build
```bash
npm run build
npm start
```

## GitHub Pages

The `Deploy to GitHub Pages` workflow builds the Vite frontend and deploys `dist` whenever changes are pushed to `main`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.

GitHub Pages only hosts static files. The Express API and database must be hosted separately for login and data features to work.

1. Deploy the Express server and database to a backend host that supports Node.js.
2. In the repository's **Settings → Secrets and variables → Actions → Variables**, add `VITE_API_URL` with the backend API base URL, including `/api` (for example, `https://your-backend.example.com/api`).
3. Set `CORS_ORIGIN` on the backend to the exact GitHub Pages origin (for example, `https://your-account.github.io`). Do not include the repository path or a trailing slash.
4. Push a commit or manually run the **Deploy to GitHub Pages** workflow to rebuild the frontend with the API URL.

For local development or a same-origin production deployment, leave `VITE_API_URL` blank; the frontend uses `/api`.

## Future Enhancements

- Multi-campus / multi-shift timetable support
- Automated email/SMS alerts for sudden lecture substitutions
- Elective & open-choice credit system (CBCS) scheduling
- Room QR code check-in for faculty attendance tracking
