import { Moon, ShieldCheck, Sun } from 'lucide-react'
import { cn } from '../lib/cn'
import type { Theme } from '../lib/theme'
import { useDelayedFlag } from '../lib/useDelayedFlag'

export type HealthState =
  | { status: 'checking' }
  | { status: 'online'; modelVersion: string | null }
  | { status: 'degraded' }
  | { status: 'offline' }

const PILL: Record<HealthState['status'], { label: string; dot: string; pill: string; ping: boolean }> = {
  checking: {
    label: 'Connecting…',
    dot: 'bg-amber-400',
    pill: 'border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300',
    ping: true,
  },
  online: {
    label: 'API Online',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    pill: 'border-emerald-300/70 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300 dark:shadow-[0_0_16px_-4px_rgb(16_185_129/0.7)]',
    ping: true,
  },
  degraded: {
    label: 'Model Unavailable',
    dot: 'bg-amber-500',
    pill: 'border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300',
    ping: false,
  },
  offline: {
    label: 'API Offline',
    dot: 'bg-rose-500',
    pill: 'border-rose-300/60 bg-rose-50 text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300',
    ping: false,
  },
}

function StatusPill({ health }: { health: HealthState }) {
  const s = PILL[health.status]
  const slow = useDelayedFlag(health.status === 'checking')
  const title = health.status === 'online' && health.modelVersion ? `Model ${health.modelVersion}` : undefined
  return (
    <span
      role="status"
      title={title}
      className={cn(
        'group relative inline-flex cursor-default items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide',
        'transition-[transform,translate,scale,rotate,background-color,border-color,color] duration-200 ease-out motion-safe:hover:scale-[1.04]',
        health.status === 'online' && 'hover-glow',
        s.pill,
      )}
    >
      <span className="relative flex size-2">
        {s.ping && (
          <span className={cn('absolute inline-flex h-full w-full rounded-full opacity-70 motion-safe:animate-ping group-hover:[animation-duration:0.8s]', s.dot)} />
        )}
        <span className={cn('relative inline-flex size-2 rounded-full', s.dot)} />
      </span>
      {slow ? 'Waking server…' : s.label}
    </span>
  )
}

function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
      className={cn(
        'group relative grid size-10 place-items-center overflow-hidden rounded-xl border',
        'transition-[transform,translate,scale,rotate,color,border-color,box-shadow] duration-200 ease-out',
        'motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-95',
        'border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-600 hover:shadow-[0_6px_16px_-6px_rgb(15_23_42/0.25),0_0_0_3px_rgb(16_185_129/0.08)]',
        'dark:border-emerald-500/25 dark:bg-slate-900/70 dark:text-emerald-300 dark:hover:border-emerald-400/50 dark:hover:shadow-[0_0_20px_-4px_rgb(16_185_129/0.75)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
      )}
    >
      {/* Outer span turns on hover; inner icons keep their own swap animation. */}
      <span className="relative grid size-5 place-items-center transition-transform duration-500 ease-out motion-safe:group-hover:rotate-[24deg]">
        <Sun className={cn('absolute size-5 transition-[transform,translate,scale,rotate,opacity] duration-500', dark ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100')} />
        <Moon className={cn('absolute size-5 transition-[transform,translate,scale,rotate,opacity] duration-500', dark ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-0 opacity-0')} />
      </span>
    </button>
  )
}

export function Logo() {
  return (
    <div className="flex items-center gap-3">
      <span className="relative grid size-10 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-green-600 text-white shadow-[0_6px_20px_-6px_rgb(16_185_129/0.7)] motion-safe:animate-glow dark:text-navy-950">
        <ShieldCheck className="size-6" strokeWidth={2.2} />
      </span>
      <span className="leading-none">
        <span className="block text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          Credit<span className="text-emerald-600 dark:text-emerald-400">Wise</span>
        </span>
        <span className="mt-1 block text-[10px] font-semibold tracking-[0.32em] text-slate-500 dark:text-emerald-300/70">LOAN SYSTEM</span>
      </span>
    </div>
  )
}

export function Header({ health, theme, onToggleTheme }: { health: HealthState; theme: Theme; onToggleTheme: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/70 backdrop-blur-xl transition-colors dark:border-emerald-500/10 dark:bg-navy-900/70">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <div className="flex items-center gap-3">
          <StatusPill health={health} />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </div>
    </header>
  )
}
