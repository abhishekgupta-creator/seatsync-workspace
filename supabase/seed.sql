-- SeatSync sample workspace: 24 fictional employees and 40 desks.
-- Safe to re-run; employee/seat codes are unique and existing seed rows are kept.

insert into public.employees
  (employee_code, full_name, email, department, designation, phone, joining_date, is_demo)
values
  ('EMP-1001', 'Abhishek Gupta', 'abhishek.gupta@seatsync.demo', 'Engineering', 'Frontend Developer', '+91 98765 10001', '2024-03-18', true),
  ('EMP-1002', 'Priya Sharma', 'priya.sharma@seatsync.demo', 'Human Resources', 'HR Business Partner', '+91 98765 10002', '2023-11-06', true),
  ('EMP-1003', 'Rahul Sharma', 'rahul.sharma@seatsync.demo', 'Engineering', 'Backend Developer', '+91 98765 10003', '2022-08-22', true),
  ('EMP-1004', 'Neha Verma', 'neha.verma@seatsync.demo', 'Design', 'Product Designer', '+91 98765 10004', '2024-01-15', true),
  ('EMP-1005', 'Arjun Mehta', 'arjun.mehta@seatsync.demo', 'Finance', 'Financial Analyst', '+91 98765 10005', '2021-06-14', true),
  ('EMP-1006', 'Ananya Singh', 'ananya.singh@seatsync.demo', 'Marketing', 'Marketing Specialist', '+91 98765 10006', '2023-04-03', true),
  ('EMP-1007', 'Karan Patel', 'karan.patel@seatsync.demo', 'Engineering', 'QA Engineer', '+91 98765 10007', '2022-10-10', true),
  ('EMP-1008', 'Sneha Iyer', 'sneha.iyer@seatsync.demo', 'Operations', 'Operations Associate', '+91 98765 10008', '2024-06-24', true),
  ('EMP-1009', 'Vikram Joshi', 'vikram.joshi@seatsync.demo', 'Sales', 'Account Executive', '+91 98765 10009', '2021-09-13', true),
  ('EMP-1010', 'Meera Nair', 'meera.nair@seatsync.demo', 'Customer Success', 'Customer Success Manager', '+91 98765 10010', '2023-02-20', true),
  ('EMP-1011', 'Rohan Kapoor', 'rohan.kapoor@seatsync.demo', 'Engineering', 'Software Engineer', '+91 98765 10011', '2024-05-06', true),
  ('EMP-1012', 'Ishita Rao', 'ishita.rao@seatsync.demo', 'Design', 'UX Researcher', '+91 98765 10012', '2022-03-28', true),
  ('EMP-1013', 'Aditya Malhotra', 'aditya.malhotra@seatsync.demo', 'Sales', 'Sales Manager', '+91 98765 10013', '2020-12-07', true),
  ('EMP-1014', 'Kavya Reddy', 'kavya.reddy@seatsync.demo', 'Human Resources', 'Talent Acquisition', '+91 98765 10014', '2024-07-01', true),
  ('EMP-1015', 'Siddharth Jain', 'siddharth.jain@seatsync.demo', 'Finance', 'Accounts Executive', '+91 98765 10015', '2022-01-17', true),
  ('EMP-1016', 'Tanya Das', 'tanya.das@seatsync.demo', 'Marketing', 'Content Strategist', '+91 98765 10016', '2023-09-11', true),
  ('EMP-1017', 'Devansh Khanna', 'devansh.khanna@seatsync.demo', 'Engineering', 'DevOps Engineer', '+91 98765 10017', '2021-11-29', true),
  ('EMP-1018', 'Pooja Menon', 'pooja.menon@seatsync.demo', 'Operations', 'Office Administrator', '+91 98765 10018', '2020-08-03', true),
  ('EMP-1019', 'Nikhil Bansal', 'nikhil.bansal@seatsync.demo', 'Customer Success', 'Support Specialist', '+91 98765 10019', '2024-02-12', true),
  ('EMP-1020', 'Aarav Chawla', 'aarav.chawla@seatsync.demo', 'Engineering', 'Data Engineer', '+91 98765 10020', '2023-07-17', true),
  ('EMP-1021', 'Simran Kaur', 'simran.kaur@seatsync.demo', 'Human Resources', 'People Operations', '+91 98765 10021', '2024-08-05', true),
  ('EMP-1022', 'Kabir Sethi', 'kabir.sethi@seatsync.demo', 'Marketing', 'Growth Associate', '+91 98765 10022', '2022-12-12', true),
  ('EMP-1023', 'Diya Bose', 'diya.bose@seatsync.demo', 'Design', 'Visual Designer', '+91 98765 10023', '2023-05-22', true),
  ('EMP-1024', 'Yash Agarwal', 'yash.agarwal@seatsync.demo', 'Sales', 'Business Development', '+91 98765 10024', '2024-04-08', true)
on conflict (employee_code) do nothing;

insert into public.seats (seat_number, floor, section, status, is_demo)
select
  chr(65 + ((n - 1) / 5)) || '-' || lpad((((n - 1) % 5) + 1)::text, 2, '0'),
  case when n <= 20 then 1 else 2 end,
  case when ((n - 1) % 20) < 10 then 'North Wing' else 'South Wing' end,
  case when n in (33, 39) then 'unavailable' else 'available' end,
  true
from generate_series(1, 40) as n
on conflict (seat_number) do nothing;

-- Seed the first 22 demo employees into the first 22 desks (A-01 through E-02).
with ordered_employees as (
  select id, row_number() over (order by employee_code) as rn
  from public.employees
  where is_demo = true
), seat_targets as (
  select
    id,
    chr(65 + ((rn - 1) / 5)) || '-' || lpad((((rn - 1) % 5) + 1)::text, 2, '0') as seat_number
  from ordered_employees
  where rn <= 22
), inserted_allocations as (
  insert into public.seat_allocations (employee_id, seat_id, source)
  select e.id, s.id, 'seed'
  from seat_targets t
  join public.employees e on e.id = t.id
  join public.seats s on s.seat_number = t.seat_number
  where not exists (
    select 1 from public.seat_allocations a
    where a.employee_id = e.id and a.released_at is null
  )
  on conflict do nothing
  returning employee_id, seat_id
)
insert into public.activity_logs (action, details, employee_id, seat_id, performed_by_name, source)
select
  'seat_assigned',
  jsonb_build_object(
    'employeeName', e.full_name,
    'employeeCode', e.employee_code,
    'toSeat', s.seat_number,
    'message', e.full_name || ' was assigned to ' || s.seat_number
  ),
  e.id, s.id, 'Database seed', 'seed'
from inserted_allocations a
join public.employees e on e.id = a.employee_id
join public.seats s on s.id = a.seat_id;

select setval(
  'public.employee_code_seq',
  greatest(
    1024,
    (select last_value from public.employee_code_seq),
    coalesce((select max(regexp_replace(employee_code, '^EMP-', '')::bigint) from public.employees), 1000)
  ),
  true
);
