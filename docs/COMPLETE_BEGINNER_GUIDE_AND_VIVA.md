# College Time Table Management System — Complete Beginner Guide, Testing, GitHub Upload & Viva Preparation

---

## PHASE 1: SOFTWARE INSTALLATION & PROJECT SETUP (FROM ZERO)

### 1. Visual Studio Code (VS Code)
1. Go to `https://code.visualstudio.com/` and download the installer for Windows, macOS, or Linux.
2. Run the installer and check **"Add to PATH"** (Windows) so you can launch VS Code from the terminal.

### 2. Node.js & npm
1. Download the **LTS** version (Node 20+ or Node 22+) from `https://nodejs.org/`.
2. Run the installer with default options (includes `npm`).
3. Verify installation in any terminal:
   ```bash
   node -v
   npm -v
   ```
   - **Expected output**: `v22.x.x` and `10.x.x`.

### 3. MySQL Server & MySQL Workbench
1. Download **MySQL Community Server** and **MySQL Workbench** from `https://dev.mysql.com/downloads/`.
2. During installation, choose a `root` password and remember it. Keep port `3306`.
3. Verify MySQL in terminal:
   ```bash
   mysql --version
   ```

### 4. Git
1. Download Git from `https://git-scm.com/downloads` and install with defaults.
2. Verify:
   ```bash
   git --version
   ```

### 5. Opening & Installing the Project in VS Code
1. Open VS Code -> **File -> Open Folder** -> select the `college-timetable-management-system` folder.
2. Open the integrated terminal (`Ctrl + ~` or `Terminal -> New Terminal`).
3. Install all npm dependencies:
   ```bash
   npm install
   ```
   - **What it does**: Reads `package.json` and downloads React, Express, Tailwind, Axios, Recharts, `mysql2`, `bcryptjs`, `jsonwebtoken`, `jspdf`, and `tsx` into `node_modules/`.

---

## PHASE 2: MYSQL DATABASE CREATION & WORKBENCH GUIDE

1. Open **MySQL Workbench** and click your local MySQL connection (`Local instance MySQL80`). Enter your root password.
2. Click **File -> Open SQL Script...** and select `database/college_timetable_db.sql`.
3. Click the **Lightning Bolt (Execute)** button.
4. Refresh the **Schemas** panel on the left: you will see `college_timetable_db` with all 14 normalized tables:
   - `users`: Stores hashed login credentials (`password_hash`) and roles (`ADMIN`, `FACULTY`, `STUDENT`).
   - `courses`, `semesters`, `sections`: Academic hierarchy (Course -> Semester -> Section with student strength).
   - `faculty`, `students`: Detailed staff and student profiles linked to `users`.
   - `subjects`: Course subjects with `weekly_lectures`, `duration_minutes`, `subject_type` (`Theory`/`Lab`/`Tutorial`), and `assigned_faculty_id`.
   - `classrooms`: Rooms with `capacity`, `classroom_type`, `equipment`, and `availability_status`.
   - `faculty_subjects`: Many-to-many mapping allowing multiple qualified faculty per subject.
   - `faculty_availability`: Weekly day/time availability slots per faculty member.
   - `timetable`: Scheduled classes linking course, semester, section, day, subject, faculty, classroom, and time window.
   - `notices`, `notifications`, `settings`: Announcements, alert feed, and college working hours.
5. Configure `.env` (copied from `.env.example`):
   ```env
   MYSQL_HOST=localhost
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=your_mysql_password
   MYSQL_DATABASE=college_timetable_db
   JWT_SECRET=replace_with_a_long_random_secret_string
   ```
   *(If `MYSQL_HOST` is left blank, the backend automatically uses the built-in SQLite database `database/college_timetable.db` with the exact same schema so you can run the project immediately even before installing MySQL!)*

---

## PHASE 3: RUNNING THE FULL-STACK PROJECT

