# Phase 4 — Employee Management

## Implemented

- Authenticated administrator-only employee create, update and delete operations through Supabase JS.
- PostgreSQL-generated employee codes (`EMP-####`) through the existing `employees_assign_code` trigger.
- Database email uniqueness and field constraints remain authoritative; the form performs matching client-side validation for faster feedback.
- Employee deletion invokes the existing database trigger to release an active seat, while audit triggers write to `activity_logs`.
- Profile details modal showing email, phone, department, designation, joining date, employee code and current seat.
- Search across name, code, email, department, designation and phone.
- Department and assigned/unassigned filters.
- CSV export of the current database-backed directory.
- Seeded sample records carry a visible `DEMO` tag.

## No new SQL migration is needed

The Phase 3 migration already grants authenticated administrators employee INSERT/UPDATE/DELETE and has row-level security policies for those operations. It also contains the employee-code generator and audit/delete triggers. Apply the Phase 3 migration only once.

## Seat assignment boundary

The employee form shows the current seat as read-only in connected mode. Persistent seat assignment and release will be implemented in Phase 5 through the existing `assign_seat` and `release_employee_seat` transactional RPCs.

## Manual acceptance tests

1. Add an employee with a unique email. Confirm the database creates an `EMP-####` employee code.
2. Refresh the browser. Confirm the new record remains.
3. Edit the employee's department and designation. Refresh and confirm the changes remain.
4. Attempt to create another employee with the same email. Confirm the UI/database rejects it.
5. Search by name, employee code and email; test department and assigned/unassigned filters.
6. Open the employee details view and confirm profile fields are correct.
7. Delete a test employee. Confirm it disappears after refresh and that `activity_logs` contains `employee_removed`.
8. If the employee had an active seat, confirm `seat_overview` reports that seat as available after deletion.
9. Export CSV and verify the row count/columns.

Do not use one of the seeded demo employees for the first delete test unless you intentionally want to remove that fictional record.
