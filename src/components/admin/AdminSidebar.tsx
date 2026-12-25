import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronRight,
  Cpu,
  CreditCard,
  Crown,
  FileText,
  FolderKanban,
  Headphones,
  Home,
  KeyRound,
  LogOut,
  Megaphone,
  Receipt,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { AdminSessionUser } from '../../utils/adminApi';
import { hasAdminPermission } from '../../utils/adminApi';

export type AdminSectionId =
  | 'dashboard'
  | 'users'
  | 'projects'
  | 'content'
  | 'announcements'
  | 'support'
  | 'analytics'
  | 'features'
  | 'ai-models'
  | 'api-monitoring'
  | 'monetization'
  | 'subscriptions'
  | 'payments'
  | 'system-health'
  | 'security'
  | 'audit-logs'
  | 'settings'
  | 'roles'
  | 'profile'
  | 'notifications';

export interface AdminNavItem {
  id: AdminSectionId;
  label: string;
  icon: React.ReactNode;
  permission?: string;
  badge?: number;
}

export interface AdminNavGroup {
  id: string;
  label: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  items: AdminNavItem[];
}

export const VizraStarLogo: React.FC<{ className?: string }> = ({ className = 'h-7 w-7' }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path
      d="M18 2C18.8 11.2 24.8 17.2 34 18C24.8 18.8 18.8 24.8 18 34C17.2 24.8 11.2 18.8 2 18C11.2 17.2 17.2 11.2 18 2Z"
      fill="#DC143C"
    />
  </svg>
);

