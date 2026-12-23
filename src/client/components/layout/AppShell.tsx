import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import {
  // ArrowLeftRight,
  BarChart3,
  BookOpen,
  // LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  // Receipt,
  Settings,
  Sun,
  Tags,
  // TrendingUp,
  // Wallet,
  X,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useLogoutMutation } from '@/client/queries/financeQueries'
import { useUIStore } from '@/client/store/uiStore'
import type { AuthUserDTO } from '@/shared/types/finance'
import { QuickActionModals } from '../forms/QuickActionModals'
import { Button } from '../ui/Button'

interface NavItem {
  label: string
  shortLabel: string
  to: string
  icon: typeof BookOpen
  matchPrefix?: string
}

const NAV_ITEMS: NavItem[] = [
  // {
  //   label: 'Dashboard',
  //   shortLabel: 'Home',
  //   to: '/',
  //   icon: LayoutDashboard,
  // },
  {
    label: 'Khata / Parties',
    shortLabel: 'Khata',
    to: '/khata',
    matchPrefix: '/khata',
    icon: BookOpen,
  },
  {
    label: 'Category Amounts',
    shortLabel: 'Categories',
    to: '/khata-categories',
    matchPrefix: '/khata-categories',
    icon: Tags,
  },
  // {
  //   label: 'CashBook',
  //   shortLabel: 'CashBook',
  //   to: '/cashbook',
  //   matchPrefix: '/cashbook',
  //   icon: Wallet,
  // },
  // {
  //   label: 'Income',
  //   shortLabel: 'Income',
  //   to: '/income',
  //   matchPrefix: '/income',
  //   icon: TrendingUp,
  // },
  // {
  //   label: 'Expenses',
  //   shortLabel: 'Expenses',
  //   to: '/expenses',
  //   matchPrefix: '/expenses',
  //   icon: Receipt,
  // },
  // {
  //   label: 'Transactions',
  //   shortLabel: 'Activity',
  //   to: '/transactions',
  //   matchPrefix: '/transactions',
  //   icon: ArrowLeftRight,
  // },
  {
    label: 'Reports & Analytics',
    shortLabel: 'Reports',
    to: '/reports',
    matchPrefix: '/reports',
    icon: BarChart3,
  },
  // {
  //   label: 'Categories',
  //   shortLabel: 'Categories',
  //   to: '/categories',
  //   matchPrefix: '/categories',
  //   icon: Tags,
  // },
  {
    label: 'Settings',
    shortLabel: 'Settings',
    to: '/settings',
    matchPrefix: '/settings',
    icon: Settings,
  },
]

const MOBILE_BOTTOM_ROUTES = [
  // '/',
  '/khata',
  '/khata-categories',
  // '/cashbook',
  // '/transactions',
  '/reports',
  '/settings',
]

export function AppShell({
  user,
  title,
  subtitle,
  children,
}: {
  user: AuthUserDTO
  title: string
  subtitle?: string
  children: ReactNode
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const navigate = useNavigate()
  const logout = useLogoutMutation()
  const {
    theme,
    toggleTheme,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    openQuickModal,
  } = useUIStore()

  const isActive = (item: NavItem) => {
    if (item.to === '/') return pathname === '/'
    return pathname === item.to || pathname.startsWith(`${item.matchPrefix ?? item.to}/`)
  }

  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
  } | null>(null)

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(
        e as unknown as {
          prompt: () => Promise<void>
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
        },
      )
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstallApp = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null)
    }
  }

  const handleLogout = async () => {
    await logout.mutateAsync()
    toast.success('Signed out cleanly')
    await navigate({ to: '/login' })
  }

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'U'

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between px-4 py-5">
          <Link to="/khata" className="flex items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="KhataFlow"
              className="h-9 w-9 rounded-xl shadow-sm shadow-[#5537EE]/30"
            />
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                KhataFlow
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Personal Finance
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="mt-1 space-y-0.5 px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = isActive(item)
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-[#5537EE]/10 text-[#5537EE] dark:bg-[#5537EE]/20 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-[#5537EE] dark:text-indigo-300' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200/80 p-3 dark:border-slate-800">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5537EE] text-xs font-semibold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
              {user.name}
            </div>
            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {user.email}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={logout.isPending}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] dark:bg-[#0B1120] dark:text-slate-100">
      {/* Desktop fixed left sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/80 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        {SidebarContent}
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileSidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileSidebarOpen(false)
          }}
        >
          <aside className="h-full w-72 border-r border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                  {title}
                </h1>
                {subtitle && (
                  <p className="hidden truncate text-xs text-slate-500 sm:block dark:text-slate-400">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {installPrompt && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleInstallApp}
                >
                  Install App
                </Button>
              )}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => openQuickModal('transaction')}
              >
                <span className="hidden sm:inline">Add Transaction</span>
                <span className="sm:hidden">Add</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 pb-44 pt-6 sm:px-6 sm:pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-around">
          {NAV_ITEMS.filter((i) => MOBILE_BOTTOM_ROUTES.includes(i.to)).map((item) => {
            const Icon = item.icon
            const active = isActive(item)
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${
                  active
                    ? 'text-[#5537EE] dark:text-indigo-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.shortLabel}</span>
              </Link>
            )
          })}
        </div>
      </nav>

      <QuickActionModals />
    </div>
  )
}
