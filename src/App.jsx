import { useEffect, useMemo, useState } from 'react';
import './App.css';
import {
  Activity, ArrowDownRight, ArrowLeftRight, ArrowRight, ArrowUpRight, Armchair,
  BadgeCheck, Bell, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft,
  ChevronRight, CircleHelp, Clock3, Download, Ellipsis, Filter, Mail, MapPin,
  MoreHorizontal, Pencil, Plus, Search, Send, ShieldCheck, Sparkles, Trash2,
  UserRound, UserRoundPlus, Users, X, Building2, FileSpreadsheet, Bot,
  LayoutGrid, SlidersHorizontal, LockKeyhole, ExternalLink, MessageSquareText,
  CircleAlert, Settings2, CircleCheck, CircleX, Eye,
} from 'lucide-react';
import Sidebar from './components/layout/Sidebar.jsx';
import Topbar from './components/layout/Topbar.jsx';
import Modal from './components/ui/Modal.jsx';
import { departments, initialActivities, initialEmployees, initialSeats } from './data/demoData.js';
import { isSupabaseConfigured, supabase } from './lib/supabase/client.js';
import {
  assignEmployeeSeat, createEmployeeRecord, deleteEmployeeRecord, employeeErrorMessage,
  loadAdminWorkspace, releaseEmployeeSeat, updateEmployeeRecord,
} from './services/workspaceService.js';

const pageMeta = {
  overview: ['Overview', 'Here’s what’s happening across your office today.'],
  seating: ['Seating plan', 'Explore floors, find open desks, and manage assignments.'],
  employees: ['Employees', 'Manage your people and their workspace assignments.'],
  assistant: ['AI assistant', 'Manage seat allocations with natural-language instructions.'],
  activity: ['Activity log', 'A complete history of changes across your workspace.'],
  analytics: ['Insights', 'Understand how your workspace is being used.'],
  settings: ['Settings', 'Manage your workspace preferences and configuration.'],
  help: ['Help center', 'Get familiar with your SeatSync workspace.'],
};

const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const avatarTone = (name = '') => `tone-${(name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % 6}`;
const prettyDate = (date) => date ? new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

function Avatar({ name, size = 'md' }) {
  return <span className={`avatar ${avatarTone(name)} avatar-${size}`}>{initials(name)}</span>;
}

function Toast({ toast, onClose }) {
  if (!toast) return null;
  return (
    <div className={`toast toast-${toast.type || 'success'}`} role="status">
      {toast.type === 'error' ? <CircleAlert size={18} /> : <CheckCircle2 size={18} />}
      <span>{toast.message}</span>
      <button onClick={onClose} aria-label="Dismiss notification"><X size={15} /></button>
    </div>
  );
}

function StatCard({ label, value, note, icon: Icon, iconTone, trend, subnote }) {
  return (
    <article className="stat-card">
      <div className="stat-card-top">
        <span>{label}</span>
        <span className={`stat-icon ${iconTone}`}><Icon size={18} strokeWidth={1.9} /></span>
      </div>
      <div className="stat-value-row"><strong>{value}</strong>{trend && <span className="stat-trend"><ArrowUpRight size={13} /> {trend}</span>}</div>
      <div className="stat-foot"><span>{note}</span>{subnote && <span className="stat-subnote">{subnote}</span>}</div>
    </article>
  );
}

function SectionHeading({ eyebrow, title, action }) {
  return <div className="section-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2>{title}</h2></div>{action}</div>;
}

function StatusPill({ status }) {
  const config = {
    occupied: ['Occupied', 'status-occupied'],
    available: ['Available', 'status-available'],
    unavailable: ['Unavailable', 'status-unavailable'],
  };
  const [label, cls] = config[status] || config.available;
  return <span className={`status-pill ${cls}`}><i />{label}</span>;
}

function MiniSeatPreview({ seats, employees, floor, onOpenAll }) {
  return (
    <div className="mini-map-wrap">
      <div className="mini-map-topline"><div className="map-floor-label"><span className="floor-dot" /> Floor {floor}</div><button className="text-button" onClick={onOpenAll}>View full plan <ArrowRight size={14} /></button></div>
      <div className="mini-seat-grid">
        {seats.filter((seat) => seat.floor === floor).map((seat) => {
          const person = employees.find((employee) => employee.id === seat.employeeId);
          return <div key={seat.id} className={`mini-seat mini-seat-${seat.status}`} title={`${seat.seatNumber}${person ? ` · ${person.name}` : ''}`}><span>{seat.seatNumber}</span></div>;
        })}
      </div>
      <div className="map-legend"><span><i className="legend-dot available-dot" />Available</span><span><i className="legend-dot occupied-dot" />Occupied</span><span><i className="legend-dot unavailable-dot" />Unavailable</span></div>
    </div>
  );
}

function ActivityList({ activities }) {
  const iconFor = (type) => type === 'assign' ? <Armchair size={15} /> : type === 'move' ? <ArrowLeftRight size={15} /> : type === 'release' ? <Check size={15} /> : <UserRound size={15} />;
  return (
    <div className="activity-list">
      {activities.slice(0, 5).map((item) => (
        <div className="activity-item" key={item.id}>
          <div className={`activity-icon activity-${item.type}`}>{iconFor(item.type)}</div>
          <div className="activity-copy"><strong>{item.action}</strong><p>{item.detail}</p><span>by {item.by}</span></div>
          <time>{item.time}</time>
        </div>
      ))}
      {!activities.length && <div className="empty-state compact-empty"><Activity size={23} /><strong>No activity yet</strong><span>Workspace updates will appear here.</span></div>}
    </div>
  );
}

