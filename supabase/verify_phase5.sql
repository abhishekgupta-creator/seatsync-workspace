-- Read-only verification for SeatSync Phase 5.
-- Run in the Supabase SQL Editor while signed in as a database owner.

-- Current seat distribution. Initial seeded workspace: 22 occupied, 16 available, 2 unavailable.
select status, count(*) as total
from public.seat_overview
group by status
order by status;

-- No seat can have more than one active allocation. Expected: 0 rows.
select seat_id, count(*) as active_allocations
from public.seat_allocations
where released_at is null
group by seat_id
having count(*) > 1;

-- No employee can have more than one active allocation. Expected: 0 rows.
select employee_id, count(*) as active_allocations
from public.seat_allocations
where released_at is null
group by employee_id
having count(*) > 1;

-- Latest seating activity. This becomes populated after Phase 5 actions.
select action, details ->> 'message' as activity, created_at, performed_by_name
from public.activity_logs
where action in ('seat_assigned', 'seat_moved', 'seat_released')
order by created_at desc
limit 20;
