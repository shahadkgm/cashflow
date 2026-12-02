import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { AppShell } from '@/client/components/layout/AppShell'
import { sessionQueryOptions } from '@/client/queries/financeQueries'

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(
      sessionQueryOptions(),
    )
    if (!session.user) {
      throw redirect({ to: '/login' })
    }
    return { user: session.user }
  },
  component: AppLayoutRoute,
})

function AppLayoutRoute() {
  const { user } = Route.useRouteContext()
  return (
    <AppShell user={user} title="KhataFlow" subtitle="Personal Finance Ledger">
      <Outlet />
    </AppShell>
  )
}
