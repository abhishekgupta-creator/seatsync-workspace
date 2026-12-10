# SeatSync development phases

- [x] Phase 1 — Project setup and folder structure (local dev server verified by user screenshot).
- [x] Phase 2 — Responsive frontend interface and interactive demo preview.
- [x] Phase 3 — Supabase schema, security policies, demo seed data and database-backed dashboard loading. User verified the expected 24 employees, 40 seats, 22 occupied, 16 available and 2 unavailable.
- [x] Phase 4 — Supabase employee create/update/delete, profile details, server-side employee-code generation, audit logging, search, department/assignment filters and CSV export. User verified add/edit persistence, delete/audit logging and CSV export; duplicate-email form validation needs a separate targeted regression test.
- [x] Phase 5 implementation — Seating UI calls admin-only transactional `assign_seat` and `release_employee_seat` RPCs, supports moving an employee by choosing a new available seat, confirms seat release, refreshes database records and reports allocation conflicts.
- [ ] Phase 6 — Secure Gemini API workflow with backend validation and confirmation.
- [ ] Phase 7 — Authentication hardening, admin lifecycle/role management and security review.
- [ ] Phase 8 — Functional and security testing.
- [ ] Phase 9 — Vercel deployment.
- [ ] Phase 10 — Public GitHub repository and documentation.

Without Supabase environment variables, the app remains in the clearly labelled Phase 2 in-memory demo mode. With Supabase configured, the app requires an authenticated administrator and loads employees, seats and activity from PostgreSQL. Phase 4 employee create/update/delete operations persist through RLS-protected Supabase queries. Phase 5 assignment and release operations use PostgreSQL RPCs that validate admin access, unavailable seats, existing allocations and duplicate seat conflicts atomically.

Note: a minimal Supabase sign-in gate is included in Phase 3 so RLS-protected records are never exposed anonymously. Phase 7 remains responsible for the broader authentication/security hardening and final security tests.


## Phase 5 acceptance tests

1. Open an available seat and assign an unassigned employee. Confirm the tile becomes occupied and the employee profile shows the seat.
2. Refresh the browser and confirm the assignment persists.
3. Open another available seat and select an employee who already has a seat. Confirm the UI warns that the employee will move.
4. Save the move. Confirm the new seat is occupied, the previous seat is available and an activity record appears.
5. Try assigning an unavailable seat (if the control is exposed by a future admin availability feature); the database must reject the RPC.
6. Open an occupied seat and release the assignment after confirmation. Confirm the employee remains in the directory and the seat becomes available.
7. Refresh and verify all changes remain in PostgreSQL.
8. Try assigning a seat already occupied by another employee via concurrent sessions; the database unique constraint must reject duplicate active allocations.

No new SQL migration is required for Phase 5: it uses the `assign_seat` and `release_employee_seat` functions created by the Phase 3 migration.