Run the unified Express + Vite server:
```bash
npm run dev
```
- **Where to run**: Inside the project root folder in VS Code terminal.
- **Expected output**: `College Time Table Management System server running on http://localhost:3000`.
- Open `http://localhost:3000` in Chrome/Edge.
- On the first visit, complete **Create Administrator Account** (and leave **"Also enable sample Faculty and Student portal logins"** checked) so you can log in immediately as:
  - **Admin**: `admin@college.edu`
  - **Faculty**: `faculty1@college.edu`
  - **Student**: `student1@college.edu`

---

## PHASE 4: HOW THE AUTOMATIC TIMETABLE GENERATION ALGORITHM WORKS

When you click **Auto Generate Timetable** (`POST /api/timetable/auto-generate`), the backend executes a deterministic **Constraint-Satisfaction Scheduling Algorithm** (`server/services/timetableService.ts`):

1. **Fetch Constraints**: Loads the target Section's student `strength`, all Subjects for that Course & Semester (including `weekly_lectures`, `duration_minutes`, and `subject_type`), all `Available` Classrooms where `capacity >= section.strength`, and all Faculty-Subject + Faculty Availability records.
2. **Build Valid Time Grid**: Iterates through selected `working_days` (e.g., Mon–Fri) and `day_start_time` to `day_end_time`, automatically skipping the configured `break_start_time` to `break_end_time` (e.g., 12:00–13:00).
3. **Prioritize & Match Rooms**: Labs (`subject_type = 'Lab'`) prefer `Computer Lab` rooms; Theory subjects prefer `Lecture Hall` or `Smart Classroom` rooms.
4. **Conflict Prevention Checks** before placing every single lecture:
   - **Faculty Conflict**: Is the faculty member already teaching another section at `(day, start_time–end_time)`?
   - **Faculty Availability**: Is the faculty marked `Off` (`is_available = 0`) at that slot?
   - **Classroom Conflict**: Is the room already occupied at `(day, start_time–end_time)`?
   - **Section Conflict**: Does the student section already have another lecture at `(day, start_time–end_time)`?
5. **Even Weekly Spread**: Pass 1 places at most 1 lecture per subject per day across the least-loaded days first; Pass 2 places remaining lectures if needed. If any subject cannot be fully scheduled, the API returns an explicit diagnostic listing which subject had unscheduled lectures and why.

### Easy Example
Suppose `B.Tech CS Sem 3 Section A` has `55` students and needs `4` weekly lectures of `CS301 (Data Structures)` taught by `Dr. Arvind Mehta`.
- Room `SR-401` (capacity `45`) is skipped because `45 < 55`.
- On Monday `09:00–10:00`, `Dr. Mehta` is open, `LH-201` (capacity `70`) is free, and `Section A` is free -> `CS301` is placed!
- On Monday `12:00–13:00`, the lunch break rule blocks placement and moves to `13:00–14:00` or Tuesday `09:00–10:00`.

---

## PHASE 5: API TESTING WITH POSTMAN

1. Open **Postman** -> **New -> HTTP Request**.
2. **Login Request**:
   - `POST http://localhost:3000/api/auth/login`
   - Body (`raw -> JSON`):
     ```json
     {
       "identifier": "admin@college.edu",
       "password": "YOUR_PASSWORD",
       "role": "ADMIN"
     }
     ```
   - Copy the `token` from the JSON response.
3. **Test Protected Admin Dashboard**:
   - `GET http://localhost:3000/api/dashboard/admin`
   - Header: `Authorization: Bearer <paste_token_here>`
4. **Test Conflict Detection**:
   - `POST http://localhost:3000/api/timetable` with the same `faculty_id`, `day_of_week`, and overlapping `start_time`/`end_time` -> returns `409 Conflict` with the exact conflict explanation!

---

## PHASE 6: UPLOADING TO GITHUB FROM ZERO

1. Create an account on `https://github.com` and click **New Repository** -> name it `college-timetable-management-system` -> click **Create repository**.
2. Verify `.gitignore` excludes `node_modules/`, `dist/`, `.env*` (except `!.env.example`), and `database/*.db` so secrets and local files are never uploaded.
3. Run these commands in VS Code terminal:
   ```bash
   git init
   git add .
   git status
   git commit -m "Initial commit: College Time Table Management System"
   git branch -M main
   git remote add origin https://github.com/<your-username>/college-timetable-management-system.git
   git push -u origin main
   ```