function OverviewPage({ employees, seats, activities, onNavigate, isLive = false, adminName = 'there' }) {
  const [occupancyMetric, setOccupancyMetric] = useState('occupied');
  const occupied = seats.filter((seat) => seat.status === 'occupied').length;
  const available = seats.filter((seat) => seat.status === 'available').length;
  const unavailable = seats.filter((seat) => seat.status === 'unavailable').length;
  const occupancy = seats.length ? Math.round((occupied / seats.length) * 100) : 0;
  const metricConfig = {
    occupied: { label: 'Occupied', value: occupied, percent: occupancy, helper: 'of configured seats are occupied' },
    available: { label: 'Available', value: available, percent: seats.length ? Math.round((available / seats.length) * 100) : 0, helper: 'of configured seats are available' },
    unavailable: { label: 'Unavailable', value: unavailable, percent: seats.length ? Math.round((unavailable / seats.length) * 100) : 0, helper: 'of configured seats are unavailable' },
  };
  const selectedMetric = metricConfig[occupancyMetric];
  const departmentsCount = departments.map((department) => ({
    name: department,
    count: employees.filter((person) => person.department === department).length,
  })).filter((item) => item.count > 0).sort((a, b) => b.count - a.count);
  const maxDept = Math.max(...departmentsCount.map((item) => item.count), 1);
  return (
    <>
      <div className="welcome-strip"><div className="welcome-mark"><Sparkles size={16} /></div><div><strong>Welcome back, {adminName.split(/[\s@._-]+/)[0]} <span>✦</span></strong><p>Your workspace is looking good. Here’s the latest at a glance.</p></div><div className="welcome-date"><CalendarDays size={15} /> {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div></div>
      <div className="stats-grid">
        <StatCard label="Total employees" value={employees.length} note="Across all departments" icon={Users} iconTone="icon-lilac" trend={isLive ? undefined : '8.2%'} />
        <StatCard label="Total seats" value={seats.length} note="Across 2 office floors" icon={Armchair} iconTone="icon-blue" subnote="Configured" />
        <StatCard label="Occupied seats" value={occupied} note="Currently assigned" icon={UserRound} iconTone="icon-orange" trend={isLive ? undefined : '4.6%'} />
        <StatCard label="Available seats" value={available} note={`${unavailable} seats unavailable`} icon={CheckCircle2} iconTone="icon-green" subnote="Ready to assign" />
      </div>

      <div className="overview-grid">
        <section className="panel occupancy-panel">
          <SectionHeading
            eyebrow="WORKSPACE CAPACITY"
            title="Office occupancy"
            action={
              <label className="small-select" aria-label="Choose seat status metric">
                <select
                  value={occupancyMetric}
                  onChange={(event) => setOccupancyMetric(event.target.value)}
                  aria-label="Show occupancy metric"
                >
                  <option value="occupied">Occupied</option>
                  <option value="available">Available</option>
                  <option value="unavailable">Unavailable</option>
                </select>
                <ChevronDown size={14} />
              </label>
            }
          />
          <div className="occupancy-content">
            <div className="occupancy-ring" style={{ '--occupancy': `${selectedMetric.percent}%` }}>
              <div><strong>{selectedMetric.percent}%</strong><span>{selectedMetric.label.toLowerCase()}</span></div>
            </div>
            <div className="occupancy-breakdown">
              <div className="breakdown-line"><span><i className="legend-dot occupied-dot" />Occupied</span><strong>{occupied}<small> / {seats.length}</small></strong></div>
              <div className="breakdown-line"><span><i className="legend-dot available-dot" />Available</span><strong>{available}</strong></div>
              <div className="breakdown-line"><span><i className="legend-dot unavailable-dot" />Unavailable</span><strong>{unavailable}</strong></div>
              <div className="occupancy-progress"><span style={{ width: `${selectedMetric.percent}%` }} /></div>
              <p>{selectedMetric.value} {selectedMetric.label.toLowerCase()} seats · {selectedMetric.percent}% {selectedMetric.helper}</p>
            </div>
          </div>
        </section>
        <section className="panel department-panel">
          <SectionHeading eyebrow="PEOPLE OVERVIEW" title="By department" action={<button className="icon-button muted-icon" onClick={() => onNavigate('analytics')} aria-label="View department insights"><ArrowUpRight size={17} /></button>} />
          <div className="department-list">
            {departmentsCount.slice(0, 5).map((item, index) => <div className="department-row" key={item.name}><div className="department-label"><span className={`dept-marker dept-marker-${index}`} />{item.name}<strong>{item.count}</strong></div><div className="dept-track"><span style={{ width: `${(item.count / maxDept) * 100}%` }} /></div></div>)}
          </div>
          <button className="panel-link" onClick={() => onNavigate('analytics')}>View all departments <ArrowRight size={14} /></button>
        </section>
      </div>

      <div className="overview-grid lower-grid">
        <section className="panel seating-preview-panel">
          <SectionHeading eyebrow="LIVE SEATING PLAN" title="Your office at a glance" action={<button className="panel-link inline-link" onClick={() => onNavigate('seating')}>Open seating plan <ArrowRight size={14} /></button>} />
          <div className="floor-preview-grid"><MiniSeatPreview seats={seats} employees={employees} floor={1} onOpenAll={() => onNavigate('seating')} /><MiniSeatPreview seats={seats} employees={employees} floor={2} onOpenAll={() => onNavigate('seating')} /></div>
        </section>
        <section className="panel recent-panel">
          <SectionHeading eyebrow="WHAT'S HAPPENING" title="Recent activity" action={<button className="icon-button muted-icon" onClick={() => onNavigate('activity')} aria-label="View activity"><ArrowUpRight size={17} /></button>} />
          <ActivityList activities={activities} />
          <button className="panel-link" onClick={() => onNavigate('activity')}>View activity history <ArrowRight size={14} /></button>
        </section>
      </div>
    </>
  );
}

function SeatTile({ seat, employee, onClick }) {
  return (
    <button className={`seat-tile tile-${seat.status}`} onClick={() => onClick(seat)} aria-label={`${seat.seatNumber}, ${seat.status}${employee ? `, ${employee.name}` : ''}`}>
      <span className="seat-number">{seat.seatNumber}</span>
      {employee ? <><Avatar name={employee.name} size="xs" /><span className="seat-person-name">{employee.name.split(' ')[0]}</span></> : <span className="seat-symbol">{seat.status === 'unavailable' ? <LockKeyhole size={14} /> : <Plus size={15} />}</span>}
    </button>
  );
}

function SeatingPage({ employees, seats, onSeatClick, isLive = false }) {
  const [floor, setFloor] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const floorSeats = seats.filter((seat) => seat.floor === floor);
  const filtered = floorSeats.filter((seat) => {
    if (statusFilter !== 'all' && seat.status !== statusFilter) return false;
    if (sectionFilter !== 'all' && seat.section !== sectionFilter) return false;
    if (departmentFilter !== 'all' && seat.employeeId && employees.find((person) => person.id === seat.employeeId)?.department !== departmentFilter) return false;
    if (departmentFilter !== 'all' && !seat.employeeId) return false;
    return true;
  });
  const summary = ['occupied', 'available', 'unavailable'].map((status) => ({ status, count: floorSeats.filter((seat) => seat.status === status).length }));
  const rows = Array.from({ length: 4 }, (_, index) => String.fromCharCode(65 + ((floor - 1) * 4) + index));
  return (
    <>
      <div className="seat-summary-row">{summary.map((item) => <div className="seat-summary-card" key={item.status}><span className={`legend-dot ${item.status}-dot`} /><span>{item.status[0].toUpperCase() + item.status.slice(1)}</span><strong>{item.count}</strong></div>)}</div>
      <section className="panel seating-panel">
        <div className="seating-toolbar"><div className="floor-tabs"><button className={floor === 1 ? 'floor-tab active-floor' : 'floor-tab'} onClick={() => setFloor(1)}>Floor 1 <span>{seats.filter((seat) => seat.floor === 1).length}</span></button><button className={floor === 2 ? 'floor-tab active-floor' : 'floor-tab'} onClick={() => setFloor(2)}>Floor 2 <span>{seats.filter((seat) => seat.floor === 2).length}</span></button></div><div className="seat-filters"><label className="filter-select"><Filter size={14} /><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="available">Available</option><option value="occupied">Occupied</option><option value="unavailable">Unavailable</option></select></label><label className="filter-select"><select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}><option value="all">All sections</option><option value="North Wing">North Wing</option><option value="South Wing">South Wing</option></select></label><label className="filter-select"><select value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)}><option value="all">All departments</option>{departments.map((dept) => <option key={dept}>{dept}</option>)}</select></label></div></div>
        <div className="map-description"><div><strong>Floor {floor} · Gurugram office</strong><p>{floor === 1 ? 'Main workspace · North and South wings' : 'Upper workspace · North and South wings'}</p></div><div className="map-legend"><span><i className="legend-dot available-dot" />Available</span><span><i className="legend-dot occupied-dot" />Occupied</span><span><i className="legend-dot unavailable-dot" />Unavailable</span></div></div>
        <div className="office-map">
          <div className="map-wing-labels"><span>NORTH WING</span><span>SOUTH WING</span></div>
          <div className="seat-map-grid">
            {rows.map((row, rowIndex) => {
              const rowSeats = filtered.filter((seat) => seat.seatNumber.startsWith(`${row}-`));
              return <div className="seat-map-row" key={row}><span className="row-label">{row}</span><div className="seat-row-items">{rowSeats.map((seat) => <SeatTile key={seat.id} seat={seat} employee={employees.find((person) => person.id === seat.employeeId)} onClick={onSeatClick} />)}{!rowSeats.length && <span className="filter-empty">No seats match the selected filters.</span>}</div></div>;
            })}
          </div>
          <div className="map-amenities"><span><CoffeeIcon /> PANTRY</span><span><Building2 size={13} /> MEETING ROOMS</span><span><DoorIcon /> EXIT</span></div>
        </div>
        <div className="seating-footer"><span>Showing {filtered.length} of {floorSeats.length} seats on Floor {floor}</span><span><span className="live-indicator" /> {isLive ? 'Live Supabase records · assignments save to PostgreSQL' : 'Demo workspace preview'}</span></div>
      </section>
    </>
  );
}

function CoffeeIcon() { return <span className="amenity-cup">⌑</span>; }
function DoorIcon() { return <span className="amenity-door">↗</span>; }

