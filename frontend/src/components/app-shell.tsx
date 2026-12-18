'use client';

import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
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
import { Button, Select, Skeleton } from './ui/primitives';

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, families, activeFamily, setActiveFamilyId, isLoading, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setDarkMode(document.documentElement.classList.contains('dark'));
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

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

  const navItems = [
    { href: '/dashboard', label: 'Home', icon: Home },
    { href: '/transactions', label: 'Transactions', icon: LayoutList },
    { href: '/transactions/new', label: 'Add', icon: Plus },
    { href: '/reports', label: 'Reports', icon: FileSpreadsheet },
    { href: '/analytics', label: 'Analytics', icon: BarChart3 },
    { href: '/budgets', label: 'Budgets', icon: PiggyBank },
    { href: '/recurring', label: 'Recurring', icon: Repeat },
    { href: '/categories', label: 'Categories', icon: Tag },
    { href: '/accounts', label: 'Accounts', icon: CreditCard },
    { href: '/families', label: 'Family', icon: Users },
    { href: '/notifications', label: 'Notifications', icon: Bell },
    { href: '/settings', label: 'Settings', icon: Settings },
    ...(user.isPlatformAdmin ? [{ href: '/admin', label: 'Platform Admin', icon: ShieldAlert }] : []),
  ];

  const mobileNav = [
    { href: '/dashboard', label: 'Home', icon: Home },
    { href: '/transactions', label: 'Ledger', icon: LayoutList },
    { href: '/transactions/new', label: 'Add', icon: Plus, primary: true },
    { href: '/reports', label: 'Reports', icon: FileSpreadsheet },
    { href: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col border-r border-border bg-surface transition-all duration-200',
          collapsed ? 'w-20' : 'w-64',
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-4">
          <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Wallet className="h-5 w-5" />
            </div>
            {!collapsed && (
              <span className="truncate text-sm font-bold tracking-tight">Family Expense</span>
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
          <div className="border-b border-border p-3">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
              Active Family
            </label>
            <Select
              value={activeFamily?.id ?? ''}
              onChange={(e) => setActiveFamilyId(e.target.value)}
            >
              {families.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.myRole})
                </option>
              ))}
            </Select>
          </div>
        )}

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-xs font-medium text-muted hover:text-foreground"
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
            <div className="truncate px-1 text-xs text-muted">{user.fullName}</div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col pb-20 md:pb-0">
        {/* Mobile Header */}
        <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-3 md:hidden">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wallet className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold">
              {activeFamily ? activeFamily.name : 'Family Expense'}
            </span>
          </Link>
          <div className="flex items-center gap-2">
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

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border bg-surface px-2 py-2 md:hidden">
        {mobileNav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;

          if (item.primary) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex h-12 w-12 -mt-5 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg"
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
                'flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium',
                active ? 'text-primary' : 'text-muted',
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
