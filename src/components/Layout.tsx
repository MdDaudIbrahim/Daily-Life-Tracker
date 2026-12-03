import React, { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  CalendarCheck2,
  FileText,
  CloudSun,
  Newspaper,
  Menu,
  X,
  Sun,
  Moon,
  Sparkles,
} from 'lucide-react';
import AuthButton from './AuthButton';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
}

const workspaceNav: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { to: '/expenses', label: 'Expenses', icon: <Wallet size={18} /> },
  { to: '/routine', label: 'Routine', icon: <CalendarCheck2 size={18} /> },
  { to: '/notes', label: 'Notes', icon: <FileText size={18} /> },
];

const exploreNav: NavItem[] = [
  { to: '/weather', label: 'Weather', icon: <CloudSun size={18} /> },
  { to: '/news', label: 'Tech News', icon: <Newspaper size={18} /> },
];

const routeTitles: Record<string, string> = {
  '/': 'Overview',
  '/expenses': 'Expense Tracker',
  '/routine': 'Daily Routine & Schedule',
  '/notes': 'Notes Workspace',
  '/weather': 'Weather Forecast',
  '/news': 'Tech News Feed',
};

const Layout: React.FC = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mainScrollRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { isDemoMode, enterDemoMode, user } = useAuth();

  const isActiveRoute = (path: string) => location.pathname === path;
  const pageTitle = routeTitles[location.pathname] || 'Daily Life Tracker';

  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  useEffect(() => {
    setIsMobileMenuOpen(false);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-canvas text-ink">
      {/* Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`
          fixed md:static inset-y-0 left-0 z-50
          flex flex-col w-64 shrink-0
          bg-sidebar border-r border-hairline
          transform transition-transform duration-200 ease-out
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
          md:translate-x-0
        `}
      >
        {/* Brand Header */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-hairline shrink-0">
          <Link to="/" className="flex items-center gap-2.5 group min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#e8e8e8] border border-hairline dark:border-white/10 shadow-xs flex items-center justify-center p-1 shrink-0 transition-transform duration-150 group-hover:scale-105">
              <img
                src="/logo-mark.png"
                alt="Daily Life Tracker logo"
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-display text-[15px] font-bold text-ink tracking-tight truncate">
              Daily Life Tracker
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle"
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Lists */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div>
            <p className="px-3 mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Workspace
            </p>
            <div className="space-y-1">
              {workspaceNav.map((item) => (
                <NavLinkItem key={item.to} item={item} isActive={isActiveRoute(item.to)} />
              ))}
            </div>
          </div>

          <div>
            <p className="px-3 mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Explore
            </p>
            <div className="space-y-1">
              {exploreNav.map((item) => (
                <NavLinkItem key={item.to} item={item} isActive={isActiveRoute(item.to)} />
              ))}
            </div>
          </div>
        </nav>

        {/* Bottom Appearance + Auth */}
        <div className="mt-auto shrink-0">
          <div className="px-3 pb-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-elevated border border-hairline hover:border-hairline-strong transition-colors text-xs text-ink-secondary hover:text-ink"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              <span className="flex items-center gap-2 font-medium">
                {theme === 'dark' ? <Moon size={14} className="text-accent" /> : <Sun size={14} className="text-amber-500" />}
                <span>{theme === 'dark' ? 'Dark Theme' : 'Light Theme'}</span>
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-subtle text-ink-muted">
                {theme === 'dark' ? 'Dark' : 'Light'}
              </span>
            </button>
          </div>
          <AuthButton />
        </div>
      </aside>

      {/* Mobile Backdrop Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Right Column: Topbar + Main Canvas */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 md:h-16 shrink-0 px-3 sm:px-6 md:px-8 flex items-center justify-between gap-2 border-b border-hairline bg-canvas/90 backdrop-blur-md z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2 -ml-1 rounded-xl text-ink-secondary hover:text-ink hover:bg-subtle transition-colors shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <Link
              to="/"
              className="md:hidden w-7 h-7 rounded-lg bg-white dark:bg-[#e8e8e8] border border-hairline dark:border-white/10 p-0.5 flex items-center justify-center shrink-0"
            >
              <img src="/logo-mark.png" alt="Daily Life Tracker" className="w-full h-full object-contain" />
            </Link>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-ink-muted">Workspace</span>
              <span className="hidden sm:inline text-ink-muted">/</span>
              <span className="font-display font-semibold text-ink truncate">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {!user && !isDemoMode && (
              <button
                type="button"
                onClick={enterDemoMode}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-accent-soft text-accent border border-accent/25 hover:bg-accent hover:text-white transition-colors"
              >
                <Sparkles size={13} />
                <span>Try Demo</span>
              </button>
            )}

            {isDemoMode && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium bg-accent-soft text-accent border border-accent/25">
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                DEMO
              </span>
            )}

            <span className="hidden md:inline-flex items-center px-3 py-1.5 rounded-xl bg-surface border border-hairline font-mono text-xs text-ink-secondary">
              {todayFormatted}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-surface border border-hairline hover:border-hairline-strong text-ink-secondary hover:text-ink transition-colors"
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main ref={mainScrollRef} className="flex-1 overflow-y-auto overflow-x-hidden ambient-backdrop">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 md:px-8 py-4 sm:py-6 md:py-8 min-h-full flex flex-col">
            <div className="flex-1">
              <Outlet />
            </div>

            <footer className="mt-14 pt-6 border-t border-hairline flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-muted">
              <p>
                © {new Date().getFullYear()}{' '}
                <a
                  href="https://daudibrahim.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-ink-secondary hover:text-accent transition-colors font-medium"
                >
                  Md. Daud Ibrahim
                </a>
                . All rights reserved.
              </p>
              <p className="font-mono text-[11px]">Daily Life Tracker</p>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
};

const NavLinkItem: React.FC<{ item: NavItem; isActive: boolean }> = ({ item, isActive }) => (
  <Link
    to={item.to}
    className={`
      group relative flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150
      ${
        isActive
          ? 'bg-accent-soft text-accent dark:bg-[#2c2c2c] dark:text-[#ebebeb] dark:border dark:border-[#3d3d3d]'
          : 'text-ink-secondary hover:text-ink hover:bg-elevated dark:hover:bg-[#282828]'
      }
    `}
  >
    <span className="flex items-center gap-3 min-w-0">
      <span className={isActive ? 'text-accent' : 'text-ink-muted group-hover:text-ink transition-colors'}>
        {item.icon}
      </span>
      <span className="truncate">{item.label}</span>
    </span>
    {item.badge && (
      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-subtle text-ink-muted">
        {item.badge}
      </span>
    )}
    {isActive && (
      <span
        aria-hidden="true"
        className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-accent"
      />
    )}
  </Link>
);

export default Layout;
