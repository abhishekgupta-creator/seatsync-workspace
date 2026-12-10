# SeatSync — Employee Seating Management System

SeatSync is a React-based office seating management application. The current source includes
the Phase 1 project scaffold, the Phase 2 enterprise dashboard interface, the Phase 3
Supabase schema and secure connection, and Phase 4 database-backed employee management.
Gemini AI, production deployment and GitHub publishing remain later phases. Seat allocation and release now use protected transactional Supabase functions.

## Technology plan

- React + Vite (JavaScript)
- Tailwind CSS using the official Vite plugin
- Lucide React icons and Recharts for useful analytics
- Supabase Auth and PostgreSQL with Row Level Security
- Google Gemini through a server-side Vercel API endpoint
- Vercel hosting and GitHub source control

## Requirements

- Node.js 22.12 or newer (Node 22 LTS recommended)
- npm 10 or newer
- Git (for the later GitHub phase)

Check installed versions:

```powershell
node -v
npm -v
git --version
```

## Run locally

Open PowerShell in the extracted `seatsync` folder:

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). Stop the server with
`Ctrl + C` in the terminal.

Create a production build:

```powershell
npm run build
```

Preview the production build locally:

```powershell
npm run preview
```

`npm install` generates `package-lock.json`. Keep that file in Git so future installs use
the same resolved dependency versions.

## Environment variables

1. Copy `.env.example` to `.env.local`.
2. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the Supabase Project Connect panel.
3. `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are server-only values for later phases. Configure them only in Vercel/server environments; never put either in a `VITE_` variable.
4. Never commit `.env.local`, `.env`, or any file containing real secrets.

The Supabase publishable key is intended for browser use only when every exposed table has
correct Row Level Security policies. The service-role key bypasses RLS and must remain server-only.

## Planned project structure

```text
seatsync/
├── api/                    # Vercel serverless endpoints (server-only secrets)
├── docs/                   # Phase tracker and project notes
├── public/                 # Static public assets
├── src/
│   ├── app/                # App shell, providers, routes
│   ├── components/
│   │   ├── layout/         # Sidebar, topbar, page layout
│   │   └── ui/             # Reusable UI components
│   ├── config/              # Client-safe configuration
│   ├── features/
│   │   ├── activity/
│   │   ├── assistant/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── employees/
│   │   └── seating/
│   ├── hooks/
│   ├── lib/supabase/       # Browser Supabase client
│   ├── services/            # Data access layer
│   ├── styles/
│   ├── utils/
│   ├── App.jsx
│   └── main.jsx
├── supabase/migrations/    # Database migrations and seed data
├── .env.example
├── .gitignore
├── index.html
├── package.json
└── vite.config.js
```

## Security rules

- Never expose `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` to the browser.
- Never allow the model to run arbitrary SQL.
- Validate employee/seat IDs and allocation rules on the server/database side.
- Require explicit administrator confirmation before executing multi-record changes.
- Enforce one active allocation per seat and one active seat per employee in PostgreSQL.
- Enable and test RLS before exposing Supabase tables to the client.

## Phase 3 — Supabase database setup

The Phase 3 migration creates the employee directory, seats, allocation history, activity log,
admin profile table, secure `seat_overview` view, Row Level Security policies and transactional
seat-allocation database functions. The included `seed.sql` adds 24 fictional demo employees
and 40 seats across two floors (22 initially allocated, 16 available and 2 unavailable).
Seeded rows are marked with `is_demo = true`.

### A. Create a Supabase project

1. Open [Supabase](https://supabase.com/) and create a new project.
2. Wait until the database is ready. Open **Project Settings → API Keys** (or the **Connect** panel).
3. Copy the Project URL and the **publishable** key. Do not copy a secret/service-role key into the frontend.
4. In PowerShell, copy the environment template and open the local file:

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

5. Fill these two values in `.env.local`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

6. Stop and restart Vite after changing environment variables:

```powershell
# Press Ctrl+C to stop Vite, then run:
npm run dev
```

### B. Create the database tables and sample records

For a beginner-friendly Dashboard setup:

1. In Supabase, open **SQL Editor → New query**.
2. Open `supabase/migrations/20261209120000_create_seatsync_schema.sql` in VS Code, copy the complete file, paste it into SQL Editor and click **Run**.
3. Create another SQL query. Open `supabase/seed.sql`, copy the complete file, paste it into SQL Editor and click **Run**.
4. Open **Table Editor**. You should see `employees`, `seats`, `seat_allocations`, `activity_logs` and `admin_profiles`.
5. Verify the sample data with the SQL in `supabase/verify.sql`.

The schema enables RLS and grants no table access to anonymous visitors. Only a signed-in user explicitly added to `admin_profiles` can read or modify business data. The SQL migration also creates database-level unique indexes so an active seat cannot be assigned to two employees and an employee cannot hold two active seats. A minimal sign-in gate is included now because the database requires an authenticated administrator; Phase 7 will extend the full authentication and authorization hardening.

### C. Create the first administrator

1. In Supabase, open **Authentication → Users → Add user**.
2. Create an administrator using an email and a strong password you control. Do not use a public sign-up flow.
3. Copy the new user's UUID from the Users page.
4. In **SQL Editor**, run this statement, replacing the placeholder UUID and display name:

```sql
insert into public.admin_profiles (user_id, display_name, role)
values ('PASTE_AUTH_USER_UUID_HERE', 'Abhishek Gupta', 'admin')
on conflict (user_id) do update set role = 'admin';
```

5. In SeatSync, sign in using that email and password. The app checks the admin profile and loads the database-backed overview, employee directory, seat plan and activity history.

If you sign in before creating your admin profile, SeatSync displays your Auth user UUID and a ready-to-copy SQL statement for the one-time promotion step.

### D. What is connected in Phase 3?

- Supabase Auth sign-in gate for administrator accounts.
- Database loading of employee, seat and activity records from PostgreSQL.
- Database-derived occupied/available/unavailable seat status.
- RLS policies and an admin-only view/function layer.
- Transactional `assign_seat` and `release_employee_seat` PostgreSQL functions used by the Phase 5 seating UI.

### E. Phase 4 — Employee management

The employee directory now reads and writes to the connected Supabase PostgreSQL database.

Available actions:

- Add an employee. PostgreSQL generates the `EMP-####` employee code through the migration trigger.
- Edit name, email, department, designation, phone and joining date.
- View the complete employee profile and current seat assignment.
- Delete an employee after confirmation. The database trigger releases their active seat and the employee audit trigger records the deletion.
- Search by name, employee code, email, department, designation or phone.
- Filter by department and assigned/unassigned state.
- Export the loaded employee directory as CSV.
- Mark fictional seed rows with a `DEMO` label so they are distinguishable from added records.