function EmployeePage({ employees, onAdd, onEdit, onDelete, onView, onExport, searchValue, setSearchValue }) {
  const [department, setDepartment] = useState('all');
  const [seatFilter, setSeatFilter] = useState('all');
  const departmentOptions = [...new Set(employees.map((person) => person.department).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const filtered = employees.filter((person) => {
    const query = searchValue.trim().toLowerCase();
    const matchesQuery = !query || [person.name, person.id, person.email, person.department, person.designation, person.phone]
      .some((field) => String(field || '').toLowerCase().includes(query));
    const matchesDepartment = department === 'all' || person.department === department;
    const matchesSeat = seatFilter === 'all'
      || (seatFilter === 'assigned' && Boolean(person.seatNumber))
      || (seatFilter === 'unassigned' && !person.seatNumber);
    return matchesQuery && matchesDepartment && matchesSeat;
  });

  const clearFilters = () => {
    setSearchValue('');
    setDepartment('all');
    setSeatFilter('all');
  };

  return (
    <section className="panel employee-panel">
      <div className="employee-toolbar">
        <div className="employee-count"><strong>{employees.length} employees</strong><span>Directory and seating assignments</span></div>
        <div className="employee-tools">
          <label className="table-search"><Search size={15} /><input aria-label="Search employees" placeholder="Search name, ID, email..." value={searchValue} onChange={(e) => setSearchValue(e.target.value)} /></label>
          <label className="filter-select"><SlidersHorizontal size={14} /><select aria-label="Filter by department" value={department} onChange={(e) => setDepartment(e.target.value)}><option value="all">All departments</option>{departmentOptions.map((dept) => <option key={dept} value={dept}>{dept}</option>)}</select></label>
          <label className="filter-select"><Users size={14} /><select aria-label="Filter by seat assignment" value={seatFilter} onChange={(e) => setSeatFilter(e.target.value)}><option value="all">All employees</option><option value="assigned">With a seat</option><option value="unassigned">Unassigned</option></select></label>
          <button className="button button-secondary" onClick={onExport}><Download size={15} /> Export CSV</button>
          <button className="button button-primary" onClick={onAdd}><Plus size={16} /> Add employee</button>
        </div>
      </div>
      <div className="employee-list-summary">
        <span><strong>{employees.filter((person) => person.seatNumber).length}</strong> seated</span>
        <span><strong>{employees.filter((person) => !person.seatNumber).length}</strong> unassigned</span>
        <span><strong>{employees.filter((person) => person.isDemo).length}</strong> demo records</span>
      </div>
      <div className="table-wrap"><table className="data-table"><thead><tr><th>EMPLOYEE</th><th>DEPARTMENT</th><th>DESIGNATION</th><th>SEAT</th><th>JOINING DATE</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
        {filtered.map((person) => (
          <tr key={person.id}>
            <td><button className="employee-person-button" onClick={() => onView(person)}><div className="employee-cell"><Avatar name={person.name} /><div><strong>{person.name}</strong><span>{person.id}{person.isDemo && <em className="demo-record-tag">DEMO</em>}</span></div></div></button></td>
            <td><span className="dept-chip">{person.department}</span></td>
            <td className="muted-cell">{person.designation}</td>
            <td>{person.seatNumber ? <span className="seat-chip"><Armchair size={13} />{person.seatNumber}</span> : <span className="unassigned-chip">Unassigned</span>}</td>
            <td className="muted-cell">{prettyDate(person.joiningDate)}</td>
            <td><div className="row-actions"><button className="icon-button small-action" aria-label={`View ${person.name}`} onClick={() => onView(person)}><Eye size={15} /></button><button className="icon-button small-action" aria-label={`Edit ${person.name}`} onClick={() => onEdit(person)}><Pencil size={15} /></button><button className="icon-button small-action danger-hover" aria-label={`Delete ${person.name}`} onClick={() => onDelete(person)}><Trash2 size={15} /></button></div></td>
          </tr>
        ))}
        {!filtered.length && <tr><td colSpan="6"><div className="empty-state table-empty"><Search size={24} /><strong>No employees found</strong><span>Try changing your search or filters.</span><button className="text-button" onClick={clearFilters}>Clear filters</button></div></td></tr>}
      </tbody></table></div>
      <div className="table-footer"><span>Showing <strong>{filtered.length}</strong> of <strong>{employees.length}</strong> employees</span><span className="pagination-text">All records <Users size={14} /></span></div>
    </section>
  );
}


function AssistantPage({
  input,
  setInput,
  onSuggestion,
  messages,
  onSend,
  loading,
  onConfirmAction,
  onCancelAction,
  actionBusy,
}) {
  const suggestions = [
    'Find an available seat for Priya',
    'Assign Priya to A-1',
    'Move Priya to B-2',
    'Release Priya seat assignment',
    'Show all available seats on Floor 2',
  ];

  return (
    <div className="assistant-layout">
      <section className="assistant-main panel">
        <div className="assistant-heading">
          <div className="assistant-orb">
            <Sparkles size={21} />
          </div>
          <div>
            <span className="eyebrow">SEATSYNC INTELLIGENCE</span>
            <h2>Meet your workspace assistant</h2>
            <p>Ask questions or request a seating action.</p>
          </div>
        </div>

        <div className="assistant-chat-placeholder">
          {messages.length === 0 ? (
            <>
              <div className="assistant-welcome-icon">
                <Bot size={25} />
              </div>
              <h3>Your office, a little easier.</h3>
              <p>
                Ask about employees, departments, seating and workspace
                availability. You can also request seat changes.
              </p>
              <div className="ai-availability">
                <span className="status-dot-pending" />
                Gemini assistant · Ready to test
              </div>
            </>
          ) : (
            <div
              style={{
                width: '100%',
                maxHeight: '480px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                padding: '12px',
              }}
            >
              {messages.map((item, index) => (
                <div
                  key={index}
                  style={{
                    alignSelf:
                      item.role === 'user' ? 'flex-end' : 'flex-start',
                    width: 'min(90%, 620px)',
                    padding: '12px 16px',
                    borderRadius: '12px',
                    background:
                      item.role === 'user' ? '#eeeaff' : '#f5f7fa',
                    color: '#25243a',
                    lineHeight: 1.6,
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                  }}
                >
                  <strong style={{ display: 'block', marginBottom: '5px' }}>
                    {item.role === 'user' ? 'You' : 'SeatSync AI'}
                  </strong>

                  {item.content}

                  {item.actionProposal && (
                    <div
                      style={{
                        marginTop: '14px',
                        padding: '14px',
                        border: '1px solid #ddd7fa',
                        borderRadius: '10px',
                        background: '#fff',
                      }}
                    >
                      <strong style={{ color: '#5541a8' }}>
                        <ShieldCheck
                          size={15}
                          style={{
                            display: 'inline',
                            verticalAlign: 'middle',
                            marginRight: '6px',
                          }}
                        />
                        Action requires your confirmation
                      </strong>

                      <div style={{ marginTop: '10px' }}>
                        <div>
                          <b>Action:</b>{' '}
                          {item.actionProposal.action.toUpperCase()}
                        </div>
                        <div>
                          <b>Employee:</b>{' '}
                          {item.actionProposal.employeeName}
                        </div>

                        {item.actionProposal.action === 'release' ? (
                          <div>
                            <b>Current seat:</b>{' '}
                            {item.actionProposal.currentSeatNumber}
                          </div>
                        ) : (
                          <>
                            <div>
                              <b>From:</b>{' '}
                              {item.actionProposal.currentSeatNumber || 'Unassigned'}
                            </div>
                            <div>
                              <b>To:</b>{' '}
                              {item.actionProposal.targetSeatNumber}
                            </div>
                          </>
                        )}

                        {item.actionProposal.isDemo && (
                          <p style={{ color: '#a15c00', marginTop: '8px' }}>
                            This is a demo employee record.
                          </p>
                        )}
                      </div>

                      {item.actionStatus === 'pending' && (
                        <div
                          style={{
                            display: 'flex',
                            gap: '8px',
                            flexWrap: 'wrap',
                            marginTop: '14px',
                          }}
                        >
                          <button
                            className="button button-primary"
                            onClick={() => onConfirmAction(item.actionProposal, index)}
                            disabled={actionBusy}
                          >
                            {actionBusy ? 'Processing...' : 'Confirm action'}
                          </button>

                          <button
                            className="button button-secondary"
                            onClick={() => onCancelAction(index)}
                            disabled={actionBusy}
                          >
                            Cancel
                          </button>
                        </div>
                      )}

                      {item.actionStatus === 'processing' && (
                        <p style={{ marginTop: '12px' }}>
                          Processing your confirmed action...
                        </p>
                      )}

                      {item.actionStatus === 'completed' && (
                        <p style={{ color: '#16834a', marginTop: '12px' }}>
                          <CheckCircle2
                            size={15}
                            style={{ display: 'inline', verticalAlign: 'middle' }}
                          />{' '}
                          Action completed successfully.
                        </p>
                      )}

                      {item.actionStatus === 'cancelled' && (
                        <p style={{ color: '#777', marginTop: '12px' }}>
                          Action cancelled. No changes were made.
                        </p>
                      )}

                      {item.actionStatus === 'failed' && (
                        <p style={{ color: '#c0392b', marginTop: '12px' }}>
                          Action failed. Please refresh the workspace and try again.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div style={{ color: '#777', padding: '10px' }}>
                  SeatSync is thinking...
                </div>
              )}
            </div>
          )}
        </div>

        <div className="suggestion-area">
          <span className="suggestion-label">TRY ASKING</span>
          <div className="suggestion-grid">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                className="suggestion-chip"
                onClick={() => onSuggestion(suggestion)}
                disabled={loading || actionBusy}
              >
                {suggestion}
                <ArrowUpRight size={13} />
              </button>
            ))}
          </div>
        </div>

        <div className="assistant-composer">
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                onSend();
              }
            }}
            placeholder="Ask SeatSync anything about your workspace..."
            rows="2"
            disabled={loading || actionBusy}
          />

          <div className="composer-bottom">
            <span>
              <ShieldCheck size={14} />
              Admin confirmation required for every seat change
            </span>

            <button
              className="button button-primary"
              onClick={onSend}
              disabled={loading || actionBusy || !input.trim()}
            >
              {loading ? 'Thinking...' : 'Send'}
              <Send size={15} />
            </button>
          </div>
        </div>

        <div className="assistant-phase-note">
          <LockKeyhole size={15} />
          SeatSync AI uses your authenticated workspace session.
        </div>
      </section>

      <aside className="assistant-side">
        <section className="panel capability-panel">
          <span className="eyebrow">WHAT IT CAN DO</span>
          <h3>Less admin. More flow.</h3>

          <div className="capability-list">
            <div>
              <span className="capability-icon cap-purple">
                <Armchair size={16} />
              </span>
              <div>
                <strong>Smart seat allocation</strong>
                <p>Find and assign available desks.</p>
              </div>
            </div>

            <div>
              <span className="capability-icon cap-blue">
                <ArrowLeftRight size={16} />
              </span>
              <div>
                <strong>Team moves</strong>
                <p>Move employees between available seats.</p>
              </div>
            </div>

            <div>
              <span className="capability-icon cap-green">
                <Activity size={16} />
              </span>
              <div>
                <strong>Instant insights</strong>
                <p>Get occupancy answers.</p>
              </div>
            </div>

            <div>
              <span className="capability-icon cap-orange">
                <Users size={16} />
              </span>
              <div>
                <strong>People lookup</strong>
                <p>Find employees and unassigned seats.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="security-card">
          <div className="security-mark">
            <ShieldCheck size={17} />
          </div>
          <strong>Built for admin control</strong>
          <p>
            AI prepares the action. Supabase changes the seat only after
            administrator confirmation.
          </p>
        </section>
      </aside>
    </div>
  );
}


function ActivityPage({ activities }) {
  return <section className="panel activity-page-panel"><SectionHeading eyebrow="WORKSPACE HISTORY" title="All activity" action={<span className="history-range"><Clock3 size={14} /> Latest first</span>} /><div className="activity-page-list">{activities.map((item) => <div className="activity-page-row" key={item.id}><div className={`activity-icon activity-${item.type}`}>{item.type === 'assign' ? <Armchair size={16} /> : item.type === 'move' ? <ArrowLeftRight size={16} /> : item.type === 'release' ? <Check size={16} /> : <UserRound size={16} />}</div><div className="activity-copy"><strong>{item.action}</strong><p>{item.detail}</p><span>Performed by {item.by}</span></div><time>{item.time}</time></div>)}</div></section>;
}

function AnalyticsPage({ employees, seats, isLive = false }) {
  const occupied = seats.filter((seat) => seat.status === 'occupied').length;
  const allDepartments = [...new Set([
    ...departments,
    ...employees.map((person) => person.department).filter(Boolean),
  ])].sort((a, b) => a.localeCompare(b));
  const deptData = allDepartments
    .map((department) => ({
      department,
      people: employees.filter((person) => person.department === department).length,
      assigned: employees.filter((person) => person.department === department && person.seatNumber).length,
    }))
    .filter((item) => item.people)
    .sort((a, b) => b.people - a.people || a.department.localeCompare(b.department));
  return <><div className="stats-grid analytics-stats"><StatCard label="Overall utilization" value={`${seats.length ? Math.round((occupied / seats.length) * 100) : 0}%`} note="Across configured seats" icon={ChartIcon} iconTone="icon-lilac" /><StatCard label="Employees seated" value={employees.filter((person) => person.seatNumber).length} note="With an active seat" icon={UserRound} iconTone="icon-blue" /><StatCard label="Unassigned employees" value={employees.filter((person) => !person.seatNumber).length} note="Need a workspace" icon={CircleAlert} iconTone="icon-orange" /><StatCard label="Open desks" value={seats.filter((seat) => seat.status === 'available').length} note="Ready for allocation" icon={Armchair} iconTone="icon-green" /></div><section className="panel insights-panel"><SectionHeading eyebrow="DEPARTMENT BREAKDOWN" title="People and seat assignments" /><div className="insight-table">{deptData.map((item) => <div className="insight-row" key={item.department}><strong>{item.department}</strong><span>{item.people} people</span><div className="insight-track"><i style={{ width: `${item.people / Math.max(...deptData.map((row) => row.people)) * 100}%` }} /></div><span className="insight-assigned">{item.assigned} seated</span></div>)}</div><p className="insight-disclaimer">{isLive ? 'These insights are calculated from your connected Supabase records.' : 'These insights use the sample workspace data shown in this Phase 2 preview.'}</p></section></>;
}

function SettingsPage({ connectionMode }) {
  const connected = connectionMode === 'database';

  return (
    <div className="settings-grid">
      <section className="panel settings-panel">
        <SectionHeading eyebrow="GENERAL" title="Workspace details" />

        <div className="setting-row">
          <div>
            <strong>Workspace name</strong>
            <p>The name shown to your administrators.</p>
          </div>
          <span className="setting-value">Acme Corporation</span>
        </div>

        <div className="setting-row">
          <div>
            <strong>Office location</strong>
            <p>Primary office location.</p>
          </div>
          <span className="setting-value">Gurugram, India</span>
        </div>

        <div className="setting-row">
          <div>
            <strong>Time zone</strong>
            <p>Used for dates and activity timestamps.</p>
          </div>
          <span className="setting-value">Asia/Kolkata (IST)</span>
        </div>

        <div className="setting-row">
          <div>
            <strong>Workspace mode</strong>
            <p>Current data environment.</p>
          </div>
          <span className={connected ? 'connection-live' : 'demo-tag'}>
            {connected
              ? 'Connected database · employee and seat management enabled'
              : 'Demo workspace'}
          </span>
        </div>
      </section>

      <section className="panel settings-panel">
        <SectionHeading eyebrow="CONNECTIONS" title="Integrations" />

        <div className="integration-row">
          <div className="integration-logo supabase-logo">S</div>
          <div>
            <strong>Supabase</strong>
            <p>PostgreSQL database and administrator sign-in</p>
          </div>
          <span className={connected ? 'connection-live' : 'connection-pending'}>
            {connected
              ? 'Connected'
              : isSupabaseConfigured
                ? 'Sign-in required'
                : 'Not configured'}
          </span>
        </div>

        <div className="integration-row">
          <div className="integration-logo gemini-logo">✦</div>
          <div>
            <strong>Google Gemini</strong>
            <p>Natural-language assistant · Gemini API</p>
          </div>
          <span className="connection-live">Integrated</span>
        </div>

        <div className="integration-row">
          <div className="integration-logo vercel-logo">▲</div>
          <div>
            <strong>Vercel</strong>
            <p>Production hosting and deployment</p>
          </div>
          <span className="connection-pending">Deployment pending</span>
        </div>
      </section>

      <div className="settings-note">
        <ShieldCheck size={17} />
        <span>
          <strong>{connected ? 'Protected by Supabase RLS.' : 'Security first.'}</strong>{' '}
          {connected
            ? 'Database access is restricted to administrator accounts. Employee and seating operations use administrator-only policies and transactional database functions.'
            : 'Configure the Supabase project URL and publishable key in .env.local. Server-only secrets are not used in the browser.'}
        </span>
      </div>
    </div>
  );
}

function ConnectionGate({ mode, error, session, onSignOut }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const userId = session?.user?.id || '';
  const bootstrapSql = userId
    ? `insert into public.admin_profiles (user_id, display_name, role)\nvalues ('${userId}', 'SeatSync Admin', 'admin')\non conflict (user_id) do update set role = 'admin';`
    : '';

  const signIn = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;
    } catch (signInError) {
      setFormError(signInError.message || 'Sign-in failed. Check your email and password.');
    } finally {
      setBusy(false);
    }
  };

  return <main className="connection-gate"><section className="connection-card"><div className="connection-brand"><span className="brand-mark"><Building2 size={20} /></span><span className="brand-name">seat<span>sync</span><small>WORKSPACE</small></span></div>
    {mode === 'loading' ? <><div className="connection-spinner" /><h1>Connecting to your workspace</h1><p>Checking your administrator access and loading database records.</p></> : null}
    {mode === 'signed-out' ? <><span className="eyebrow">ADMIN ACCESS</span><h1>Sign in to SeatSync</h1><p>Use the administrator account created in your Supabase project. Public sign-up is disabled.</p><form className="connection-form" onSubmit={signIn}><label>Email address<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@company.com" /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" /></label>{formError && <div className="connection-error">{formError}</div>}<button className="button button-primary connection-submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}</button></form></> : null}
    {mode === 'not-admin' ? <><span className="eyebrow">ONE-TIME ADMIN SETUP</span><h1>Account is not an administrator yet</h1><p>Your Supabase account is signed in, but it does not have an entry in <code>admin_profiles</code>. In the Supabase SQL Editor, run this one-time statement:</p><pre className="connection-sql">{bootstrapSql}</pre><button className="button button-secondary connection-submit" onClick={() => navigator.clipboard?.writeText(bootstrapSql)}>Copy SQL statement</button><p className="connection-footnote">Then refresh this page. Only promote accounts you control.</p><button className="connection-link" onClick={onSignOut}>Sign out</button></> : null}
    {mode === 'error' ? <><span className="eyebrow">DATABASE CONNECTION</span><h1>Could not load the workspace</h1><p>{error || 'The Supabase request failed.'}</p><p>Check that the Phase 3 migration and seed script have been run, and that this account is an administrator.</p><button className="button button-primary connection-submit" onClick={() => window.location.reload()}>Retry connection</button><button className="connection-link" onClick={onSignOut}>Sign out</button></> : null}
    <div className="connection-security"><ShieldCheck size={15} /><span>Protected database access · Supabase Row Level Security</span></div>
  </section></main>;
}

