-- Run after testing Phase 4 employee create/update/delete actions.
-- This query confirms the employee total and latest employee audit events.

select
  count(*) as total_employees,
  count(*) filter (where is_demo = true) as demo_employees,
  count(*) filter (where is_demo = false) as non_demo_employees
from public.employees;

select
  action,
  details ->> 'employeeName' as employee_name,
  details ->> 'employeeCode' as employee_code,
  details ->> 'message' as event_summary,
  performed_by_name,
  created_at
from public.activity_logs
where action in ('employee_added', 'employee_updated', 'employee_removed')
order by created_at desc
limit 20;

-- Active seat allocations must never exceed one per employee or one per seat.
select employee_id, count(*) as active_allocations
from public.seat_allocations
where released_at is null and employee_id is not null
group by employee_id
having count(*) > 1;

select seat_id, count(*) as active_allocations
from public.seat_allocations
where released_at is null
group by seat_id
having count(*) > 1;
