# SeatSync – Employee Seating Management System

**SeatSync** is a web-based office seating management application designed to help workspace administrators manage employees, office seats, seating allocations and workspace activity from one centralized dashboard.

It combines a responsive React interface, Supabase-powered database operations and a Google Gemini AI assistant to make office seating management easier and more efficient.

## Live Demo

**Live Application:** https://seatsync-workspace.vercel.app

**GitHub Repository:** `seatsync-workspace`

## Key Features

- **Workspace Dashboard:** View employee statistics, total seats, occupied seats, available seats and office occupancy.
- **Seating Plan:** View and manage seats across multiple floors and sections.
- **Employee Management:** Manage employee records and browse the employee directory.
- **Seat Allocation:** Assign, reassign and release employee seats.
- **Activity Log:** Track workspace activities and seating changes.
- **AI Assistant:** Ask natural-language questions about employees, seating availability and workspace information.
- **AI-assisted Actions:** Review and confirm proposed seat assignments, moves and releases before database changes are executed.
- **Secure Authentication:** Administrator sign-in with Supabase Auth and role-based access.
- **Responsive Interface:** Workspace layout designed to adapt to different screen sizes.

## Technology Stack

| Technology | Purpose |
|---|---|
| React 19 | Frontend interface |
| Vite | Development and production build |
| JavaScript | Application logic |
| Tailwind CSS | Styling integration |
| Lucide React | Icons |
| Recharts | Dashboard visualizations |
| Supabase | Authentication and PostgreSQL database |
| Google Gemini API | AI assistant |
| Express.js | Backend API |
| Vercel | Production hosting |
| Git & GitHub | Version control |

## Application Architecture

- React frontend handles the dashboard and user interactions.
- Supabase manages authentication and persistent workspace data.
- PostgreSQL functions handle protected seat allocation operations.
- Express API handles server-side AI requests.
- Google Gemini generates responses and action proposals.
- Vercel hosts the deployed application.

## Security

- Supabase Row Level Security (RLS).
- Administrator-only database operations.
- Server-side handling of Gemini API credentials.
- Confirmation before AI-proposed seating changes.
- Database-level validation for seat allocation.

## Run Locally

### Requirements

- Node.js 22.12 or newer
- npm
- Git

### Installation

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd seatsync-workspace
npm install
```

Create a `.env.local` file and configure:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
GEMINI_API_KEY=your_gemini_api_key
SUPABASE_SERVICE_ROLE_KEY=your_server_only_service_role_key
```

Never commit `.env.local` or expose server-only credentials in frontend code.

### Start Development Server

```bash
npm run dev
```

### Production Build

```bash
npm run build
```
## Application Screenshots

### 1. Dashboard
![SeatSync Dashboard](public/screenshots/dashboard.png)

### 2. Seating Plan
![Seating Plan](public/screenshots/seating-plan.png)

### 3. Employee Management
![Employee Management](public/screenshots/employees.png)

### 4. AI Assistant
![AI Assistant](public/screenshots/ai-assistant.png)


## Deployment

The frontend is deployed on Vercel and the source code is maintained on GitHub.

**Live Demo:** https://seatsync-workspace.vercel.app

---

**Project:** SeatSync – Employee Seating Management System  
**Developer:** Abhishek Gupta  
**Status:** Deployed