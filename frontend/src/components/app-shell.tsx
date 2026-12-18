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
import { Badge, Button, Select, Skeleton } from './ui/primitives';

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
      <div className="mx-auto max-w-5xl space-y-4 p-6">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-48 w-full" />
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

  const initials = user.fullName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col border-r border-border bg-surface transition-all duration-200',
          collapsed ? 'w-20' : 'w-68',
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-4">
          <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Wallet className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight">
                  Family Expense
                </span>
                <span className="block text-[10px] font-medium text-muted">INR (₹) Ledger</span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg p-1.5 text-muted hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {!collapsed && families.length > 0 && (
          <div className="border-b border-border bg-surface-subtle/60 p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Active Family
              </label>
              {activeFamily && (
                <Badge tone={activeFamily.myRole === 'ADMIN' ? 'primary' : 'neutral'}>
                  {activeFamily.myRole}
                </Badge>
              )}
            </div>
            <Select
              value={activeFamily?.id ?? ''}
              onChange={(e) => setActiveFamilyId(e.target.value)}
            >
              {families.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </Select>
          </div>
        )}

        <nav className="flex-1 space-y-4 overflow-y-auto p-3">
          {navSections.map((section) => (
            <div key={section.label} className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted/80">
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
                      'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all',
                      active
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800',
                      isTourHighlighted && 'ring-2 ring-primary ring-offset-2 ring-offset-surface',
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

        <div className="border-t border-border p-3 space-y-2.5">
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary-soft/60 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/15 dark:bg-primary/10"
          >
            <Compass className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Take App Tour</span>}
          </button>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-xs font-medium text-muted hover:text-foreground"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {!collapsed && (darkMode ? 'Light' : 'Dark')}
            </button>
            <Button
              variant="ghost"
              className="px-2.5 py-2 text-xs"
              onClick={() => void logout()}
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>

          {!collapsed && (
            <div className="flex items-center gap-2.5 rounded-xl bg-surface-subtle px-2.5 py-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                {initials || 'U'}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">{user.fullName}</p>
                <p className="truncate text-[10px] text-muted">{user.email}</p>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col pb-24 md:pb-0">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur-sm md:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <Link href="/dashboard" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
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
              className="inline-flex items-center gap-1 rounded-xl border border-primary/25 bg-primary-soft/60 px-2.5 py-1.5 text-[11px] font-semibold text-primary dark:bg-primary/15"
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
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border bg-surface/95 px-2 py-2 backdrop-blur-sm md:hidden">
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