function ChartIcon(props) { return <Activity {...props} />; }

function EmployeeForm({ employee, employees, seats, onSave, onClose, isLive = false }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    name: employee?.name || '',
    email: employee?.email || '',
    department: employee?.department || 'Engineering',
    designation: employee?.designation || '',
    phone: employee?.phone || '',
    joiningDate: employee ? (employee.joiningDate || '') : today,
    seatNumber: employee?.seatNumber || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const occupiedByOther = seats.find((seat) => seat.seatNumber === form.seatNumber && seat.employeeId && seat.employeeId !== employee?.id);
  const availableOptions = seats.filter((seat) => seat.status === 'available' || seat.seatNumber === employee?.seatNumber);

  const submit = async (event) => {
    event.preventDefault();
    const clean = {
      ...form,
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      department: form.department.trim(),
      designation: form.designation.trim(),
      phone: form.phone.trim(),
    };
    if (clean.name.length < 2 || clean.name.length > 120) return setError('Full name must contain between 2 and 120 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email) || clean.email.length > 254) return setError('Enter a valid work email address.');
    if (clean.department.length < 2 || clean.department.length > 80) return setError('Department must contain between 2 and 80 characters.');
    if (clean.designation.length < 2 || clean.designation.length > 100) return setError('Designation must contain between 2 and 100 characters.');
    if (clean.phone && !/^[0-9+()\-\s.]{7,25}$/.test(clean.phone)) return setError('Enter a valid phone number (7–25 characters).');
    if (employees.some((person) => person.email.toLowerCase() === clean.email && person.id !== employee?.id)) return setError('An employee with this email already exists.');
    if (!isLive && occupiedByOther) return setError('This seat is already assigned to another employee.');

    setSaving(true);
    setError('');
    try {
      await onSave(clean);
    } catch (saveError) {
      setError(saveError.message || 'The employee could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return <form className="modal-form" onSubmit={submit}>
    <div className="form-grid">
      <label className="form-field form-span-2"><span>Full name <b>*</b></span><input value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. Alex Morgan" maxLength={120} autoFocus /></label>
      <label className="form-field"><span>Work email <b>*</b></span><input type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} placeholder="alex@company.com" maxLength={254} /></label>
      <label className="form-field"><span>Phone number</span><input value={form.phone} onChange={(e) => setField('phone', e.target.value)} placeholder="+91 98765 43210" maxLength={25} /></label>
      <label className="form-field"><span>Department <b>*</b></span><input list="seatsync-departments" value={form.department} onChange={(e) => setField('department', e.target.value)} placeholder="e.g. Engineering" maxLength={80} /><datalist id="seatsync-departments">{departments.map((dept) => <option key={dept} value={dept} />)}</datalist></label>
      <label className="form-field"><span>Designation <b>*</b></span><input value={form.designation} onChange={(e) => setField('designation', e.target.value)} placeholder="e.g. Product Designer" maxLength={100} /></label>
      <label className="form-field"><span>Joining date</span><input type="date" value={form.joiningDate} onChange={(e) => setField('joiningDate', e.target.value)} /></label>
      {isLive ? (
        <div className="employee-seat-note"><Armchair size={16} /><div><strong>{employee?.seatNumber ? `Current seat: ${employee.seatNumber}` : 'No seat assigned yet'}</strong><span>Seat assignment and changes are handled in the Seating Plan phase.</span></div></div>
      ) : (
        <label className="form-field"><span>Assign a seat</span><select value={form.seatNumber} onChange={(e) => setField('seatNumber', e.target.value)}><option value="">No seat assigned</option>{availableOptions.map((seat) => <option key={seat.id} value={seat.seatNumber}>{seat.seatNumber} · Floor {seat.floor}</option>)}</select></label>
      )}
    </div>
    {isLive && <p className="form-helper">Employee IDs are generated automatically by the database after the record is saved.</p>}
    {error && <div className="form-error"><CircleAlert size={15} />{error}</div>}
    <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? <><span className="button-spinner" /> Saving...</> : employee ? 'Save changes' : 'Add employee'}</button></div>
  </form>;
}

function EmployeeDetails({ employee, onEdit, onClose }) {
  return <div className="employee-details-content">
    <div className="employee-details-hero"><Avatar name={employee.name} size="lg" /><div><h3>{employee.name}</h3><p>{employee.id}{employee.isDemo && <em className="demo-record-tag">DEMO RECORD</em>}</p></div></div>
    <div className="employee-details-grid">
      <div><span>EMAIL</span><strong>{employee.email}</strong></div>
      <div><span>PHONE</span><strong>{employee.phone || 'Not provided'}</strong></div>
      <div><span>DEPARTMENT</span><strong>{employee.department}</strong></div>
      <div><span>DESIGNATION</span><strong>{employee.designation}</strong></div>
      <div><span>JOINING DATE</span><strong>{prettyDate(employee.joiningDate)}</strong></div>
      <div><span>ASSIGNED SEAT</span><strong>{employee.seatNumber || 'Unassigned'}</strong></div>
    </div>
    <div className="modal-actions"><button className="button button-secondary" onClick={onClose}>Close</button><button className="button button-primary" onClick={() => onEdit(employee)}><Pencil size={14} /> Edit employee</button></div>
  </div>;
}

function SeatDetail({ seat, employee, employees, onAssign, onRemove, busy = false }) {
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [error, setError] = useState('');
  const selectedPerson = employees.find((person) => person.id === selectedEmployee);
  const save = () => {
    if (!selectedEmployee) return setError('Choose an employee to assign this seat.');
    if (seat.status !== 'available') return setError('Choose an available seat before assigning an employee.');
    onAssign(seat, selectedEmployee);
  };
  return <div className="seat-detail-content">
    <div className="seat-detail-hero"><div className={`seat-detail-icon tile-${seat.status}`}><Armchair size={23} /></div><div><span className="eyebrow">SEAT DETAILS</span><h3>{seat.seatNumber}</h3><p>Floor {seat.floor} · {seat.section}</p></div><StatusPill status={seat.status} /></div>
    {employee ? <div className="seat-occupant-card"><div className="seat-occupant-head"><span>ASSIGNED EMPLOYEE</span></div><div className="employee-cell occupant-cell"><Avatar name={employee.name} size="lg" /><div><strong>{employee.name}</strong><span>{employee.id}</span></div></div><div className="occupant-meta"><span>{employee.department}</span><span>{employee.designation}</span></div><div className="occupant-email"><Mail size={14} />{employee.email}</div><div className="employee-seat-note"><Armchair size={16} /><div><strong>Need to move this employee?</strong><span>Select an available seat on the map and assign this employee there. Their previous seat will be released automatically.</span></div></div><div className="seat-detail-actions"><button className="button button-secondary" onClick={() => onRemove(seat)} disabled={busy}><X size={15} /> Release assignment</button></div></div>
      : seat.status === 'unavailable' ? <div className="unavailable-note"><LockKeyhole size={18} /><div><strong>This seat is unavailable</strong><p>It cannot be assigned until an administrator makes it available.</p></div></div>
      : seat.status === 'occupied' ? <div className="unavailable-note"><CircleAlert size={18} /><div><strong>Assignment details unavailable</strong><p>Refresh the workspace before making changes to this seat.</p></div></div>
      : <><div className="assign-prompt"><div className="assign-prompt-icon"><UserRoundPlus size={20} /></div><strong>This seat is ready for someone</strong><p>Select an employee below. Employees with an existing seat will be moved here automatically.</p></div><div className="seat-assign-form"><label className="form-field"><span>Select employee</span><select value={selectedEmployee} onChange={(e) => { setSelectedEmployee(e.target.value); setError(''); }}><option value="">Choose an employee</option>{employees.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.department}{person.seatNumber ? ` · currently ${person.seatNumber}` : ' · unassigned'}</option>)}</select></label>{selectedPerson?.seatNumber && <div className="employee-seat-note"><ArrowLeftRight size={16} /><div><strong>Employee will be moved</strong><span>{selectedPerson.name} will move from {selectedPerson.seatNumber} to {seat.seatNumber}. The old seat will become available.</span></div></div>}{error && <div className="form-error"><CircleAlert size={14} />{error}</div>}<button className="button button-primary full-button" onClick={save} disabled={!selectedEmployee || busy}>{busy ? <><span className="button-spinner" /> Saving...</> : selectedPerson?.seatNumber ? 'Move employee here' : 'Assign employee'} <ArrowRight size={15} /></button></div></>}
  </div>;
}

