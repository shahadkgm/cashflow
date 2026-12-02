import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { BookOpen, Lock, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/client/components/ui/Button'
import { InputField } from '@/client/components/ui/FormControls'
import {
  sessionQueryOptions,
  useLoginMutation,
} from '@/client/queries/financeQueries'

export const Route = createFileRoute('/login')({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(
      sessionQueryOptions(),
    )
    if (session.user) {
      throw redirect({ to: '/' })
    }
  },
  component: LoginPage,
})

function LoginPage() {
  const navigate = useNavigate()
  const login = useLoginMutation()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!identifier.trim() || !password) {
      setError('Please enter your username/email and password')
      return
    }
    try {
      await login.mutateAsync({ identifier: identifier.trim(), password })
      toast.success('Welcome back to KhataFlow')
      await navigate({ to: '/' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12 dark:bg-[#0B1120]">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5537EE] text-white shadow-lg shadow-[#5537EE]/25">
            <BookOpen className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            KhataFlow
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Personal KhataBook, CashBook & Financial Analytics
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-5 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5 text-[#5537EE]" />
            <span>Private Owner Access</span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </div>
            )}

            <InputField
              id="login-identifier"
              label="Username or Email"
              autoComplete="username"
              placeholder="owner or owner@cashbook.local"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />

            <InputField
              id="login-password"
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={login.isPending}
            >
              Sign In
            </Button>
          </form>

          <div className="mt-6 flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Public registration is disabled. Accounts are provisioned privately via{' '}
              <code className="font-mono text-slate-700 dark:text-slate-200">
                npm run seed
              </code>{' '}
              and protected with HttpOnly JWT sessions.
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
