# Phase 2 — Frontend UI

## Delivered screens

1. Overview — workspace KPIs, utilization ring, department breakdown, two floor previews and recent activity.
2. Seating plan — 40 seats on two floors, seat status, floor/wing/status/department filters, seat detail modal, assign/reassign/release flows.
3. Employees — search, department filter, add/edit/delete, seat assignment, validation and CSV export.
4. AI assistant — conversational UI, example prompts and a clear not-connected state until Phase 6.
5. Activity log — demo allocation and employee events.
6. Insights — department headcount and seat allocation summary.
7. Settings/help — workspace information and upcoming integration stages.

## Phase 2 behavior and limitations

- Demo workspace contains fictional sample data: 24 employees, 40 seats, 8 departments and 2 floors.
- All employee and seat changes are React in-memory state. Reloading the page resets them.
- The CSV export downloads the current in-memory employee list.
- Gemini is not connected. The assistant does not produce fabricated AI answers and its Send action remains disabled.
- Supabase, authentication, RLS, server validation and persistent activity logs are not implemented yet.
- Do not use the demo with real employee information or for production seat assignment.

## Checks completed in the build workspace

- JSX syntax parsing passed for App, layout components, modal, main entry and sample data.
- Demo-data integrity check passed: employee IDs and seat IDs unique; no duplicate active seat assignments; employee-to-seat mappings consistent.
- Stylesheet opening and closing brace counts match.
- `npm install` did not complete in the build workspace because package downloads stalled. Consequently `npm run build` was not verified here. Run both commands locally after extracting this project.
