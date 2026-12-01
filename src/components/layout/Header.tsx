import { useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCheck,
  Database,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import type { NavPageId, SystemNotification } from '../../types/nidan';
import { NAV_ITEMS } from './Sidebar';

interface HeaderProps {
  activePage: NavPageId;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onNavigate: (page: NavPageId) => void;
  onOpenMobileMenu: () => void;
  notifications: SystemNotification[];
  onMarkAllRead: () => void;
}

const ADMIN_AVATAR_PATH = '/src/assets/images/avatar_administrator_profile_1796099008247.jpg';

export function Header({
  activePage,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onNavigate,
  onOpenMobileMenu,
  notifications,
  onMarkAllRead,
}: HeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage);
  const unreadCount = notifications.filter((n) => n.unread).length;

  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <header className="glass-header sticky top-0 z-30 border-b border-slate-800/80 px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Mobile Trigger + Page Context */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-violet-500/40 hover:text-slate-100 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-base font-semibold tracking-tight text-slate-50 truncate sm:text-lg">
              {currentNav?.label ?? 'Overview Dashboard'}
            </h1>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
              <span>NIDAN 181</span>
              <span aria-hidden="true">·</span>
              <span>Public Service Grievance Intelligence</span>
            </div>
          </div>
        </div>

        {/* Center/Right: Global Search + Dataset Status + Date + Notifications + Profile */}
        <div className="flex flex-1 items-center justify-end gap-2.5 sm:gap-4">
          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-expanded={mobileSearchOpen}
            aria-label="Toggle search"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#0B1222] text-slate-300 hover:border-violet-500/45 hover:text-slate-50 md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Search className="h-4.5 w-4.5" />
          </button>

          {/* Desktop Global Search */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit(searchQuery);
            }}
            className="relative hidden md:block w-full max-w-xs lg:max-w-sm"
            role="search"
          >
            <label htmlFor="nidan-global-search" className="sr-only">
              Search grievances, districts, or root causes
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="nidan-global-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search grievances, districts, causes..."
              className="w-full rounded-lg border border-slate-800 bg-[#0B1222] py-2 pl-9 pr-8 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </form>

          {/* Dataset Status Indicator */}
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            title="Viewing synthetic demonstration dataset — click to inspect configuration"
            className="hidden xl:inline-flex items-center gap-2 rounded-lg border border-cyan-500/25 bg-cyan-950/25 px-3 py-1.5 text-xs font-medium text-cyan-200 transition-colors hover:border-cyan-400/50 hover:bg-cyan-950/40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Database className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span>Synthetic Dataset</span>
          </button>

          {/* Current Date */}
          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap shrink-0">
            <Calendar className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
            <span className="font-mono tabular-nums">{formattedDate}</span>
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileOpen(false);
              }}
              aria-expanded={notifOpen}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#0B1222] text-slate-300 transition-colors hover:border-violet-500/45 hover:text-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Bell className="h-4.5 w-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-600 px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label="Recent system alerts"
                className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-800 bg-[#0B1224] p-3 shadow-2xl shadow-black/60 z-40"
              >
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="text-xs font-semibold text-slate-100">
                    System Alerts (Demo)
                  </span>
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                  >
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark read
                  </button>
                </div>
                <div className="mt-2 divide-y divide-slate-800/70">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onNavigate(n.targetPage);
                        setNotifOpen(false);
                      }}
                      className="block w-full py-2.5 text-left transition-colors hover:bg-slate-800/40 rounded px-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-medium ${
                            n.unread ? 'text-slate-100' : 'text-slate-400'
                          }`}
                        >
                          {n.title}
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0">
                          {n.timestamp}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400 line-clamp-2">
                        {n.detail}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* User Profile */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
              }}
              aria-expanded={profileOpen}
              aria-label="Open administrator profile"
              className="flex min-w-0 shrink-0 items-center gap-2 rounded-lg border border-slate-800 bg-[#0B1222] p-1 pr-2 sm:gap-2.5 sm:pr-2.5 transition-colors hover:border-violet-500/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {!avatarFailed ? (
                <img
                  src={ADMIN_AVATAR_PATH}
                  alt="Dr. A. Deshmukh"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-8 w-8 rounded-md object-cover border border-slate-700/80"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-violet-600/25 text-violet-200">
                  <User className="h-4 w-4" />
                </div>
              )}
              <div className="flex min-w-0 max-w-[112px] flex-col justify-center text-left sm:max-w-none">
                <p className="truncate text-[10px] font-semibold leading-4 text-slate-100 sm:text-xs sm:leading-tight">
                  Dr. A. Deshmukh
                </p>
                <p className="hidden text-[11px] leading-tight text-slate-400 sm:block">
                  Lead Analyst
                </p>
              </div>
            </button>

            {profileOpen && (
              <div
                role="region"
                aria-label="Administrator profile details"
                className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-800 bg-[#0B1224] p-3.5 shadow-2xl shadow-black/60 z-40"
              >
                <p className="text-sm font-semibold text-slate-100">Dr. A. Deshmukh</p>
                <p className="text-xs text-slate-400">
                  Public Service Grievance Directorate
                </p>
                <div className="mt-3 border-t border-slate-800/80 pt-3 space-y-1.5 text-xs text-slate-400">
                  <div className="flex justify-between">
                    <span>Access Scope</span>
                    <span className="text-cyan-300">State Analyst (Demo)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Workspace</span>
                    <span className="text-slate-200">Synthetic Sandbox</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('settings');
                    setProfileOpen(false);
                  }}
                  className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  Open System Settings
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileSearchOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit(searchQuery);
            setMobileSearchOpen(false);
          }}
          className="mt-2.5 md:hidden"
          role="search"
        >
          <label htmlFor="nidan-mobile-search" className="sr-only">
            Search grievances, districts, or root causes
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="nidan-mobile-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search grievances, districts, causes..."
              className="w-full rounded-lg border border-slate-800 bg-[#0B1222] py-2 pl-9 pr-8 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500/60 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear mobile search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>
      )}
    </header>
  );
}
