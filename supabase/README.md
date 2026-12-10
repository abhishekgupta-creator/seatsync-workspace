# Supabase database files

- `migrations/20261209120000_create_seatsync_schema.sql` — tables, constraints, RLS, audit triggers, views and transactional allocation functions.
- `seed.sql` — 24 fictional demo employees, 40 seats and 22 initial allocations.
- `verify.sql` — read-only checks to confirm counts and RLS flags.

For the beginner setup, copy/run the migration SQL first, then `seed.sql`, in Supabase **SQL Editor**. See the root `README.md` for creating the first admin and connecting the React app.

The `private` schema contains the authorization helper and is not exposed through the Data API. The browser uses only the Supabase URL and publishable key. Do not put a service-role/secret key in a `VITE_` variable.
