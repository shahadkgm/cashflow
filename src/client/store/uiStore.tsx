import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

export type ThemeMode = 'light' | 'dark'

export type QuickActionKind =
  | 'transaction'
  | 'customer'
  | 'supplier'
  | 'you_gave'
  | 'you_got'
  | 'cash_in'
  | 'cash_out'

export interface QuickActionModalState {
  kind: QuickActionKind
  preselectedPartyId?: string
}

interface UIStoreContextValue {
  theme: ThemeMode
  toggleTheme: () => void
  setTheme: (theme: ThemeMode) => void
  mobileSidebarOpen: boolean
  setMobileSidebarOpen: (open: boolean) => void
  quickModal: QuickActionModalState | null
  openQuickModal: (kind: QuickActionKind, preselectedPartyId?: string) => void
  closeQuickModal: () => void
}

const UIStoreContext = createContext<UIStoreContextValue | null>(null)

const THEME_STORAGE_KEY = 'khata_cashbook_theme'

export function UIStoreProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('light')
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [quickModal, setQuickModal] = useState<QuickActionModalState | null>(
    null,
  )

  useEffect(() => {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    const initial: ThemeMode = stored === 'dark' ? 'dark' : 'light'
    setThemeState(initial)
    document.documentElement.classList.toggle('dark', initial === 'dark')
  }, [])

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next)
    window.localStorage.setItem(THEME_STORAGE_KEY, next)
    document.documentElement.classList.toggle('dark', next === 'dark')
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'light' ? 'dark' : 'light')
  }, [theme, setTheme])

  const openQuickModal = useCallback(
    (kind: QuickActionKind, preselectedPartyId?: string) => {
      setQuickModal({ kind, preselectedPartyId })
    },
    [],
  )

  const closeQuickModal = useCallback(() => {
    setQuickModal(null)
  }, [])

  return (
    <UIStoreContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        quickModal,
        openQuickModal,
        closeQuickModal,
      }}
    >
      {children}
    </UIStoreContext.Provider>
  )
}

export function useUIStore(): UIStoreContextValue {
  const ctx = useContext(UIStoreContext)
  if (!ctx) {
    throw new Error('useUIStore must be used inside UIStoreProvider')
  }
  return ctx
}
