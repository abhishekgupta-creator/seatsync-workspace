-- Run these read-only checks in the Supabase SQL Editor after migration + seed.
select 'employees' as check_name, count(*) as actual_count from public.employees where is_demo = true
union all
select 'seats', count(*) from public.seats where is_demo = true
union all
select 'active allocations', count(*) from public.seat_allocations where released_at is null and source = 'seed'
union all
select 'available demo seats', count(*) from public.seat_overview where is_demo = true and status = 'available'
union all
select 'unavailable demo seats', count(*) from public.seat_overview where is_demo = true and status = 'unavailable';

-- Expected for an untouched demo seed: 24 employees, 40 seats, 22 active allocations,
-- 16 available seats and 2 unavailable seats.
select seat_number, floor, section, status, employee_code
from public.seat_overview
where is_demo = true
order by seat_number;

-- This query should show RLS enabled for the protected tables.
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('admin_profiles', 'employees', 'seats', 'seat_allocations', 'activity_logs')
order by tablename;
