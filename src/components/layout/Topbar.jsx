import { Bell, ChevronDown, LogOut, Menu, Search, Command } from 'lucide-react';

export default function Topbar({ onMenuClick, onSearch, onNotify, pageTitle, userLabel = 'Sarah Wilson', onSignOut }) {
  const initials = userLabel.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return (
    <header className="topbar">
      <button className="icon-button mobile-menu-button" onClick={onMenuClick} aria-label="Open navigation"><Menu size={20} /></button>
      <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{pageTitle}</strong></div>
      <div className="topbar-actions">
        <label className="global-search">
          <Search size={16} />
          <input placeholder="Search anything..." onChange={(event) => onSearch(event.target.value)} />
          <kbd><Command size={11} /> K</kbd>
        </label>
        <button className="icon-button notification-button" onClick={onNotify} aria-label="Notifications"><Bell size={18} /><i /></button>
        <div className="topbar-divider" />
        <div className="topbar-user"><span className="avatar avatar-purple">{initials || 'SW'}</span><span>{userLabel}</span>{onSignOut ? <button className="topbar-signout" onClick={onSignOut} title="Sign out" aria-label="Sign out"><LogOut size={15} /></button> : <ChevronDown size={15} />}</div>
      </div>
    </header>
  );
}
