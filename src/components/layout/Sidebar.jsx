
import {
  Armchair, Bot, Building2, ChartNoAxesCombined, ClipboardList,
  LayoutDashboard, Settings2, Users, X,
} from 'lucide-react';

const navItems = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'seating', label: 'Seating plan', icon: Armchair },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'assistant', label: 'AI assistant', icon: Bot, badge: 'AI' },
  { id: 'activity', label: 'Activity log', icon: ClipboardList },
];

export default function Sidebar({
  activePage,
  onNavigate,
  mobileOpen,
  onClose,
  userLabel = 'Admin',
}) {
  const userInitials = userLabel
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <>
      <div
        className={`sidebar-scrim ${mobileOpen ? 'is-visible' : ''}`}
        onClick={onClose}
      />

      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark">
            <Building2 size={19} strokeWidth={2.4} />
          </div>

          <div className="brand-name">
            seat<span>sync</span>
            <small>WORKSPACE</small>
          </div>

          <button
            className="icon-button sidebar-close"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">AC</div>
          <div className="workspace-copy">
            <strong>Acme Corporation</strong>
            <span>Gurugram office</span>
          </div>
          <span className="workspace-chevron">⌄</span>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav className="side-nav" aria-label="Main navigation">
          {navItems.map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              className={`nav-item ${activePage === id ? 'nav-active' : ''}`}
              onClick={() => {
                onNavigate(id);
                onClose();
              }}
            >
              <Icon size={18} strokeWidth={1.9} />
              <span>{label}</span>
              {badge && <span className="nav-ai-badge">{badge}</span>}
            </button>
          ))}
        </nav>

        <div className="nav-label nav-label-spaced">MANAGE</div>

        <nav className="side-nav" aria-label="Management navigation">
          <button
            className={`nav-item ${activePage === 'analytics' ? 'nav-active' : ''}`}
            onClick={() => {
              onNavigate('analytics');
              onClose();
            }}
          >
            <ChartNoAxesCombined size={18} strokeWidth={1.9} />
            <span>Insights</span>
          </button>

          <button
            className={`nav-item ${activePage === 'settings' ? 'nav-active' : ''}`}
            onClick={() => {
              onNavigate('settings');
              onClose();
            }}
          >
            <Settings2 size={18} strokeWidth={1.9} />
            <span>Settings</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">✦</div>
            <strong>Need a hand?</strong>
            <p>Explore the SeatSync quick-start guide.</p>
            <button onClick={() => onNavigate('help')}>
              View help center <span>↗</span>
            </button>
          </div>

          <div className="profile-row">
            <div className="avatar avatar-purple">
              {userInitials || 'AD'}
            </div>

            <div className="profile-copy">
              <strong>{userLabel}</strong>
              <span>Workspace admin</span>
            </div>

            <span className="profile-menu">···</span>
          </div>
        </div>
      </aside>
    </>
  );
}
