import { QueryClientProvider } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
} from '@tanstack/react-router'
import { Toaster } from 'sonner'
import { UIStoreProvider } from '@/client/store/uiStore'
import type { RouterContext } from '@/router'
import appCss from '@/styles/app.css?url'

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#5537EE' },
      {
        title: 'KhataFlow — Personal KhataBook & CashBook',
      },
      {
        name: 'description',
        content:
          'Personal financial ledger, cash flow, income, expenses, and analytics dashboard.',
      },
    ],
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'apple-touch-icon', href: '/favicon.svg' },
      { rel: 'stylesheet', href: appCss },
      {
        rel: 'preconnect',
        href: 'https://fonts.googleapis.com',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
      },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  const { queryClient } = Route.useRouteContext()

  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen antialiased selection:bg-[#5537EE]/15 selection:text-[#5537EE]">
        <QueryClientProvider client={queryClient}>
          <UIStoreProvider>
            <Outlet />
            <Toaster richColors position="top-right" closeButton />
          </UIStoreProvider>
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  )
}