4. Refresh your GitHub repository page to verify all folders (`src/`, `server/`, `database/`, `README.md`) are uploaded and `.env` is NOT present.

---

## PHASE 7: COLLEGE PROJECT REPORT & VIVA PREPARATION

### Project Overview (For Report & Oral Explanation)
- **Introduction**: A web-based College Time Table Management System automating class scheduling across departments, faculty, classrooms, and student sections.
- **Problem Statement**: Manual spreadsheet timetabling causes double-booked rooms, clashing faculty hours, uneven daily student loads, and delayed distribution of updates.
- **Objectives**: Eliminate scheduling conflicts, enforce role-based access (Admin/Faculty/Student), automate weekly schedule generation, and provide instant PDF/CSV exports.
- **Existing vs Proposed System**: Replaces error-prone manual Excel sheets with a centralized MySQL-backed REST API, constraint-satisfaction auto-scheduler, and live student/faculty portals.
- **Hardware & Software Requirements**: Any modern computer (4GB+ RAM, i3+ CPU), Windows/macOS/Linux, Node.js 20+, MySQL 8.0+, VS Code, Chrome/Edge.
- **System Architecture**: 3-Tier Architecture — Presentation Layer (React + Tailwind + Axios) -> Application Layer (Node.js + Express + JWT + Scheduling Engine) -> Data Layer (MySQL / SQLite relational database).

### 45 Important Viva Questions & Answers

