'use client';

import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Compass,
  CreditCard,
  FileSpreadsheet,
  Home,
  LayoutList,
  LogOut,
  Moon,
  PiggyBank,
  Plus,
  Repeat,
  Settings,
  ShieldAlert,
  Sun,
  Tag,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';
import { GuidedTour, hasSeenTour } from './guided-tour';
import { Skeleton } from './ui/primitives';

const PAGE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: '/dashboard', title: 'Home Dashboard' },
  { prefix: '/transactions/new', title: 'Add Transaction' },
  { prefix: '/transactions', title: 'Transactions Ledger' },
  { prefix: '/reports', title: 'Monthly Reports' },
  { prefix: '/analytics', title: 'Spending Analytics' },
  { prefix: '/budgets', title: 'Monthly Budgets' },
  { prefix: '/recurring', title: 'Recurring Bills' },
  { prefix: '/families', title: 'Family & Invites' },
  { prefix: '/categories', title: 'Categories' },
  { prefix: '/accounts', title: 'Accounts & Payment Methods' },
  { prefix: '/notifications', title: 'Reminders & Alerts' },
  { prefix: '/settings', title: 'Settings & PWA' },
  { prefix: '/admin', title: 'Platform Admin' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, families, activeFamily, setActiveFamilyId, isLoading, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [highlightedHref, setHighlightedHref] = useState<string | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setDarkMode(document.documentElement.classList.contains('dark'));
      if (user && !hasSeenTour()) {
        setTourOpen(true);
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [user]);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle('dark', next);
    window.localStorage.setItem('fem_theme', next ? 'dark' : 'light');
  };

  if (isLoading || !user) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 p-6">
        <Skeleton className="h-14 w-full" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-32 sm:col-span-2" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const navSections = [
    {
      label: 'Overview',
      items: [
        { href: '/dashboard', label: 'Home Dashboard', icon: Home },
        { href: '/transactions/new', label: 'Add Entry', icon: Plus },
        { href: '/transactions', label: 'Transactions', icon: LayoutList },
      ],
    },
    {
      label: 'Insights & Planning',
      items: [
        { href: '/reports', label: 'Monthly Reports', icon: FileSpreadsheet },
        { href: '/analytics', label: 'Analytics', icon: BarChart3 },
        { href: '/budgets', label: 'Budgets', icon: PiggyBank },
        { href: '/recurring', label: 'Recurring Bills', icon: Repeat },
      ],
    },
    {
      label: 'Family & Setup',
      items: [
        { href: '/families', label: 'Family & Invites', icon: Users },
        { href: '/categories', label: 'Categories', icon: Tag },
        { href: '/accounts', label: 'Accounts', icon: CreditCard },
        { href: '/notifications', label: 'Reminders & Alerts', icon: Bell },
        { href: '/settings', label: 'Settings & PWA', icon: Settings },
        ...(user.isPlatformAdmin
          ? [{ href: '/admin', label: 'Platform Admin', icon: ShieldAlert }]
          : []),
      ],
    },
  ];

  const mobileNav = [
    { href: '/dashboard', label: 'Home', icon: Home },
    { href: '/transactions', label: 'Ledger', icon: LayoutList },
    { href: '/transactions/new', label: 'Add', icon: Plus, primary: true },
    { href: '/reports', label: 'Reports', icon: FileSpreadsheet },
    { href: '/settings', label: 'Settings', icon: Settings },
  ];

  const currentPageTitle =
    PAGE_TITLES.find((entry) => pathname.startsWith(entry.prefix))?.title ?? 'Family Expense';

  const initials = user.fullName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Deep Navy Fintech Sidebar */}
      <aside
        className={cn(
          'hidden md:flex shrink-0 flex-col border-r border-slate-800/40 bg-[#0b1739] text-slate-200 transition-all duration-200',
          collapsed ? 'w-[76px]' : 'w-64',
        )}
      >
        {/* Brand + Collapse Toggle */}
        <div
          className={cn(
            'border-b border-white/10 px-3 py-4',
            collapsed
              ? 'flex flex-col items-center gap-2'
              : 'flex items-center justify-between px-4',
          )}
        >
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Wallet className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-white">
                  Family Expense
                </span>
                <span className="block text-[10px] font-medium text-blue-200/75">
                  INR (₹) Ledger
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Family Switcher (Expanded) */}
        {!collapsed && families.length > 0 && (
          <div className="border-b border-white/10 p-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-blue-200/70">
                Active Family
              </label>
              {activeFamily && (
                <span className="rounded-full bg-blue-500/25 px-2 py-0.5 text-[10px] font-semibold text-blue-200">
                  {activeFamily.myRole}
                </span>
              )}
            </div>
            <select
              aria-label="Active Family"
              value={activeFamily?.id ?? ''}
              onChange={(e) => setActiveFamilyId(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white focus:border-blue-400 focus:outline-none"
            >
              {families.map((f) => (
                <option key={f.id} value={f.id} className="bg-slate-900 text-white">
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-4">
          {navSections.map((section) => (
            <div key={section.label} className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {section.label}
                </p>
              )}
              {section.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
                const isTourHighlighted = highlightedHref === item.href;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      'flex items-center rounded-xl transition-all',
                      collapsed
                        ? 'mx-auto h-10 w-10 justify-center'
                        : 'gap-3 px-3 py-2 text-[13px] font-medium',
                      active
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white',
                      isTourHighlighted && 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0b1739]',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Actions — Cleanly stacked when collapsed so ZERO overflow! */}
        <div
          className={cn(
            'border-t border-white/10 p-3',
            collapsed ? 'flex flex-col items-center gap-2' : 'space-y-2.5',
          )}
        >
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            title="Take App Tour"
            className={cn(
              'flex cursor-pointer items-center justify-center rounded-xl border border-blue-400/30 bg-blue-500/15 text-xs font-semibold text-blue-200 transition hover:bg-blue-500/25',
              collapsed ? 'h-10 w-10' : 'w-full gap-2 px-3 py-2',
            )}
          >
            <Compass className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Take App Tour</span>}
          </button>

          {collapsed ? (
            <>
              <button
                type="button"
                onClick={toggleTheme}
                title={darkMode ? 'Switch to Light theme' : 'Switch to Dark theme'}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/15 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                title="Sign out"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-slate-300 hover:bg-red-500/20 hover:text-red-200"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
                >
                  {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  <span>{darkMode ? 'Light' : 'Dark'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title="Sign out"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 text-slate-300 hover:bg-red-500/20 hover:text-red-200"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl bg-white/8 px-2.5 py-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-500 text-xs font-bold text-white">
                  {initials || 'U'}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{user.fullName}</p>
                  <p className="truncate text-[10px] text-slate-400">{user.email}</p>
                </div>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 md:pb-0">
        {/* Desktop Top Header Bar */}
        <header className="sticky top-0 z-30 hidden h-16 items-center justify-between border-b border-border bg-surface/90 px-6 backdrop-blur-md md:flex">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold tracking-tight">{currentPageTitle}</span>
            {activeFamily && (
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                {activeFamily.name}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary/40"
            >
              <Compass className="h-3.5 w-3.5 text-primary" />
              App Tour
            </button>
            <Link
              href="/transactions/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Entry
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-border text-muted hover:text-foreground"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/settings"
              className="flex items-center gap-2 rounded-xl border border-border bg-surface-subtle px-2.5 py-1 text-xs font-semibold hover:border-primary/40"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white">
                {initials || 'U'}
              </span>
              <span className="max-w-[110px] truncate">{user.fullName.split(' ')[0]}</span>
            </Link>
          </div>
        </header>

        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/dashboard"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0b1739] text-white"
            >
              <Wallet className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              {families.length > 1 ? (
                <select
                  aria-label="Switch active family"
                  value={activeFamily?.id ?? ''}
                  onChange={(e) => setActiveFamilyId(e.target.value)}
                  className="max-w-[140px] truncate bg-transparent text-sm font-bold text-foreground focus:outline-none"
                >
                  {families.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              ) : (
                <Link href="/dashboard" className="block truncate text-sm font-bold">
                  {activeFamily ? activeFamily.name : 'Family Expense'}
                </Link>
              )}
              <span className="block truncate text-[10px] text-muted">{user.fullName}</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-primary/25 bg-primary/10 px-2.5 py-1.5 text-[11px] font-semibold text-primary"
            >
              <Compass className="h-3.5 w-3.5" />
              Tour
            </button>
            <Link
              href="/notifications"
              className="rounded-lg p-2 text-muted hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-muted hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border bg-surface/95 px-2 py-2 backdrop-blur-md md:hidden">
        {mobileNav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          const isTourHighlighted = highlightedHref === item.href;

          if (item.primary) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex h-13 w-13 -mt-6 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg ring-4 ring-background transition active:scale-95',
                  isTourHighlighted && 'ring-amber-400',
                )}
                aria-label="Add Transaction"
              >
                <Icon className="h-6 w-6" />
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium transition',
                active ? 'text-primary font-semibold' : 'text-muted',
                isTourHighlighted && 'bg-primary/10 text-primary',
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <GuidedTour
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        onStepNavHighlight={setHighlightedHref}
      />
    </div>
  );
}
