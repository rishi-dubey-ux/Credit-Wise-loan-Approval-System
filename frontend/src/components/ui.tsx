import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

/** Glassmorphic surface: crisp white card in light mode, glowing navy glass in dark mode. */
export function Card({ className, children, as: Tag = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'aside' }) {
  return (
    <Tag
      className={cn(
        'relative rounded-2xl border backdrop-blur-md transition-colors duration-300',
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

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800/80', className)} />
}