Employee writes use the signed-in Supabase user and existing admin-only RLS policies. The browser only uses the publishable key; no service-role key is required. Email uniqueness, field constraints and employee-code generation are enforced by PostgreSQL as well as frontend validation.

Seat assignments are managed from the Seating Plan page. To move an employee, select an available seat and choose that employee; the database transaction releases their previous seat and assigns the new one atomically. Releasing a seat requires confirmation and leaves the employee profile intact.

### F. What remains for later phases?

- Phase 5 is implemented: the seating UI calls the existing transactional `assign_seat` and `release_employee_seat` functions, with confirmation, error handling and post-mutation data refresh.
- Phase 6 connects Gemini through a secure server endpoint.
- Phase 7 hardens authentication and admin lifecycle/security controls.

### E. Demo data safety

All seed employees use `@seatsync.demo` addresses and are fictional. The seed script is intended for development/demo projects. Before importing real employee records into a production workspace, remove the sample employees/seats/allocations and load approved company data. Never use real employee data in a public demo repository.

## GitHub and deployment

GitHub repository and live deployment are intentionally placeholders until Phase 9/10.
Do not publish real credentials or personal employee data in the demo repository.

## Screenshots

Add updated screenshots here after running the application locally. Do not include screenshots that expose real employee information or credentials.

## Live deployment

Not deployed yet — deployment is planned for Phase 9.

## Current phase status

Phase 4 provides database-backed employee create, edit, delete, profile details, search, department/seat filters and CSV export for authenticated administrators. Phase 5 adds persistent seat assignment, moving an employee between seats, seat release, database-side unavailable/duplicate-seat validation and activity history. Without Supabase credentials, the local demo mode remains in-memory and resets on refresh.

### Phase 2 screens

- Overview with workspace KPIs, utilization, department distribution, seating previews and activity.
- Seating plan with floor, section, department and status filters; seat detail and assignment/reassignment flows.
- Employee directory with search, department and assignment filters, profile details, add/edit/delete dialogs and CSV export. In connected mode, create/update/delete operations persist in Supabase.
- AI assistant interface with prompt suggestions and an explicit not-yet-connected state.
- Activity history, insights and workspace settings screens.

### Demo data notice

The seed dataset contains 24 fictional demo employee records and 40 seats across two floors. Demo employees are marked with a `DEMO` label in the directory. Deleting a demo employee removes that record from the connected database; the original seed script is safe to re-run for records with their existing employee codes, but it does not recreate rows manually deleted from the database. Do not use the demo data as a production allocation system.