export const AdminSidebar: React.FC<{
  activeSection: AdminSectionId;
  onSelectSection: (section: AdminSectionId) => void;
  session: AdminSessionUser | null;
  pendingProjects?: number;
  openTickets?: number;
  unreadNotifications?: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
}> = ({
  activeSection,
  onSelectSection,
  session,
  pendingProjects = 0,
  openTickets = 0,
  unreadNotifications = 0,
  mobileOpen,
  onCloseMobile,
  onLogout,
}) => {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    management: true,
    intelligence: true,
    business: false,
    infrastructure: false,
    configuration: false,
    account: false,
  });

  const groups: AdminNavGroup[] = [
    {
      id: 'overview',
      label: 'Overview',
      defaultOpen: true,
      items: [{ id: 'dashboard', label: 'Dashboard', icon: <Home className="h-[18px] w-[18px]" /> }],
    },
    {
      id: 'management',
      label: 'Management',
      collapsible: true,
      defaultOpen: true,
      items: [
        {
          id: 'users',
          label: 'Users',
          icon: <Users className="h-[18px] w-[18px]" />,
          permission: 'users:read',
        },
        {
          id: 'projects',
          label: 'Projects',
          icon: <FolderKanban className="h-[18px] w-[18px]" />,
          permission: 'projects:read',
          badge: pendingProjects > 0 ? pendingProjects : undefined,
        },
        {
          id: 'content',
          label: 'Content',
          icon: <FileText className="h-[18px] w-[18px]" />,
          permission: 'content:read',
        },
        {
          id: 'announcements',
          label: 'Announcements',
          icon: <Megaphone className="h-[18px] w-[18px]" />,
          permission: 'content:read',
        },
        {
          id: 'support',
          label: 'Support',
          icon: <Headphones className="h-[18px] w-[18px]" />,
          permission: 'support:read',
          badge: openTickets > 0 ? openTickets : undefined,
        },
      ],
    },
    {
      id: 'intelligence',
      label: 'Intelligence',
      collapsible: true,
      defaultOpen: true,
      items: [
        {
          id: 'analytics',
          label: 'Analytics',
          icon: <BarChart3 className="h-[18px] w-[18px]" />,
          permission: 'analytics:read',
        },
        {
          id: 'features',
          label: 'Feature Usage',
          icon: <Sparkles className="h-[18px] w-[18px]" />,
          permission: 'analytics:read',
        },
        {
          id: 'ai-models',
          label: 'AI Models',
          icon: <Cpu className="h-[18px] w-[18px]" />,
          permission: 'ai:read',
        },
        {
          id: 'api-monitoring',
          label: 'API Monitoring',
          icon: <Zap className="h-[18px] w-[18px]" />,
          permission: 'monitoring:read',
        },
      ],
    },
    {
      id: 'business',
      label: 'Monetization',
      collapsible: true,
      defaultOpen: false,
      items: [
        {
          id: 'monetization',
          label: 'Revenue Overview',
          icon: <CreditCard className="h-[18px] w-[18px]" />,
          permission: 'monetization:read',
        },
        {
          id: 'subscriptions',
          label: 'Plans & Tiers',
          icon: <Crown className="h-[18px] w-[18px]" />,
          permission: 'monetization:read',
        },
        {
          id: 'payments',
          label: 'Payment Records',
          icon: <Receipt className="h-[18px] w-[18px]" />,
          permission: 'monetization:read',
        },
      ],
    },
    {
      id: 'infrastructure',
      label: 'Infrastructure',
      collapsible: true,
      defaultOpen: false,
      items: [
        {
          id: 'system-health',
          label: 'System Health',
          icon: <Activity className="h-[18px] w-[18px]" />,
          permission: 'monitoring:read',
        },
        {
          id: 'security',
          label: 'Security',
          icon: <Shield className="h-[18px] w-[18px]" />,
          permission: 'security:read',
        },
        {
          id: 'audit-logs',
          label: 'Audit Logs',
          icon: <ScrollText className="h-[18px] w-[18px]" />,
          permission: 'audit:read',
        },
      ],
    },
    {
      id: 'configuration',
      label: 'Settings',
      collapsible: true,
      defaultOpen: false,
      items: [
        {
          id: 'settings',
          label: 'Platform Settings',
          icon: <Settings className="h-[18px] w-[18px]" />,
          permission: 'settings:read',
        },
        {
          id: 'roles',
          label: 'Roles & Access',
          icon: <KeyRound className="h-[18px] w-[18px]" />,
          permission: 'roles:manage',
        },
      ],
    },
    {
      id: 'account',
      label: 'Account',
      collapsible: true,
      defaultOpen: false,
      items: [
        {
          id: 'profile',
          label: 'Admin Profile',
          icon: <UserCheck className="h-[18px] w-[18px]" />,
        },
        {
          id: 'notifications',
          label: 'Notifications',
          icon: <Bell className="h-[18px] w-[18px]" />,
          badge: unreadNotifications > 0 ? unreadNotifications : undefined,
        },
      ],
    },
  ];

  const handleSelect = (id: AdminSectionId) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#101014]">
      {/* Brand header */}
      <div className="flex h-[72px] shrink-0 items-center justify-between px-5">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left"
        >
          <VizraStarLogo className="h-7 w-7 shrink-0" />
          <div className="leading-none">
            <div className="text-[19px] font-extrabold tracking-tight text-[#DC143C]">
              VIZRA
            </div>
            <div className="mt-1 text-[10px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
              AI Creative Studio
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-white/10"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav list */}
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Admin navigation">
        {groups.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.permission || hasAdminPermission(session, item.permission)
          );
          if (visibleItems.length === 0) return null;

          const hasActiveChild = visibleItems.some((item) => item.id === activeSection);
          const isOpen = group.collapsible
            ? Boolean(openGroups[group.id] || hasActiveChild)
            : true;

          return (
            <div key={group.id} className="mb-3">
              {group.id !== 'overview' && (
                <button
                  type="button"
                  onClick={() => group.collapsible && toggleGroup(group.id)}
                  className="mb-1 flex w-full items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400 transition hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                >
                  <span>{group.label}</span>
                  {group.collapsible &&
                    (isOpen ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    ))}
                </button>
              )}

              {isOpen && (
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const active = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${
                          active
                            ? 'bg-[#FCEBEF] font-semibold text-[#DC143C] dark:bg-rose-500/15 dark:text-rose-400'
                            : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-100'
                        }`}
                      >
                        {active && (
                          <span
                            className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#DC143C]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="shrink-0">{item.icon}</span>
                        <span className="flex-1 truncate text-left">{item.label}</span>
                        {item.badge !== undefined && (
                          <span
                            className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                              active
                                ? 'bg-[#DC143C] text-white'
                                : 'bg-rose-100 text-[#DC143C] dark:bg-rose-500/20 dark:text-rose-300'
                            }`}
                          >
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        <div className="mt-2 border-t border-slate-100 pt-2 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-slate-600 transition hover:bg-rose-50 hover:text-[#DC143C] dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
          >
            <LogOut className="h-[18px] w-[18px]" />
            <span>Sign Out</span>
          </button>
        </div>
      </nav>

      {/* Bottom compact card matching reference visual */}
      <div className="shrink-0 p-3">
        <div className="rounded-2xl border border-[#F6D5DD] bg-gradient-to-b from-[#FFF2F5] to-[#FCE6EB] p-4 text-center dark:border-rose-500/20 dark:from-[#261218] dark:to-[#1B1014]">
          <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-amber-500 shadow-sm dark:bg-white/10">
            <Crown className="h-4 w-4" />
          </div>
          <div className="text-xs font-bold text-slate-900 dark:text-white">VIZRA Plans</div>
          <p className="mt-1 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
            Manage pricing tiers and monetization controls.
          </p>
          <button
            type="button"
            onClick={() => handleSelect('subscriptions')}
            className="mt-3 w-full rounded-xl bg-[#DC143C] px-3 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-[#B91032]"
          >
            View Plans →
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden h-screen w-[252px] shrink-0 border-r border-slate-200/80 lg:sticky lg:top-0 lg:block dark:border-white/[0.07]">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[85vw] border-r border-slate-200 shadow-2xl dark:border-white/10">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