export default function App() {
  const [activePage, setActivePage] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [employees, setEmployees] = useState(initialEmployees);
  const [seats, setSeats] = useState(initialSeats);
  const [activities, setActivities] = useState(initialActivities);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [employeeModal, setEmployeeModal] = useState(null);
  const [employeeDetail, setEmployeeDetail] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [seatMutationBusy, setSeatMutationBusy] = useState(false);
  const [releaseTarget, setReleaseTarget] = useState(null);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantMessages, setAssistantMessages] = useState([]);
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantActionBusy, setAssistantActionBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [workspaceMode, setWorkspaceMode] = useState(isSupabaseConfigured ? 'loading' : 'demo');
  const [session, setSession] = useState(null);
  const [adminProfile, setAdminProfile] = useState(null);
  const [connectionError, setConnectionError] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setWorkspaceMode('demo');
      return undefined;
    }

    let mounted = true;
    const syncSession = async (nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (!nextSession) {
        setAdminProfile(null);
        setWorkspaceMode('signed-out');
        return;
      }
      setWorkspaceMode('loading');
      setConnectionError('');
      try {
        const result = await loadAdminWorkspace();
        if (!mounted) return;
        if (!result.isAdmin) {
          setWorkspaceMode('not-admin');
          return;
        }
        setEmployees(result.employees);
        setSeats(result.seats);
        setActivities(result.activities);
        setAdminProfile(result.profile);
        setWorkspaceMode('database');
      } catch (loadError) {
        if (!mounted) return;
        setConnectionError(loadError.message || 'Unknown Supabase error');
        setWorkspaceMode('error');
      }
    };

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;
      if (sessionError) {
        setConnectionError(sessionError.message);
        setWorkspaceMode('error');
      } else {
        void syncSession(data.session);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      // Defer database requests until the auth callback has completed.
      Promise.resolve().then(() => syncSession(nextSession));
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const meta = pageMeta[activePage] || pageMeta.overview;
  const databaseConnected = workspaceMode === 'database';
  const userLabel =
  adminProfile?.display_name ||
  session?.user?.user_metadata?.full_name ||
  session?.user?.user_metadata?.name ||
  session?.user?.email?.split('@')[0] ||
  'Admin';
  const hasSeedDemoRecords = employees.some((person) => person.isDemo);
  const occupiedCount = seats.filter((seat) => seat.status === 'occupied').length;
  const showToast = (message, type = 'success') => { setToast({ message, type }); window.setTimeout(() => setToast(null), 3500); };

  
  const handleAssistantSend = async () => {
    const message = assistantInput.trim();

    if (!message || assistantLoading) return;

    if (!session?.access_token) {
      showToast('Please sign in again to use the AI assistant.', 'error');
      return;
    }

    const userMessage = { role: 'user', content: message };

    setAssistantMessages((current) => [...current, userMessage]);
    setAssistantInput('');
    setAssistantLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          message,
          workspaceContext: {
            employees: employees.map((person) => ({
              name: person.name,
              department: person.department,
              designation: person.designation,
              seatNumber: person.seatNumber || null,
            })),
            seats: seats.map((seat) => ({
              seatNumber: seat.seatNumber,
              floor: seat.floor,
              section: seat.section,
              status: seat.status,
            })),
          },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'AI request failed.');
      }
      setAssistantMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: data.answer,
          actionProposal: data.actionProposal || null,
          actionStatus: data.actionProposal ? 'pending' : null,
        },
      ]);
    } catch (error) {
      setAssistantMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: `Sorry, I couldn't process that request: ${error.message}`,
        },
      ]);
    } finally {
      setAssistantLoading(false);
    }
  };


  const addActivity = (action, detail, type) => setActivities((current) => [{ id: Date.now(), action, detail, by: 'Sarah Wilson', time: 'Just now', type }, ...current]);
  const employeeForSeat = (seat) => employees.find((person) => person.id === seat.employeeId);

  const refreshDatabaseWorkspace = async () => {
    const result = await loadAdminWorkspace();
    if (!result.isAdmin) throw new Error('Your administrator session is no longer valid. Sign in again.');
    setEmployees(result.employees);
    setSeats(result.seats);
    setActivities(result.activities);
    setAdminProfile(result.profile);
    return result;
  };


  const updateAssistantActionStatus = (messageIndex, status) => {
    setAssistantMessages((current) =>
      current.map((item, index) =>
        index === messageIndex
          ? { ...item, actionStatus: status }
          : item
      )
    );
  };

  const cancelAssistantAction = (messageIndex) => {
    updateAssistantActionStatus(messageIndex, 'cancelled');
  };

  const confirmAssistantAction = async (proposal, messageIndex) => {
    if (assistantActionBusy) return;

    if (workspaceMode !== 'database') {
      showToast(
        'Connect and sign in to your live Supabase workspace before changing seats.',
        'error'
      );
      return;
    }

    if (!session?.access_token) {
      showToast('Please sign in again.', 'error');
      return;
    }

    const person = employees.find(
      (item) =>
        String(item.id).trim().toLowerCase() ===
          String(proposal.employeeCode).trim().toLowerCase()
    );

    if (!person || !person.dbId) {
      showToast(
        'Employee could not be matched with the current workspace. Refresh and try again.',
        'error'
      );
      updateAssistantActionStatus(messageIndex, 'failed');
      return;
    }

    setAssistantActionBusy(true);
    updateAssistantActionStatus(messageIndex, 'processing');

    try {
      if (proposal.action === 'release') {
        const currentSeat = seats.find(
          (seat) =>
            seat.seatNumber === proposal.currentSeatNumber &&
            seat.employeeId === person.id
        );

        if (!currentSeat) {
          throw new Error(
            'The employee seat assignment has changed. Refresh and ask AI again.'
          );
        }

        // The admin has explicitly confirmed this release.
        await releaseEmployeeSeat(person.dbId);
        await refreshDatabaseWorkspace();

        showToast(
          `${currentSeat.seatNumber} has been released from ${person.name}.`
        );
      } else if (
        proposal.action === 'assign' ||
        proposal.action === 'move'
      ) {
        const targetSeat = seats.find(
          (seat) => seat.seatNumber === proposal.targetSeatNumber
        );

        if (!targetSeat || targetSeat.status !== 'available') {
          throw new Error(
            'The requested seat is no longer available. Refresh and ask AI again.'
          );
        }

        // The admin has explicitly confirmed this assignment or move.
        const result = await assignEmployeeSeat(
          person.dbId,
          targetSeat.id
        );

        await refreshDatabaseWorkspace();

        if (result?.status === 'unchanged') {
          showToast(
            `${person.name} is already assigned to ${targetSeat.seatNumber}.`
          );
        } else if (result?.previous_seat_number) {
          showToast(
            `${person.name} moved from ${result.previous_seat_number} to ${targetSeat.seatNumber}.`
          );
        } else {
          showToast(
            `${person.name} assigned to ${targetSeat.seatNumber}.`
          );
        }
      } else {
        throw new Error('Unsupported seat action.');
      }

      updateAssistantActionStatus(messageIndex, 'completed');
    } catch (error) {
      console.error('SeatSync assistant action error:', error);

      updateAssistantActionStatus(messageIndex, 'failed');

      showToast(
        error.message || 'The confirmed seat action could not be completed.',
        'error'
      );
    } finally {
      setAssistantActionBusy(false);
    }
  };



  const assignSeat = async (seat, employeeId) => {
    const person = employees.find((item) => item.id === employeeId);
    if (!person) return showToast('Employee not found. Refresh the employee directory and try again.', 'error');
    const target = seats.find((item) => item.id === seat.id);
    if (!target || target.status !== 'available') return showToast('Choose a seat that is currently available.', 'error');

    if (workspaceMode === 'database') {
      setSeatMutationBusy(true);
      try {
        if (!person.dbId) throw new Error('The employee database ID is missing. Refresh the workspace and try again.');
        const result = await assignEmployeeSeat(person.dbId, target.id);
        await refreshDatabaseWorkspace();
        setSelectedSeat(null);
        if (result?.status === 'unchanged') {
          showToast(`${person.name} is already assigned to ${target.seatNumber}.`);
        } else if (result?.previous_seat_number) {
          showToast(`${person.name} moved from ${result.previous_seat_number} to ${target.seatNumber}.`);
        } else {
          showToast(`${person.name} assigned to ${target.seatNumber}.`);
        }
      } catch (error) {
        showToast(error.message || 'The seat could not be assigned.', 'error');
      } finally {
        setSeatMutationBusy(false);
      }
      return;
    }

    const previousSeat = seats.find((item) => item.employeeId === employeeId && item.id !== seat.id);
    setSeats((current) => current.map((item) => {
      if (previousSeat && item.id === previousSeat.id) return { ...item, status: 'available', employeeId: null };
      if (item.id === target.id) return { ...item, status: 'occupied', employeeId };
      return item;
    }));
    setEmployees((current) => current.map((item) => item.id === employeeId ? { ...item, seatNumber: target.seatNumber } : item));
    if (previousSeat) {
      addActivity('Seat reassigned', `${person.name} moved from ${previousSeat.seatNumber} to ${target.seatNumber}`, 'move');
      showToast(`${person.name} moved to ${target.seatNumber}.`);
    } else {
      addActivity('Seat assigned', `${person.name} was assigned to ${target.seatNumber}`, 'assign');
      showToast(`${person.name} assigned to ${target.seatNumber}.`);
    }
    setSelectedSeat(null);
  };

  const removeSeat = (seat) => {
    const person = employeeForSeat(seat);
    if (!person) return showToast('No employee is linked to this seat. Refresh the seating plan and try again.', 'error');
    setReleaseTarget({ seat, person });
  };

  const confirmReleaseSeat = async () => {
    if (!releaseTarget || seatMutationBusy) return;
    const { seat, person } = releaseTarget;
    setSeatMutationBusy(true);
    try {
      if (workspaceMode === 'database') {
        if (!person.dbId) throw new Error('The employee database ID is missing. Refresh the workspace and try again.');
        const result = await releaseEmployeeSeat(person.dbId);
        await refreshDatabaseWorkspace();
        if (result?.status === 'unchanged') {
          showToast(`${person.name} does not have an active seat assignment.`, 'error');
        } else {
          showToast(`${seat.seatNumber} has been released from ${person.name}.`);
        }
      } else {
        setSeats((current) => current.map((item) => item.id === seat.id ? { ...item, status: 'available', employeeId: null } : item));
        setEmployees((current) => current.map((item) => item.id === person.id ? { ...item, seatNumber: null } : item));
        addActivity('Seat released', `${seat.seatNumber} is now available · ${person.name}`, 'release');
        showToast(`${seat.seatNumber} is now available.`);
      }
      setSelectedSeat(null);
      setReleaseTarget(null);
    } catch (error) {
      showToast(error.message || 'The seat assignment could not be released.', 'error');
    } finally {
      setSeatMutationBusy(false);
    }
  };

  const saveEmployee = async (form) => {
    if (workspaceMode === 'database') {
      const existing = employeeModal?.employee;
      try {
        if (existing) {
          await updateEmployeeRecord(existing.dbId, form);
        } else {
          await createEmployeeRecord(form);
        }
        await refreshDatabaseWorkspace();
        setEmployeeModal(null);
        showToast(existing ? `${form.name}'s employee profile was updated.` : `${form.name} was added to the employee directory.`);
      } catch (error) {
        throw new Error(error.message || employeeErrorMessage(error));
      }
      return;
    }

    const existing = employeeModal?.employee;
    const nextEmployeeNumber = Math.max(1000, ...employees.map((person) => Number(person.id.replace('EMP-', '')) || 0)) + 1;
    const employeeId = existing?.id || `EMP-${nextEmployeeNumber}`;
    const nextEmployee = { ...form, id: employeeId };
    if (existing) {
      const oldSeat = seats.find((seat) => seat.employeeId === existing.id);
      const newSeat = seats.find((seat) => seat.seatNumber === form.seatNumber);
      setSeats((current) => current.map((seat) => {
        if (seat.employeeId === existing.id && seat.seatNumber !== form.seatNumber) return { ...seat, employeeId: null, status: 'available' };
        if (form.seatNumber && seat.seatNumber === form.seatNumber) return { ...seat, employeeId: existing.id, status: 'occupied' };
        return seat;
      }));
      setEmployees((current) => current.map((person) => person.id === existing.id ? nextEmployee : person));
      addActivity('Employee updated', `${form.name}'s profile was updated${oldSeat?.seatNumber !== newSeat?.seatNumber && form.seatNumber ? ` · seat ${form.seatNumber}` : ''}`, 'employee');
      showToast(`${form.name}'s details updated.`);
    } else {
      setEmployees((current) => [...current, nextEmployee]);
      if (form.seatNumber) setSeats((current) => current.map((seat) => seat.seatNumber === form.seatNumber ? { ...seat, employeeId, status: 'occupied' } : seat));
      addActivity('Employee added', `${form.name} was added to the directory`, 'employee');
      showToast(`${form.name} added to the directory.`);
    }
    setEmployeeModal(null);
  };

  const deleteEmployee = async () => {
    const person = deleteTarget;
    if (!person || deleteBusy) return;

    if (workspaceMode === 'database') {
      setDeleteBusy(true);
      try {
        await deleteEmployeeRecord(person.dbId);
        await refreshDatabaseWorkspace();
        setDeleteTarget(null);
        setEmployeeDetail(null);
        showToast(`${person.name} was removed. Their active seat, if any, has been released.`);
      } catch (error) {
        showToast(error.message || 'The employee could not be removed.', 'error');
      } finally {
        setDeleteBusy(false);
      }
      return;
    }

    setEmployees((current) => current.filter((employee) => employee.id !== person.id));
    setSeats((current) => current.map((seat) => seat.employeeId === person.id ? { ...seat, employeeId: null, status: 'available' } : seat));
    addActivity('Employee removed', `${person.name} was removed from the directory`, 'employee');
    setDeleteTarget(null);
    showToast(`${person.name} removed from the directory.`);
  };

  const exportEmployees = () => {
    const header = ['Employee ID', 'Full Name', 'Email', 'Department', 'Designation', 'Phone', 'Seat', 'Joining Date'];
    const rows = employees.map((person) => [person.id, person.name, person.email, person.department, person.designation, person.phone, person.seatNumber || '', person.joiningDate]);
    const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url; link.download = workspaceMode === 'database' ? 'seatsync-employees.csv' : 'seatsync-employees-demo.csv'; link.click(); URL.revokeObjectURL(url);
    showToast(workspaceMode === 'database' ? 'Employee records exported as CSV.' : 'Employee demo data exported as CSV.');
  };

  const openSeat = (seat) => setSelectedSeat(seat);
  const page = useMemo(() => {
    switch (activePage) {
      case 'seating': return <SeatingPage employees={employees} seats={seats} onSeatClick={openSeat} isLive={databaseConnected} />;
      case 'employees': return <EmployeePage employees={employees} onAdd={() => setEmployeeModal({ mode: 'add' })} onEdit={(employee) => { setEmployeeDetail(null); setEmployeeModal({ mode: 'edit', employee }); }} onView={setEmployeeDetail} onDelete={setDeleteTarget} onExport={exportEmployees} searchValue={employeeSearch} setSearchValue={setEmployeeSearch} />;
      case 'assistant': return <AssistantPage
        input={assistantInput}
        setInput={setAssistantInput}
        onSuggestion={setAssistantInput}
        messages={assistantMessages}
        onSend={handleAssistantSend}
        loading={assistantLoading}
        onConfirmAction={confirmAssistantAction}
        onCancelAction={cancelAssistantAction}
        actionBusy={assistantActionBusy}
      />;
      case 'activity': return <ActivityPage activities={activities} />;
      case 'analytics': return <AnalyticsPage employees={employees} seats={seats} isLive={databaseConnected} />;
      case 'settings': return <SettingsPage connectionMode={workspaceMode} />;
      case 'help': return <section className="panel help-page"><div className="help-page-icon"><CircleHelp size={27} /></div><h2>Welcome to SeatSync</h2><p>{databaseConnected ? 'Your workspace is connected to Supabase. Employee records and seat assignments are stored in PostgreSQL, with every allocation change recorded in the activity log.' : 'This is the local demo preview. Connect Supabase to load protected PostgreSQL records; employee and seating changes are temporary in demo mode.'}</p><div className="help-steps"><div><strong>01 · Project setup and interface</strong><span>Completed — responsive navigation, dashboard, employee directory and seating screens.</span></div><div><strong>02 · Supabase database connection</strong><span>Completed — PostgreSQL schema, RLS, demo seed and secure database connection.</span></div><div><strong>04 · Employee management</strong><span>Implemented — persistent employee create, edit, delete, details, search, filters and CSV export.</span></div><div><strong>05 · Seating management</strong><span>Implemented — persistent seat assignment, employee moves and release workflows through transactional Supabase functions.</span></div></div></section>;
      default: return <OverviewPage employees={employees} seats={seats} activities={activities} onNavigate={setActivePage} isLive={databaseConnected} adminName={userLabel} />;
    }
  }, [activePage, employees, seats, activities, employeeSearch, assistantInput, assistantMessages,
assistantLoading, assistantActionBusy, workspaceMode, userLabel]);

  if (['loading', 'signed-out', 'not-admin', 'error'].includes(workspaceMode)) {
    return <ConnectionGate mode={workspaceMode} error={connectionError} session={session} onSignOut={() => supabase.auth.signOut()} />;
  }

  return (
    <div className="app-shell">
      <Sidebar activePage={activePage} onNavigate={setActivePage} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} userLabel={userLabel} />
      <div className="main-shell">
        <Topbar onMenuClick={() => setMobileOpen(true)} onSearch={(value) => { setEmployeeSearch(value); if (value.trim()) setActivePage("employees"); }} onNotify={() => showToast("You are all caught up — no new notifications.")} pageTitle={meta[0]} userLabel={userLabel} onSignOut={databaseConnected ? () => supabase.auth.signOut() : undefined} />
        <main className="main-content">
          <div className="page-heading"><div><div className="page-overline">ACME CORPORATION <span>/</span> WORKSPACE</div><h1>{meta[0]}</h1><p>{meta[1]}</p></div><div className="page-heading-actions">{activePage === 'overview' && <button className="button button-primary" onClick={() => setEmployeeModal({ mode: 'add' })}><Plus size={16} /> Add employee</button>}{activePage === 'seating' && <button className="button button-secondary" onClick={() => setActivePage('employees')}><Users size={15} /> View employees</button>}</div></div>
          <div className={`demo-banner ${databaseConnected ? 'database-banner' : ''}`}><span className="demo-banner-dot" /><span>{databaseConnected ? <><strong>Supabase connected</strong> — displaying PostgreSQL records. {hasSeedDemoRecords ? 'Fictional starter employees are marked as demo records. ' : ''}Employee records and seat allocations are managed through protected PostgreSQL operations.</> : <><strong>Demo workspace</strong> — sample records for preview only. Changes are temporary and reset when the page is refreshed.</>}</span>{!databaseConnected && <button onClick={() => setActivePage('help')}>Learn more <ArrowRight size={13} /></button>}</div>
          {page}
          <footer className="app-footer"><span>© 2026 SeatSync</span><span>Workspace management, made simpler.</span><span className="footer-version">{databaseConnected ? 'SUPABASE · PHASE 5' : 'PREVIEW · PHASE 2'}</span></footer>
        </main>
      </div>
      <Toast toast={toast} onClose={() => setToast(null)} />

      {employeeDetail && <Modal title="Employee details" description="Employee profile and workspace information." onClose={() => setEmployeeDetail(null)}><EmployeeDetails employee={employeeDetail} onClose={() => setEmployeeDetail(null)} onEdit={(person) => { setEmployeeDetail(null); setEmployeeModal({ mode: 'edit', employee: person }); }} /></Modal>}
      {employeeModal && <Modal title={employeeModal.mode === 'edit' ? 'Edit employee' : 'Add a new employee'} description={employeeModal.mode === 'edit' ? 'Update employee information.' : 'Add someone to your workspace directory.'} onClose={() => setEmployeeModal(null)} size="lg"><EmployeeForm employee={employeeModal.employee} employees={employees} seats={seats} isLive={databaseConnected} onSave={saveEmployee} onClose={() => setEmployeeModal(null)} /></Modal>}
      {selectedSeat && <Modal title="Seat information" description="Review and manage this desk assignment." onClose={() => setSelectedSeat(null)}><SeatDetail seat={seats.find((seat) => seat.id === selectedSeat.id) || selectedSeat} employee={employeeForSeat(seats.find((seat) => seat.id === selectedSeat.id) || selectedSeat)} employees={employees} onAssign={assignSeat} onRemove={removeSeat} busy={seatMutationBusy} /></Modal>}
      {releaseTarget && <Modal title="Release seat assignment?" description="This removes the employee's active seat allocation but keeps their employee profile." onClose={() => !seatMutationBusy && setReleaseTarget(null)}><div className="confirm-content"><div className="confirm-warning"><Armchair size={20} /></div><p><strong>{releaseTarget.person.name}</strong> will be unassigned from <strong>{releaseTarget.seat.seatNumber}</strong>. The seat will become available and the action will be recorded in the activity log.</p><div className="modal-actions"><button className="button button-secondary" onClick={() => setReleaseTarget(null)} disabled={seatMutationBusy}>Cancel</button><button className="button button-danger" onClick={confirmReleaseSeat} disabled={seatMutationBusy}>{seatMutationBusy ? <><span className="button-spinner" /> Releasing...</> : 'Release assignment'}</button></div></div></Modal>}
      {deleteTarget && <Modal title="Remove employee?" description={databaseConnected ? 'This action permanently removes this employee from the connected workspace.' : 'This action removes the employee from the demo directory.'} onClose={() => !deleteBusy && setDeleteTarget(null)}><div className="confirm-content"><div className="confirm-warning"><Trash2 size={20} /></div><p><strong>{deleteTarget.name}</strong> will be removed. Their active seat, if any, will be released automatically and the change will be recorded in the activity log.</p>{deleteTarget.isDemo && <div className="demo-delete-warning">This is a fictional demo employee. Deleting it will remove the seeded sample record from your database.</div>}<div className="modal-actions"><button className="button button-secondary" onClick={() => setDeleteTarget(null)} disabled={deleteBusy}>Cancel</button><button className="button button-danger" onClick={deleteEmployee} disabled={deleteBusy}>{deleteBusy ? <><span className="button-spinner" /> Removing...</> : 'Remove employee'}</button></div></div></Modal>}
    </div>
  );
}
