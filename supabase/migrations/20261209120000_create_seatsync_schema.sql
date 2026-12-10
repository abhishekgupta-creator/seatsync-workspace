-- SeatSync Phase 3: secure PostgreSQL schema, constraints, RLS and allocation RPCs.
-- Run this migration before supabase/seed.sql.

create schema if not exists private;

create sequence if not exists public.employee_code_seq start with 1000 increment by 1;

create table if not exists public.admin_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'SeatSync Administrator',
  role text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  employee_code text not null unique,
  full_name text not null check (length(trim(full_name)) between 2 and 120),
  email text not null check (email = lower(trim(email))) check (position('@' in email) > 1),
  department text not null check (length(trim(department)) between 2 and 80),
  designation text not null check (length(trim(designation)) between 2 and 100),
  phone text,
  joining_date date,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint employees_code_format check (employee_code ~ '^EMP-[0-9]{4,}$')
);

create unique index if not exists employees_email_lower_uidx
  on public.employees (lower(email));

create index if not exists employees_department_idx
  on public.employees (department);

create table if not exists public.seats (
  id uuid primary key default gen_random_uuid(),
  seat_number text not null unique check (seat_number ~ '^[A-Z]-[0-9]{2}$'),
  floor integer not null check (floor >= 1),
  section text not null check (length(trim(section)) between 2 and 80),
  -- 'occupied' is deliberately not stored here. Occupancy is derived from active allocations.
  status text not null default 'available' check (status in ('available', 'unavailable')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists seats_floor_section_idx
  on public.seats (floor, section);

create table if not exists public.seat_allocations (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid references public.employees (id) on delete set null,
  seat_id uuid not null references public.seats (id) on delete restrict,
  assigned_at timestamptz not null default now(),
  released_at timestamptz,
  assigned_by uuid references auth.users (id) on delete set null,
  source text not null default 'admin' check (source in ('admin', 'ai', 'seed', 'system')),
  constraint seat_allocation_release_after_assign check (released_at is null or released_at >= assigned_at)
);

-- These partial unique indexes are the final database-level protection against double booking.
create unique index if not exists one_active_allocation_per_employee_uidx
  on public.seat_allocations (employee_id)
  where employee_id is not null and released_at is null;

create unique index if not exists one_active_allocation_per_seat_uidx
  on public.seat_allocations (seat_id)
  where released_at is null;

create index if not exists seat_allocations_employee_history_idx
  on public.seat_allocations (employee_id, assigned_at desc);

create index if not exists seat_allocations_seat_history_idx
  on public.seat_allocations (seat_id, assigned_at desc);

create table if not exists public.activity_logs (
  id bigint generated always as identity primary key,
  action text not null check (action in (
    'employee_added', 'employee_updated', 'employee_removed',
    'seat_assigned', 'seat_moved', 'seat_released'
  )),
  details jsonb not null default '{}'::jsonb,
  employee_id uuid references public.employees (id) on delete set null,
  seat_id uuid references public.seats (id) on delete set null,
  performed_by uuid references auth.users (id) on delete set null,
  performed_by_name text not null default 'System',
  source text not null default 'admin' check (source in ('admin', 'ai', 'seed', 'system')),
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_created_at_idx
  on public.activity_logs (created_at desc);

create index if not exists activity_logs_employee_idx
  on public.activity_logs (employee_id, created_at desc);

-- Private role-check helper. It cannot be called by anonymous visitors.
create or replace function private.is_seatsync_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_profiles ap
    where ap.user_id = (select auth.uid())
      and ap.role = 'admin'
  );
$$;

revoke all on function private.is_seatsync_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_seatsync_admin() to authenticated;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function private.assign_employee_code()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.employee_code is null or trim(new.employee_code) = '' then
    new.employee_code := 'EMP-' || lpad(nextval('public.employee_code_seq')::text, 4, '0');
  end if;
  new.email := lower(trim(new.email));
  new.full_name := trim(new.full_name);
  new.department := trim(new.department);
  new.designation := trim(new.designation);
  return new;
end;
$$;

create or replace function private.log_employee_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
  v_employee_id uuid;
  v_name text;
  v_code text;
  v_details jsonb;
  v_actor_name text;
  v_source text;
begin
  if tg_op = 'INSERT' then
    v_action := 'employee_added';
    v_employee_id := new.id;
    v_name := new.full_name;
    v_code := new.employee_code;
  elsif tg_op = 'UPDATE' then
    v_action := 'employee_updated';
    v_employee_id := new.id;
    v_name := new.full_name;
    v_code := new.employee_code;
  else
    v_action := 'employee_removed';
    v_employee_id := old.id;
    v_name := old.full_name;
    v_code := old.employee_code;
  end if;

  select coalesce(u.email, 'System') into v_actor_name
  from auth.users u
  where u.id = (select auth.uid());

  v_source := case when (select auth.uid()) is null then 'system' else 'admin' end;
  v_details := jsonb_build_object(
    'employeeName', v_name,
    'employeeCode', v_code,
    'message', case v_action
      when 'employee_added' then v_name || ' was added to the directory'
      when 'employee_updated' then v_name || '''s profile was updated'
      else v_name || ' was removed from the directory'
    end
  );

  insert into public.activity_logs (action, details, employee_id, performed_by, performed_by_name, source)
  values (v_action, v_details, v_employee_id, (select auth.uid()), coalesce(v_actor_name, 'Database seed'), v_source);

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function private.release_deleted_employee_seat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.seat_allocations
  set released_at = now()
  where employee_id = old.id and released_at is null;
  return old;
end;
$$;

create or replace function public.assign_seat(p_employee_id uuid, p_seat_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_employee_name text;
  v_employee_code text;
  v_seat_number text;
  v_seat_status text;
  v_existing_allocation_id uuid;
  v_previous_seat_id uuid;
  v_previous_seat_number text;
  v_conflict_name text;
  v_new_allocation_id uuid;
  v_actor_name text;
  v_action text;
begin
  if not private.is_seatsync_admin() then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;

  select e.full_name, e.employee_code
    into v_employee_name, v_employee_code
  from public.employees e
  where e.id = p_employee_id
  for update;

  if v_employee_name is null then
    raise exception 'Employee not found.' using errcode = 'P0002';
  end if;

  select s.seat_number, s.status
    into v_seat_number, v_seat_status
  from public.seats s
  where s.id = p_seat_id
  for update;

  if v_seat_number is null then
    raise exception 'Seat not found.' using errcode = 'P0002';
  end if;
  if v_seat_status = 'unavailable' then
    raise exception 'This seat is unavailable.' using errcode = '23514';
  end if;

  select sa.id, sa.seat_id, s.seat_number
    into v_existing_allocation_id, v_previous_seat_id, v_previous_seat_number
  from public.seat_allocations sa
  join public.seats s on s.id = sa.seat_id
  where sa.employee_id = p_employee_id and sa.released_at is null
  for update of sa;

  if v_existing_allocation_id is not null and v_previous_seat_id = p_seat_id then
    return jsonb_build_object('status', 'unchanged', 'allocation_id', v_existing_allocation_id,
      'employee_code', v_employee_code, 'seat_number', v_seat_number);
  end if;

  select e.full_name into v_conflict_name
  from public.seat_allocations sa
  join public.employees e on e.id = sa.employee_id
  where sa.seat_id = p_seat_id and sa.released_at is null
    and sa.employee_id <> p_employee_id
  for update of sa;

  if v_conflict_name is not null then
    raise exception 'Seat % is already assigned to %.', v_seat_number, v_conflict_name using errcode = '23505';
  end if;

  if v_existing_allocation_id is not null then
    update public.seat_allocations
    set released_at = now()
    where id = v_existing_allocation_id;
  end if;

  insert into public.seat_allocations (employee_id, seat_id, assigned_by, source)
  values (p_employee_id, p_seat_id, (select auth.uid()), 'admin')
  returning id into v_new_allocation_id;

  select coalesce(u.email, 'Administrator') into v_actor_name
  from auth.users u where u.id = (select auth.uid());

  v_action := case when v_existing_allocation_id is null then 'seat_assigned' else 'seat_moved' end;
  insert into public.activity_logs (action, details, employee_id, seat_id, performed_by, performed_by_name, source)
  values (
    v_action,
    jsonb_build_object(
      'employeeName', v_employee_name,
      'employeeCode', v_employee_code,
      'fromSeat', v_previous_seat_number,
      'toSeat', v_seat_number,
      'message', case when v_previous_seat_number is null
        then v_employee_name || ' was assigned to ' || v_seat_number
        else v_employee_name || ' moved from ' || v_previous_seat_number || ' to ' || v_seat_number end
    ),
    p_employee_id, p_seat_id, (select auth.uid()), coalesce(v_actor_name, 'Administrator'), 'admin'
  );

  return jsonb_build_object('status', 'assigned', 'allocation_id', v_new_allocation_id,
    'employee_code', v_employee_code, 'seat_number', v_seat_number,
    'previous_seat_number', v_previous_seat_number);
end;
$$;

create or replace function public.release_employee_seat(p_employee_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_employee_name text;
  v_employee_code text;
  v_seat_id uuid;
  v_seat_number text;
  v_allocation_id uuid;
  v_actor_name text;
begin
  if not private.is_seatsync_admin() then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;

  select e.full_name, e.employee_code into v_employee_name, v_employee_code
  from public.employees e where e.id = p_employee_id for update;
  if v_employee_name is null then
    raise exception 'Employee not found.' using errcode = 'P0002';
  end if;

  select sa.id, sa.seat_id, s.seat_number
    into v_allocation_id, v_seat_id, v_seat_number
  from public.seat_allocations sa
  join public.seats s on s.id = sa.seat_id
  where sa.employee_id = p_employee_id and sa.released_at is null
  for update of sa;

  if v_allocation_id is null then
    return jsonb_build_object('status', 'unchanged', 'employee_code', v_employee_code);
  end if;

  update public.seat_allocations set released_at = now() where id = v_allocation_id;
  select coalesce(u.email, 'Administrator') into v_actor_name
  from auth.users u where u.id = (select auth.uid());

  insert into public.activity_logs (action, details, employee_id, seat_id, performed_by, performed_by_name, source)
  values (
    'seat_released',
    jsonb_build_object('employeeName', v_employee_name, 'employeeCode', v_employee_code,
      'fromSeat', v_seat_number, 'message', v_seat_number || ' was released from ' || v_employee_name),
    p_employee_id, v_seat_id, (select auth.uid()), coalesce(v_actor_name, 'Administrator'), 'admin'
  );

  return jsonb_build_object('status', 'released', 'employee_code', v_employee_code, 'seat_number', v_seat_number);
end;
$$;

-- Database view derives occupancy from active allocations; seat status itself is only available/unavailable.
create or replace view public.seat_overview
with (security_invoker = true)
as
select
  s.id,
  s.seat_number,
  s.floor,
  s.section,
  case
    when s.status = 'unavailable' then 'unavailable'
    when sa.id is not null then 'occupied'
    else 'available'
  end as status,
  e.employee_code,
  e.id as employee_id,
  s.is_demo
from public.seats s
left join public.seat_allocations sa
  on sa.seat_id = s.id and sa.released_at is null
left join public.employees e on e.id = sa.employee_id;

-- updated_at + employee audit triggers.
drop trigger if exists admin_profiles_set_updated_at on public.admin_profiles;
create trigger admin_profiles_set_updated_at before update on public.admin_profiles
for each row execute function private.set_updated_at();

drop trigger if exists employees_assign_code on public.employees;
create trigger employees_assign_code before insert or update on public.employees
for each row execute function private.assign_employee_code();

drop trigger if exists employees_set_updated_at on public.employees;
create trigger employees_set_updated_at before update on public.employees
for each row execute function private.set_updated_at();

drop trigger if exists seats_set_updated_at on public.seats;
create trigger seats_set_updated_at before update on public.seats
for each row execute function private.set_updated_at();

drop trigger if exists employees_release_active_seat_before_delete on public.employees;
create trigger employees_release_active_seat_before_delete before delete on public.employees
for each row execute function private.release_deleted_employee_seat();

drop trigger if exists employees_activity_log on public.employees;
create trigger employees_activity_log
  after insert or update or delete on public.employees
  for each row execute function private.log_employee_change();

-- Enable RLS on every exposed table.
alter table public.admin_profiles enable row level security;
alter table public.employees enable row level security;
alter table public.seats enable row level security;
alter table public.seat_allocations enable row level security;
alter table public.activity_logs enable row level security;

-- Least-privilege grants. No access is granted to anon.
revoke all on public.admin_profiles, public.employees, public.seats,
  public.seat_allocations, public.activity_logs from anon, authenticated;
revoke all on public.seat_overview from anon, authenticated;

grant select on public.admin_profiles to authenticated;
grant select, insert, update, delete on public.employees to authenticated;
grant select, update on public.seats to authenticated;
grant select on public.seat_allocations, public.activity_logs, public.seat_overview to authenticated;
grant usage, select on sequence public.employee_code_seq to authenticated;
grant execute on function public.assign_seat(uuid, uuid) to authenticated;
grant execute on function public.release_employee_seat(uuid) to authenticated;

-- Admins can inspect their own profile before the application finishes loading.
drop policy if exists "Admins can view own profile" on public.admin_profiles;
create policy "Admins can view own profile"
on public.admin_profiles for select to authenticated
using ((select auth.uid()) = user_id or (select private.is_seatsync_admin()));

-- All business data is visible only to authenticated users explicitly listed as administrators.
drop policy if exists "Admins can read employees" on public.employees;
create policy "Admins can read employees" on public.employees for select to authenticated
using ((select private.is_seatsync_admin()));

drop policy if exists "Admins can insert employees" on public.employees;
create policy "Admins can insert employees" on public.employees for insert to authenticated
with check ((select private.is_seatsync_admin()));

drop policy if exists "Admins can update employees" on public.employees;
create policy "Admins can update employees" on public.employees for update to authenticated
using ((select private.is_seatsync_admin()))
with check ((select private.is_seatsync_admin()));

drop policy if exists "Admins can delete employees" on public.employees;
create policy "Admins can delete employees" on public.employees for delete to authenticated
using ((select private.is_seatsync_admin()));

drop policy if exists "Admins can read seats" on public.seats;
create policy "Admins can read seats" on public.seats for select to authenticated
using ((select private.is_seatsync_admin()));

drop policy if exists "Admins can update seats" on public.seats;
create policy "Admins can update seats" on public.seats for update to authenticated
using ((select private.is_seatsync_admin()))
with check ((select private.is_seatsync_admin()));

drop policy if exists "Admins can read allocations" on public.seat_allocations;
create policy "Admins can read allocations" on public.seat_allocations for select to authenticated
using ((select private.is_seatsync_admin()));

drop policy if exists "Admins can read activity" on public.activity_logs;
create policy "Admins can read activity" on public.activity_logs for select to authenticated
using ((select private.is_seatsync_admin()));

-- Public RPCs are callable only by authenticated users; the function itself checks admin membership.
revoke all on function public.assign_seat(uuid, uuid) from public, anon;
revoke all on function public.release_employee_seat(uuid) from public, anon;

comment on table public.employees is 'SeatSync employee directory. is_demo marks fictional seeded records.';
comment on table public.seats is 'Seat inventory. Occupancy is derived from active seat_allocations.';
comment on table public.seat_allocations is 'Allocation history; released_at is null for the active allocation.';
comment on view public.seat_overview is 'RLS-aware seat status with current employee assignment.';
