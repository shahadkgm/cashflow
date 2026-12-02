import type { HTMLAttributes, ReactNode } from 'react'

export function Card({
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      className={`rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900 ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}

export function CardHeader({
  className = '',
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800 ${className}`}
    >
      {children}
    </div>
  )
}

export function CardTitle({
  className = '',
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <h2
      className={`text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100 ${className}`}
    >
      {children}
    </h2>
  )
}

export function CardContent({
  className = '',
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return <div className={`p-5 ${className}`}>{children}</div>
}
