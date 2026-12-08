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

### Free preview setup (Render + TiDB Cloud)

The repository includes a Render Blueprint for a free API service. Render free services sleep when idle and their local files are temporary, so the Blueprint requires an external MySQL-compatible database rather than the local SQLite fallback.

1. Create a free MySQL-compatible TiDB Cloud Starter cluster. Create a database named `college_timetable_db` and run `database/college_timetable_db.sql` against it to create and seed the tables.
2. In Render, choose **New → Blueprint**, connect this repository, and deploy its `render.yaml`. Enter the TiDB host, username, and password when prompted. Keep the port at `4000`; the Blueprint enables TLS and requires MySQL so a database connection error stops startup instead of silently using temporary SQLite.
3. After the Render service is live, copy its `onrender.com` URL. In GitHub, open **Settings → Secrets and variables → Actions → Variables** and add:
   - `VITE_API_URL`: `https://your-render-service.onrender.com/api`
4. In Render, set `CORS_ORIGIN` to the exact GitHub Pages origin (for example, `https://kuhu-byte.github.io`). Do not include the repository path or a trailing slash.
5. Push a commit or manually run the **Deploy to GitHub Pages** workflow to rebuild the frontend with the API URL.

The first request after the free API service has been idle may take about a minute while it wakes. TiDB stores application data separately from the API service's temporary filesystem. Never put database credentials in GitHub variables used by the frontend.

For local development or a same-origin production deployment, leave `VITE_API_URL` blank; the frontend uses `/api`.

## Future Enhancements

- Multi-campus / multi-shift timetable support
- Automated email/SMS alerts for sudden lecture substitutions
- Elective & open-choice credit system (CBCS) scheduling
- Room QR code check-in for faculty attendance tracking
