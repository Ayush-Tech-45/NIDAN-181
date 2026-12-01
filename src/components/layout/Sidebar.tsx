import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Database,
  FileBarChart2,
  GitBranch,
  LayoutDashboard,
  MapPin,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { NavPageId } from '../../types/nidan';

export interface NavItemConfig {
  id: NavPageId;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { id: 'overview', label: 'Overview Dashboard', icon: LayoutDashboard },
  { id: 'data-intelligence', label: 'Data Intelligence', icon: Database },
  { id: 'pattern-detection', label: 'Pattern Detection', icon: Activity },
  { id: 'root-cause', label: 'Root Cause Intelligence', icon: GitBranch },
  { id: 'geographic', label: 'Geographic Intelligence', icon: MapPin },
  { id: 'preventive-actions', label: 'Preventive Action Tracker', icon: ShieldCheck },
  { id: 'reports', label: 'Reports & Insights', icon: FileBarChart2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  activePage: NavPageId;
  onNavigate: (page: NavPageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function NidanLogoMark() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="h-9 w-9 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nidan-emblem" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <rect
        x="1.5"
        y="1.5"
        width="33"
        height="33"
        rx="9"
        fill="#0D1428"
        stroke="url(#nidan-emblem)"
        strokeWidth="1.5"
      />
      <path
        d="M10 24V12L18 20L26 12V24"
        stroke="#A78BFA"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="11.5" r="2" fill="#22D3EE" />
    </svg>
  );
}

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const sidebarBody = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#080E1E] border-r border-slate-800/80">
      <div>
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center border-b border-slate-800/80 ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onNavigate('overview');
              if (isMobileDrawer) onCloseMobile();
            }}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
            title="NIDAN 181 — Resolve the Cause. Prevent the Repeat."
          >
            <NidanLogoMark />
            {(!collapsed || isMobileDrawer) && (
              <div className="min-w-0">
                <div className="font-display text-base font-bold tracking-tight text-slate-50 whitespace-nowrap">
                  NIDAN <span className="text-cyan-400">181</span>
                </div>
                <p className="text-[11px] text-slate-400 whitespace-nowrap truncate">
                  Grievance Intelligence
                </p>
              </div>
            )}
          </button>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary navigation" className="mt-4 space-y-1 px-2.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  if (isMobileDrawer) onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed && !isMobileDrawer ? item.label : undefined}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
                } ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600/25 via-violet-500/15 to-cyan-500/10 text-slate-50 border border-violet-500/35'
                    : 'text-slate-400 border border-transparent hover:bg-slate-800/50 hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 transition-colors ${
                    isActive
                      ? 'text-cyan-300'
                      : 'text-slate-400 group-hover:text-violet-300'
                  }`}
                />
                {(!collapsed || isMobileDrawer) && (
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Tagline & Collapse Toggle */}
      <div className="border-t border-slate-800/80 p-3 space-y-3">
        {(!collapsed || isMobileDrawer) && (
          <div className="rounded-lg border border-slate-800/80 bg-[#0B1328]/80 px-3 py-2.5">
            <p className="text-xs font-medium text-violet-200">
              Resolve the Cause.
            </p>
            <p className="text-xs text-cyan-300/90">Prevent the Repeat.</p>
          </div>
        )}

        {!isMobileDrawer && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800/80 bg-slate-900/50 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-violet-500/40 hover:bg-slate-800/70 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span className="whitespace-nowrap">Collapse Sidebar</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarBody(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw]">
            {sidebarBody(true)}
          </div>
        </div>
      )}
    </>
  );
}
