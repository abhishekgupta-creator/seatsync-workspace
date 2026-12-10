import { supabase } from '../lib/supabase/client.js';

const ACTION_LABELS = {
  employee_added: 'Employee added',
  employee_updated: 'Employee updated',
  employee_removed: 'Employee removed',
  seat_assigned: 'Seat assigned',
  seat_moved: 'Seat reassigned',
  seat_released: 'Seat released',
};

const ACTION_TYPES = {
  employee_added: 'employee',
  employee_updated: 'employee',
  employee_removed: 'employee',
  seat_assigned: 'assign',
  seat_moved: 'move',
  seat_released: 'release',
};

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local.');
  }
}

function formatActivityTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

function employeePayload(form) {
  return {
    full_name: String(form.name || '').trim(),
    email: String(form.email || '').trim().toLowerCase(),
    department: String(form.department || '').trim(),
    designation: String(form.designation || '').trim(),
    phone: String(form.phone || '').trim() || null,
    joining_date: form.joiningDate || null,
  };
}

export function employeeErrorMessage(error) {
  const code = error?.code;
  const message = String(error?.message || 'The employee record could not be saved.');
  const lower = message.toLowerCase();

  if (code === '23505' || lower.includes('employees_email_lower_uidx')) {
    return 'This email address is already used by another employee.';
  }
  if (code === '42501' || lower.includes('row-level security')) {
    return 'Permission denied. Confirm that this signed-in account has an admin profile in Supabase.';
  }
  if (code === '23514' || code === '23502') {
    return 'Some employee details are invalid or missing. Check the required fields and try again.';
  }
  if (code === 'PGRST116') {
    return 'This employee record no longer exists. Refresh the page and try again.';
  }
  if (code === '23503') {
    return 'This employee is linked to another record and could not be removed.';
  }
  return message;
}

async function executeEmployeeMutation(query) {
  requireClient();
  const { data, error } = await query;
  if (error) {
    const wrapped = new Error(employeeErrorMessage(error));
    wrapped.cause = error;
    throw wrapped;
  }
  return data;
}

export async function createEmployeeRecord(form) {
  requireClient();
  const payload = { ...employeePayload(form), is_demo: false };
  return executeEmployeeMutation(
    supabase.from('employees')
      .insert(payload)
      .select('id, employee_code, full_name, email')
      .single()
  );
}

export async function updateEmployeeRecord(employeeDbId, form) {
  requireClient();
  if (!employeeDbId) throw new Error('The database employee ID is missing. Refresh the employee list and try again.');
  const payload = employeePayload(form);
  return executeEmployeeMutation(
    supabase.from('employees')
      .update(payload)
      .eq('id', employeeDbId)
      .select('id, employee_code, full_name, email')
      .single()
  );
}

export async function deleteEmployeeRecord(employeeDbId) {
  requireClient();
  if (!employeeDbId) throw new Error('The database employee ID is missing. Refresh the employee list and try again.');
  return executeEmployeeMutation(
    supabase.from('employees')
      .delete()
      .eq('id', employeeDbId)
      .select('id')
      .single()
  );
}

export async function loadAdminWorkspace() {
  requireClient();

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) return { isAdmin: false, reason: 'signed_out' };

  const { data: profile, error: profileError } = await supabase
    .from('admin_profiles')
    .select('user_id, display_name, role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (profileError) throw profileError;
  if (!profile || profile.role !== 'admin') {
    return { isAdmin: false, reason: 'not_admin', userId: user.id, email: user.email };
  }

  const [employeeResult, seatResult, activityResult] = await Promise.all([
    supabase.from('employees')
      .select('id, employee_code, full_name, email, department, designation, phone, joining_date, is_demo')
      .order('full_name', { ascending: true }),
    supabase.from('seat_overview')
      .select('id, seat_number, floor, section, status, employee_code, employee_id, is_demo')
      .order('seat_number', { ascending: true }),
    supabase.from('activity_logs')
      .select('id, action, details, performed_by_name, source, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  for (const result of [employeeResult, seatResult, activityResult]) {
    if (result.error) throw result.error;
  }

  const seats = (seatResult.data || []).map((seat) => ({
    id: seat.id,
    seatNumber: seat.seat_number,
    floor: seat.floor,
    section: seat.section,
    status: seat.status,
    employeeId: seat.employee_code || null,
    employeeDbId: seat.employee_id || null,
    isDemo: seat.is_demo,
  }));

  const seatByEmployeeCode = new Map(
    seats.filter((seat) => seat.employeeId).map((seat) => [seat.employeeId, seat.seatNumber])
  );

  const employees = (employeeResult.data || []).map((employee) => ({
    id: employee.employee_code,
    dbId: employee.id,
    name: employee.full_name,
    email: employee.email,
    department: employee.department,
    designation: employee.designation,
    phone: employee.phone || '',
    joiningDate: employee.joining_date || '',
    seatNumber: seatByEmployeeCode.get(employee.employee_code) || null,
    isDemo: employee.is_demo,
  }));

  const activities = (activityResult.data || []).map((item) => {
    const details = item.details || {};
    return {
      id: item.id,
      action: ACTION_LABELS[item.action] || item.action,
      detail: details.message || `${details.employeeName || 'Workspace'} updated`,
      by: item.performed_by_name || (item.source === 'seed' ? 'Database seed' : 'Administrator'),
      time: formatActivityTime(item.created_at),
      type: ACTION_TYPES[item.action] || 'employee',
    };
  });

  return {
    isAdmin: true,
    user,
    profile,
    employees,
    seats,
    activities,
  };
}

function seatErrorMessage(error) {
  const code = error?.code;
  const message = String(error?.message || 'The seat assignment could not be completed.');
  const lower = message.toLowerCase();
  if (code === '23505' || lower.includes('already assigned')) {
    return message.includes('already assigned') ? message : 'This seat is already assigned. Refresh the seating plan and choose another seat.';
  }
  if (code === '23514' || lower.includes('unavailable')) {
    return 'This seat is unavailable and cannot be assigned.';
  }
  if (code === '42501' || lower.includes('administrator access')) {
    return 'Permission denied. Sign in with an administrator account to manage seating.';
  }
  if (code === 'P0002') {
    return 'The employee or seat could not be found. Refresh the seating plan and try again.';
  }
  if (code === '23503') {
    return 'The selected employee or seat no longer exists. Refresh the page and try again.';
  }
  return message;
}

async function executeSeatRpc(name, args) {
  requireClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    const wrapped = new Error(seatErrorMessage(error));
    wrapped.cause = error;
    throw wrapped;
  }
  return data;
}

export async function assignEmployeeSeat(employeeDbId, seatDbId) {
  if (!employeeDbId || !seatDbId) throw new Error('An employee and a seat must be selected.');
  return executeSeatRpc('assign_seat', {
    p_employee_id: employeeDbId,
    p_seat_id: seatDbId,
  });
}

export async function releaseEmployeeSeat(employeeDbId) {
  if (!employeeDbId) throw new Error('The employee database ID is missing. Refresh the seating plan and try again.');
  return executeSeatRpc('release_employee_seat', {
    p_employee_id: employeeDbId,
  });
}
