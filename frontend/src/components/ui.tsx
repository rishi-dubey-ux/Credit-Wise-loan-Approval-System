import { LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'
import { liftable } from './styles'

/**
 * Glassmorphic surface: crisp white card in light mode, glowing navy glass in dark mode.
 * `interactive` adds a subtle lift and emerald glow on hover.
 */
export function Card({
  className, children, as: Tag = 'div', interactive = false,
}: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'aside'; interactive?: boolean }) {
  return (
    <Tag
      className={cn(
        'relative rounded-2xl border backdrop-blur-md',
        interactive ? liftable : 'transition-colors duration-200',
        'border-slate-200/80 bg-white/85 shadow-[0_1px_2px_rgb(15_23_42/0.04),0_12px_32px_-16px_rgb(30_41_120/0.18)]',
        'dark:border-emerald-500/20 dark:bg-slate-900/80 dark:shadow-[0_0_0_1px_rgb(16_185_129/0.03),0_24px_60px_-28px_rgb(16_185_129/0.35)]',
        className,
      )}
    >
      {children}
    </Tag>
  )
}

/** Small glowing icon tile used in section headers and the logo. */
export function IconTile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-xl border',
        'border-emerald-200 bg-emerald-50 text-emerald-600',
        'dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:shadow-[0_0_18px_-4px_rgb(16_185_129/0.6)]',
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Shown when a backend request is slow, typically a sleeping server cold-starting. */
export function WakeNotice({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm motion-safe:animate-rise',
        'border-emerald-200 bg-emerald-50/80 text-emerald-900',
        'dark:border-emerald-400/25 dark:bg-emerald-400/[0.07] dark:text-emerald-100 dark:shadow-[0_0_24px_-8px_rgb(16_185_129/0.5)]',
        className,
      )}
    >
      <LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin text-emerald-600 dark:text-emerald-300" />
      <span>
        <span className="block font-semibold">Waking up the server…</span>
        <span className="block text-xs text-emerald-800/80 dark:text-emerald-200/70">
          The API sleeps when it hasn't been used for a while, so this first request can take up to a minute.
        </span>
      </span>
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800/80', className)} />
}
