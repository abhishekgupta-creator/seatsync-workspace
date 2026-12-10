# Phase 5 — Persistent Seating Management

## What is now connected

- Seat selection reads the database-backed `seat_overview` data.
- Assigning an employee calls `public.assign_seat(p_employee_id, p_seat_id)`.
- Choosing an employee who already has a seat moves them: the PostgreSQL function releases their previous allocation and creates the new active allocation in one transaction.
- Releasing an assignment asks for confirmation and calls `public.release_employee_seat(p_employee_id)`. The employee profile is retained.
- Successful mutations reload employees, `seat_overview`, and activity logs from Supabase.
- Database errors are surfaced in a toast; unavailable seats, missing records, permission errors and allocation conflicts are handled.
- Floor tab counts are calculated from loaded records instead of hardcoded.

## Security and data integrity

No service-role key is used in the browser. Seat changes are performed with the signed-in administrator's Supabase session and the existing database functions. Both functions check `private.is_seatsync_admin()`. The database rejects unavailable seats and conflicting active allocations. The partial unique indexes on active allocations remain the final protection against duplicate assignments.

## No migration required

The Phase 3 schema already defines and grants the two RPCs to authenticated users, while each function checks administrator membership. Do not re-run the Phase 3 migration or seed script for this phase.

## Update the local project

1. Keep a backup of the working Phase 4 folder.
2. Extract the Phase 5 ZIP to a separate temporary folder.
3. Copy the contents of its `seatsync` folder over the existing Phase 4 `seatsync` folder, allowing source files to be replaced.
4. Preserve the existing `.env.local` file and `node_modules` folder; the Phase 5 package does not contain secrets.
5. In the project terminal, run `npm run dev`. No new dependency or SQL command is required.

## Manual verification

- Assign an unassigned employee to an available seat and refresh.
- Move a currently assigned employee to another available seat; confirm the previous seat is released.
- Release an occupied seat after confirmation; confirm the employee remains in the directory.
- Check the Activity Log for `Seat assigned`, `Seat reassigned`, and `Seat released`.
- Confirm available/occupied counts update from the refreshed database view.

The local code has been statically parsed. Live PostgreSQL operations must be verified in the administrator's own Supabase project.
