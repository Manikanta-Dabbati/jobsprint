import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Briefcase,
  Video,
  CalendarDays,
  Clock,
  BarChart3,
  Bell,
  User,
  Settings,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  LogOut,
  ChevronDown,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { notificationsApi, profileApi } from '../services/endpoints';
import { getApiBaseUrl } from '../services/apiClient';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/applications', label: 'Applications', icon: Briefcase },
  { to: '/interviews', label: 'Interviews', icon: Video },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/follow-ups', label: 'Follow-ups', icon: Clock },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/applications': 'Applications',
  '/interviews': 'Interviews',
  '/calendar': 'Calendar',
  '/follow-ups': 'Follow-ups',
  '/analytics': 'Analytics',
  '/notifications': 'Notifications',
  '/profile': 'Profile',
  '/settings': 'Settings',
};

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const syncedThemeForUserRef = useRef<number | null>(null);

  const { data: notifData } = useQuery({
    queryKey: ['notifications', 'unread-badge'],
    queryFn: () => notificationsApi.list({ unreadOnly: true, page: 0, size: 1 }),
    refetchInterval: 60_000,
  });

  const { data: prefsData } = useQuery({
    queryKey: ['preferences'],
    queryFn: () => profileApi.getPreferences(),
    enabled: Boolean(user?.id),
    staleTime: 5 * 60_000,
  });

  const persistThemeMutation = useMutation({
    mutationFn: (nextTheme: 'LIGHT' | 'DARK') => {
      if (!prefsData) return Promise.resolve(null);
      return profileApi.updatePreferences({
        theme: nextTheme,
        emailRemindersEnabled: prefsData.emailRemindersEnabled,
        inAppRemindersEnabled: prefsData.inAppRemindersEnabled,
        interviewReminderHoursBefore: prefsData.interviewReminderHoursBefore,
        followUpReminderHoursBefore: prefsData.followUpReminderHoursBefore,
        weeklyDigestEnabled: prefsData.weeklyDigestEnabled,
      });
    },
    onSuccess: (updated) => {
      if (updated) {
        queryClient.setQueryData(['preferences'], updated);
      }
    },
  });

  useEffect(() => {
    if (user?.id && prefsData?.theme && syncedThemeForUserRef.current !== user.id) {
      syncedThemeForUserRef.current = user.id;
      const localPref = localStorage.getItem('jobsprint_theme_pref');
      if (!localPref) {
        setTheme(prefsData.theme);
      }
    }
  }, [user?.id, prefsData?.theme, setTheme]);

  const unreadCount = notifData?.unreadCount ?? 0;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const basePath = '/' + (location.pathname.split('/')[1] || 'dashboard');
  const pageTitle = ROUTE_TITLES[basePath] || 'JobSprint';

  const handleLogout = async () => {
    setAccountMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const initials = (user?.fullName || 'JS')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const SidebarNav = ({ isMobile = false }: { isMobile?: boolean }) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          title={!isMobile && collapsed ? label : undefined}
          className={({ isActive }) =>
            `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-brand-50 text-brand-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                : 'text-ink-secondary hover:bg-canvas-subtle hover:text-ink-primary'
            }`
          }
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {(isMobile || !collapsed) && <span className="truncate">{label}</span>}
          {to === '/notifications' && unreadCount > 0 && (isMobile || !collapsed) && (
            <span className="ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full bg-brand-600 px-1.5 py-0.5 text-[11px] font-semibold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink-primary">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:border-r lg:border-line lg:bg-canvas-surface transition-[width] duration-200 ${
          collapsed ? 'lg:w-[72px]' : 'lg:w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-4">
          <NavLink to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white shadow-sm">
              JS
            </div>
            {!collapsed && (
              <div className="truncate">
                <span className="block text-base font-bold tracking-tight text-ink-primary">JobSprint</span>
              </div>
            )}
          </NavLink>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-ink-secondary hover:bg-canvas-subtle hover:text-ink-primary"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        <SidebarNav />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-canvas-surface shadow-elevated">
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <NavLink to="/dashboard" className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
                  JS
                </div>
                <span className="text-base font-bold text-ink-primary">JobSprint</span>
              </NavLink>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-canvas-subtle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarNav isMobile />
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-canvas-surface/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-ink-secondary hover:bg-canvas-subtle hover:text-ink-primary lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-semibold text-ink-primary sm:text-xl">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                const next = resolvedTheme === 'dark' ? 'LIGHT' : 'DARK';
                setTheme(next);
                persistThemeMutation.mutate(next);
              }}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              className="rounded-lg p-2 text-ink-secondary hover:bg-canvas-subtle hover:text-ink-primary"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <NavLink
              to="/notifications"
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative rounded-lg p-2 text-ink-secondary hover:bg-canvas-subtle hover:text-ink-primary"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-lg border border-line bg-canvas-surface px-2.5 py-1.5 text-sm hover:bg-canvas-subtle"
              >
                {user?.hasAvatar ? (
                  <img
                    src={user.avatarUrl || `${getApiBaseUrl()}/users/me/avatar`}
                    alt=""
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
                    {initials}
                  </span>
                )}
                <span className="hidden max-w-[120px] truncate font-medium text-ink-primary sm:inline">
                  {user?.fullName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-ink-secondary" />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-xl border border-line bg-canvas-surface py-1.5 shadow-elevated"
                >
                  <div className="border-b border-line px-3.5 py-2">
                    <p className="truncate text-sm font-medium text-ink-primary">{user?.fullName}</p>
                    <p className="truncate text-xs text-ink-secondary">{user?.email}</p>
                  </div>
                  <NavLink
                    to="/profile"
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-sm text-ink-primary hover:bg-canvas-subtle"
                  >
                    <User className="h-4 w-4 text-ink-secondary" />
                    Profile
                  </NavLink>
                  <NavLink
                    to="/settings"
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-sm text-ink-primary hover:bg-canvas-subtle"
                  >
                    <Settings className="h-4 w-4 text-ink-secondary" />
                    Settings
                  </NavLink>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 border-t border-line px-3.5 py-2 text-left text-sm text-status-error hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Email verification notice banner if unverified */}
        {user && !user.emailVerified && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 sm:px-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Your email address is not verified yet. Check your inbox for your verification link.</span>
            </div>
            <NavLink to="/verify-email" className="font-semibold underline hover:no-underline">
              Verify email
            </NavLink>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 overflow-x-clip p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
