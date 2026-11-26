import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck,
  Check,
  ChevronDown,
  CreditCard,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { OFFICIAL_SCHOOL_NAME } from '../../utils/exportPrint';
import { ReadOnlyBanner, SchoolLogo } from '../ui/CommonUI';

interface NavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Overview' | 'Directory' | 'Academics' | 'Operations' | 'System';
}

// Exactly 16 Admin Portal modules in required order
export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, group: 'Overview' },
  { label: 'Students', path: '/students', icon: GraduationCap, group: 'Directory' },
  { label: 'Parents', path: '/parents', icon: Users, group: 'Directory' },
  { label: 'Teachers', path: '/teachers', icon: UserCheck, group: 'Directory' },
  { label: 'Classes', path: '/classes', icon: Building2, group: 'Academics' },
  { label: 'Sections', path: '/sections', icon: Layers, group: 'Academics' },
  { label: 'Subjects', path: '/subjects', icon: BookOpen, group: 'Academics' },
  { label: 'Sessions', path: '/sessions', icon: Calendar, group: 'Academics' },
  { label: 'Student Promotion', path: '/promotion', icon: ArrowUpRight, group: 'Academics' },
  { label: 'Attendance', path: '/attendance', icon: CalendarCheck, group: 'Operations' },
  { label: 'Fees Management', path: '/fees', icon: CreditCard, group: 'Operations' },
  { label: 'Exams & Results', path: '/exams', icon: Award, group: 'Operations' },
  { label: 'Timetable', path: '/timetable', icon: Calendar, group: 'Operations' },
  { label: 'Notices & Messages', path: '/notices', icon: Megaphone, group: 'Operations' },
  { label: 'Reports', path: '/reports', icon: BarChart3, group: 'System' },
  { label: 'Settings', path: '/settings', icon: Settings, group: 'System' },
];

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    db,
    activeSession,
    selectedSession,
    isSelectedSessionReadOnly,
    sessionsPageFilter,
    setSessionsPageFilter,
    logout,
  } = useSchool();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sessionDropdownOpen, setSessionDropdownOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const isSessionsPage = location.pathname.startsWith('/sessions');

  const layoutRef = useRef<HTMLDivElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const signOutRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const sessionDropdownRef = useRef<HTMLDivElement>(null);
  const [contentBoundaryHeight, setContentBoundaryHeight] = useState<number | null>(null);

  const selectedFilterSession =
    sessionsPageFilter === 'ALL' ? null : db.sessions.find((s) => s.id === sessionsPageFilter) || null;

  useEffect(() => {
    document.documentElement.classList.toggle('compact-tables', Boolean(db.settings.uiPreferences.compactTables));
  }, [db.settings.uiPreferences.compactTables]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileDrawerOpen]);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    setSessionDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!sessionDropdownOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (sessionDropdownRef.current && !sessionDropdownRef.current.contains(e.target as Node)) {
        setSessionDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSessionDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [sessionDropdownOpen]);

  useEffect(() => {
    const updateBoundary = () => {
      if (window.innerWidth < 1024) {
        setContentBoundaryHeight(null);
        return;
      }
      const layoutEl = layoutRef.current;
      const signOutEl = signOutRef.current;
      if (!layoutEl || !signOutEl) return;
      const layoutTop = layoutEl.getBoundingClientRect().top;
      const signOutBottom = signOutEl.getBoundingClientRect().bottom;
      const nextHeight = Math.max(360, Math.round(signOutBottom - layoutTop));
      setContentBoundaryHeight((prev) => (prev === nextHeight ? prev : nextHeight));
    };

    updateBoundary();
    const rafId = window.requestAnimationFrame(updateBoundary);

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateBoundary) : null;
    if (observer) {
      if (asideRef.current) observer.observe(asideRef.current);
      if (signOutRef.current) observer.observe(signOutRef.current);
      observer.observe(document.documentElement);
    }
    window.addEventListener('resize', updateBoundary);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', updateBoundary);
    };
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div
      ref={layoutRef}
      className="flex min-h-screen w-full overflow-x-clip bg-[#f6f7f9] text-slate-900 lg:h-dvh lg:min-h-0 lg:overflow-hidden dark:bg-slate-950 dark:text-slate-100"
    >
      {/* Mobile / Tablet Drawer Backdrop */}
      {mobileDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-950/45 lg:hidden"
          onClick={() => setMobileDrawerOpen(false)}
        />
      )}

      {/* Responsive Sidebar (Hamburger Drawer on Mobile/Tablet, Fixed-Height Aligned Sidebar on Laptop/Desktop) */}
      <aside
        ref={asideRef}
        className={`no-print max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-50 flex flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:w-64 lg:max-h-dvh lg:self-start lg:shrink-0 lg:border-b dark:border-slate-800 dark:bg-slate-900 ${
          mobileDrawerOpen ? 'max-lg:translate-x-0 w-72 sm:w-64' : 'max-lg:-translate-x-full w-72 sm:w-64'
        }`}
      >
        <div className="flex items-center justify-between gap-2.5 border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2.5">
            <SchoolLogo imgClassName="h-9 w-auto object-contain" />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-blue-950 dark:text-blue-200">
                {OFFICIAL_SCHOOL_NAME}
              </p>
              <p className="text-[11px] font-semibold text-red-700 dark:text-red-400">Admin Portal</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="max-lg:flex-1 overflow-y-auto px-2.5 py-2 lg:min-h-0" aria-label="Admin Portal Navigation">
          {ADMIN_NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const showGroupHeader = idx === 0 || ADMIN_NAV_ITEMS[idx - 1].group !== item.group;
            return (
              <React.Fragment key={item.path}>
                {showGroupHeader && (
                  <div className={`${idx === 0 ? 'pt-0.5' : 'mt-2 border-t border-slate-100 pt-1.5 dark:border-slate-800/80'} px-2.5 pb-0.5`}>
                    <span className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                      {item.group}
                    </span>
                  </div>
                )}
                <NavLink
                  to={item.path}
                  onClick={() => setMobileDrawerOpen(false)}
                  className={({ isActive }) =>
                    `mb-0.5 flex min-h-[38px] items-center gap-3 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap lg:min-h-[31px] lg:py-1 ${
                      isActive
                        ? 'bg-blue-900 text-white dark:bg-blue-800'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              </React.Fragment>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-2.5 dark:border-slate-800">
          <div className="mb-2 flex items-center gap-2.5 px-1.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-950/10 text-xs font-bold text-blue-900 dark:bg-blue-900/40 dark:text-blue-200">
              {db.settings.adminProfile.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {db.settings.adminProfile.name}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {db.settings.adminProfile.email}
              </p>
            </div>
          </div>

          <button
            ref={signOutRef}
            type="button"
            onClick={handleLogout}
            className="flex min-h-[36px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 lg:min-h-[34px] dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/30"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div
        className="admin-shell-column flex min-w-0 flex-1 flex-col lg:max-h-dvh"
        style={
          contentBoundaryHeight !== null
            ? { height: `${contentBoundaryHeight}px`, maxHeight: `${contentBoundaryHeight}px` }
            : undefined
        }
      >
        {/* Unified Global Header: School Logo + Master School System + Active Session Badge */}
        <header className="no-print max-lg:sticky max-lg:top-0 max-lg:z-30 flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            {/* Mobile / Tablet Hamburger */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <SchoolLogo imgClassName="h-9 w-auto shrink-0 object-contain" />
            <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-slate-100">
              {OFFICIAL_SCHOOL_NAME}
            </h1>
          </div>

          {isSessionsPage ? (
            <div ref={sessionDropdownRef} className="relative shrink-0">
              <button
                type="button"
                aria-label="Filter academic sessions"
                aria-haspopup="listbox"
                aria-expanded={sessionDropdownOpen}
                onClick={() => setSessionDropdownOpen((open) => !open)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-50 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none sm:gap-2 sm:px-3 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Calendar className="h-3.5 w-3.5 shrink-0 text-blue-900 dark:text-blue-400" />
                <span className="font-semibold tabular-nums text-blue-900 dark:text-blue-300">
                  {selectedFilterSession ? selectedFilterSession.name : 'All Sessions'}
                </span>
                {selectedFilterSession && selectedFilterSession.id === activeSession?.id && (
                  <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
                    ACTIVE
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform dark:text-slate-400 ${
                    sessionDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {sessionDropdownOpen && (
                <div
                  role="listbox"
                  aria-label="Academic sessions filter"
                  className="absolute right-0 z-50 mt-1.5 min-w-[225px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-md dark:border-slate-700 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={sessionsPageFilter === 'ALL'}
                    onClick={() => {
                      setSessionsPageFilter('ALL');
                      setSessionDropdownOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${
                      sessionsPageFilter === 'ALL'
                        ? 'bg-blue-50/80 font-semibold text-blue-950 dark:bg-blue-950/40 dark:text-blue-200'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Check
                        className={`h-3.5 w-3.5 shrink-0 text-blue-900 dark:text-blue-400 ${
                          sessionsPageFilter === 'ALL' ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                      <span className="truncate">All Sessions</span>
                    </span>
                  </button>

                  {db.sessions.length > 0 && <div className="my-1 border-t border-slate-100 dark:border-slate-800" />}

                  <div className="max-h-64 overflow-y-auto">
                    {db.sessions.map((s) => {
                      const isActive = s.id === activeSession?.id;
                      const isSelected = sessionsPageFilter === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setSessionsPageFilter(s.id);
                            setSessionDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${
                            isSelected
                              ? 'bg-blue-50/80 font-semibold text-blue-950 dark:bg-blue-950/40 dark:text-blue-200'
                              : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <Check
                              className={`h-3.5 w-3.5 shrink-0 text-blue-900 dark:text-blue-400 ${
                                isSelected ? 'opacity-100' : 'opacity-0'
                              }`}
                            />
                            <span className="truncate tabular-nums">{s.name}</span>
                          </span>
                          {isActive && (
                            <span className="shrink-0 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
                              ACTIVE
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/sessions"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50 sm:gap-2 sm:px-3 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Calendar className="h-3.5 w-3.5 shrink-0 text-blue-900 dark:text-blue-400" />
              <span className="hidden sm:inline">Active Session:</span>
              <strong className="font-semibold tabular-nums text-blue-900 dark:text-blue-300">
                {activeSession?.name || 'No Active Session'}
              </strong>
              {selectedSession.id && selectedSession.id !== activeSession?.id && (
                <span className="hidden md:inline text-red-700 dark:text-red-400">(Viewing {selectedSession.name})</span>
              )}
            </Link>
          )}
        </header>

        {/* Main Content Container (Bounded at Sign Out Button Bottom Edge with Internal Scroll) */}
        <main
          ref={mainRef}
          className="admin-main-scroll mx-auto flex w-full max-w-[1440px] flex-1 flex-col p-3 sm:p-5 lg:min-h-0 lg:overflow-y-auto lg:pb-3"
        >
          {isSelectedSessionReadOnly && location.pathname !== '/sessions' && location.pathname !== '/settings' && (
            <ReadOnlyBanner sessionName={selectedSession.name} status={selectedSession.status} />
          )}
          {children}
        </main>
      </div>
    </div>
  );
};