1. **What is HTML5?** The standard markup language used to structure web pages with semantic tags (`<header>`, `<nav>`, `<main>`).
2. **What is Tailwind CSS?** A utility-first CSS framework that styles elements using composable classes (`bg-blue-700`, `rounded-xl`) directly in JSX.
3. **Why did we use React.js?** React builds reusable, component-driven UIs with a virtual DOM that updates only changed parts of the page.
4. **What is Vite?** A fast modern frontend bundler and dev server using native ES modules.
5. **What is React Router DOM?** A routing library that maps URLs (`/admin`, `/faculty`, `/student`) to React components without full-page reloads.
6. **What is Axios?** A promise-based HTTP client used by the React frontend to send `GET`, `POST`, `PUT`, and `DELETE` requests to Express APIs.
7. **Why do we use `useState` and `useEffect` in React?** `useState` stores component state (form inputs, fetched lists), and `useEffect` runs side effects like API calls when a page loads.
8. **What is Context API (`AuthContext`)?** A React mechanism to share logged-in user data and login/logout functions across all components without prop drilling.
9. **What is Node.js?** A JavaScript runtime built on Chrome's V8 engine that lets us run JavaScript on the server.
10. **What is Express.js?** A lightweight web framework for Node.js used to define REST API routes, parse JSON bodies, and attach authentication middleware.
11. **What is a REST API?** Representational State Transfer API using standard HTTP methods (`GET` read, `POST` create, `PUT` update, `DELETE` remove) and JSON payloads.
12. **What is middleware in Express?** Functions executed between receiving a request and sending a response—for example, verifying a JWT token before reaching a controller.
13. **How does JWT (JSON Web Token) authentication work?** On login, the server signs a token containing `userId` and `role`. The client sends it in the `Authorization: Bearer <token>` header on every protected API call.
14. **Why is `bcryptjs` used instead of storing plain passwords?** `bcrypt` performs one-way salted hashing so even if the database is leaked, original passwords cannot be read.
15. **What is Role-Based Access Control (RBAC)?** Restricting routes and UI views based on user role (`ADMIN`, `FACULTY`, `STUDENT`) via `requireRole()` middleware.
16. **Why shouldn't we store JWT tokens in `localStorage`?** `localStorage` is readable by any JavaScript (XSS risk); keeping tokens in React memory or `HttpOnly` cookies improves security.
17. **What is a Primary Key in MySQL?** A unique, non-null identifier (`id`) for every row in a table.
18. **What is a Foreign Key?** A column referencing a Primary Key in another table (e.g., `timetable.faculty_id -> faculty.id`) to enforce referential integrity.
19. **What is database normalization?** Organizing tables to eliminate duplicate data—for example, storing `faculty` once and referencing `faculty_id` in `timetable`.
20. **Why do we use parameterized SQL queries (`?` placeholders)?** To prevent SQL Injection attacks by separating SQL syntax from user input values.
21. **What is `InnoDB` in MySQL?** The default transactional storage engine in MySQL supporting Foreign Keys and ACID compliance.
22. **Explain `ON DELETE CASCADE` vs `ON DELETE RESTRICT`.** `CASCADE` automatically deletes child rows when a parent is deleted; `RESTRICT` blocks deletion while child rows still exist.
23. **How does our Conflict Detection prevent double booking?** It checks time overlap (`startA < endB && startB < endA`) on the same day for matching `faculty_id`, `classroom_id`, or `section_id`.
24. **How does the Automatic Timetable Generator work?** It iterates over working days and non-break slots, verifies faculty availability, room capacity (`capacity >= strength`), and absence of faculty/room/section overlaps before inserting.
25. **What happens if a classroom's capacity is smaller than a section's strength?** Both manual validation and the auto-generator reject that classroom and report a capacity error.
26. **What is `401 Unauthorized` vs `403 Forbidden`?** `401` means missing or invalid login token; `403` means valid login, but the user's role lacks permission.
27. **What is `409 Conflict`?** The HTTP status code returned when a manual timetable slot conflicts with an existing faculty, room, or section slot.
28. **How is PDF export implemented?** Using `jsPDF` and `jspdf-autotable` in the browser to format live timetable data into downloadable A4 landscape tables.
29. **How is CSV export implemented?** Escaping cell values with quotes, joining with commas/newlines, and triggering a `Blob` download.
30. **What is `.env` and why is it in `.gitignore`?** `.env` holds environment secrets like `MYSQL_PASSWORD` and `JWT_SECRET` so they are never pushed to GitHub.
31. **What is CORS?** Cross-Origin Resource Sharing—browser security rules controlling which origins can call an API; running Vite middleware inside Express on port 3000 serves both from one origin.
32. **What is `mysql2/promise`?** A MySQL driver for Node.js supporting `async/await` and connection pooling.
33. **What is a connection pool?** A reusable cache of open database connections that improves performance under concurrent requests.
34. **What is the difference between `PUT` and `PATCH`?** `PUT` updates/replaces a full resource record; `PATCH` updates partial fields.
35. **How does the Faculty Dashboard restrict data?** It queries `faculty` matching `req.user.userId` and filters `timetable` strictly by `faculty_id`.
36. **How does the Student Dashboard restrict data?** It looks up the logged-in student's `course_id`, `semester_id`, and `section_id` and returns only that class's timetable.
37. **What is Recharts?** A composable React charting library built on SVG used on the Admin Dashboard and Reports pages.
38. **What is pagination and why use it?** Splitting large database tables into smaller pages (e.g., 8–10 rows per page) for fast rendering and easy navigation.
39. **How are break timings handled in auto-generation?** Candidate slots overlapping `[break_start_time, break_end_time]` are skipped before conflict checking.
40. **How do you debug a failing API in Postman or Chrome DevTools?** Check the Network tab / Postman response status code, inspect the JSON `error` field, and check Express terminal logs.
41. **What is `tsc --noEmit`?** TypeScript's compiler check that verifies type safety across frontend and backend without emitting build files.
42. **What happens during `npm run build`?** Vite bundles, tree-shakes, and minifies the React TypeScript frontend into `dist/`.
43. **How does first-run admin setup work securely?** When the `users` table is empty, the login screen offers a one-time setup form that hashes the chosen password with `bcrypt` and locks itself once an admin exists.
44. **What are Indexes in MySQL?** Data structures on frequently filtered columns (like `day_of_week` or `email`) that speed up `SELECT` queries.
45. **How can this system be scaled in the future?** By deploying behind HTTPS with a managed MySQL cloud instance, adding Redis caching, and integrating college SSO/OAuth.
