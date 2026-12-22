import { BrainCircuit, LoaderCircle, Lock, RefreshCw, RotateCcw, ServerCrash, ShieldCheck, Sparkles, TrendingDown, TrendingUp, Zap } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { API_BASE_URL } from '../lib/api'
import { cn } from '../lib/cn'
import type { SectionDef } from '../lib/form'
import { buttonStyles, nudge } from './styles'
import { useDelayedFlag } from '../lib/useDelayedFlag'
import { Card, IconTile, Skeleton, WakeNotice } from './ui'

export function Hero() {
  return (
    <section className="pb-8 pt-10 sm:pt-14">
      <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/70 px-3 py-1 text-xs font-semibold text-emerald-700 shadow-sm backdrop-blur dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300 dark:shadow-[0_0_20px_-6px_rgb(16_185_129/0.6)]">
        <Sparkles className="size-3.5" /> Machine-learning credit decisioning
      </span>
      <h1 className="mt-5 max-w-3xl text-4xl font-black tracking-tight text-slate-900 sm:text-5xl dark:text-white">
        Loan decisions,{' '}
        <span className="bg-gradient-to-r from-emerald-500 via-green-500 to-teal-500 bg-clip-text text-transparent dark:from-emerald-300 dark:via-green-400 dark:to-emerald-500 dark:drop-shadow-[0_0_24px_rgb(16_185_129/0.35)]">
          scored in seconds.
        </span>
      </h1>
      <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg dark:text-slate-400">
        Submit an application and CreditWise scores it against a model trained on historical lending outcomes, with an approval probability
        and the key affordability metrics behind it.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { icon: BrainCircuit, text: 'Logistic regression model' },
          { icon: ShieldCheck, text: 'Validated against the live API schema' },
          { icon: Lock, text: 'Nothing is stored' },
        ].map(({ icon: Icon, text }) => (
          <span key={text} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/60 px-2.5 py-1.5 text-xs font-medium text-slate-600 backdrop-blur dark:border-slate-700/70 dark:bg-slate-900/50 dark:text-slate-300">
            <Icon className="size-3.5 text-emerald-600 dark:text-emerald-400" /> {text}
          </span>
        ))}
      </div>
    </section>
  )
}

export function PresetBar({ onPreset, onClear, disabled }: { onPreset: (kind: 'low' | 'high') => void; onClear: () => void; disabled: boolean }) {
  return (
    <Card interactive className="mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400 sm:mr-2">
        <Zap className="size-4 text-emerald-500" /> Quick demo
      </div>
      <div className="flex flex-1 flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onPreset('low')}
          className={cn(
            buttonStyles.secondary,
            'border-emerald-300 text-emerald-700 hover:border-emerald-400 hover:bg-emerald-50',
            'dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/10 dark:hover:shadow-[0_0_20px_-6px_rgb(16_185_129/0.7)]',
          )}
        >
          <TrendingUp className={cn('size-4', nudge.up)} />
          Load Low-Risk <span className="hidden text-xs font-normal opacity-70 sm:inline">(Approved preset)</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onPreset('high')}
          className={cn(
            buttonStyles.secondary,
            'border-rose-300 text-rose-700 hover:border-rose-400 hover:bg-rose-50',
            'dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-500/10 dark:hover:shadow-[0_0_20px_-6px_rgb(244_63_94/0.6)]',
          )}
        >
          <TrendingDown className={cn('size-4', nudge.down)} />
          Load High-Risk <span className="hidden text-xs font-normal opacity-70 sm:inline">(Rejected preset)</span>
        </button>
      </div>
      <button type="button" disabled={disabled} onClick={onClear} className={cn(buttonStyles.secondary, 'sm:ml-auto')}>
        <RotateCcw className={cn('size-4', nudge.spin)} /> Clear form
      </button>
    </Card>
  )
}

export function FormSection({ section, index, children, errorCount }: { section: SectionDef; index: number; children: ReactNode; errorCount: number }) {
  const Icon = section.icon
  return (
    <Card as="section" interactive className="group/section p-5 sm:p-6">
      <header className="mb-5 flex items-center gap-3">
        <IconTile className="transition-transform duration-200 ease-out motion-safe:group-hover/section:scale-110">
          <Icon className="size-[18px]" />
        </IconTile>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
            <span className="font-mono text-xs text-emerald-600/70 dark:text-emerald-400/60">{String(index + 1).padStart(2, '0')}</span>
            {section.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{section.subtitle}</p>
        </div>
        {errorCount > 0 && (
          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
            {errorCount} to fix
          </span>
        )}
      </header>
      <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">{children}</div>
    </Card>
  )
}

export function LoadingState() {
  const slow = useDelayedFlag(true)
  return (
    <div aria-busy="true" aria-label="Loading application form">
      {slow && <WakeNotice className="mb-6" />}
      <Card className="mb-6 flex items-center gap-3 p-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-44" />
        <Skeleton className="h-10 w-44" />
        <Skeleton className="ml-auto h-10 w-28" />
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          {[7, 4].map((n, i) => (
            <Card key={i} className="p-6">
              <div className="mb-6 flex items-center gap-3">
                <Skeleton className="size-9 rounded-xl" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-3 w-28" />
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                {Array.from({ length: n }, (_, j) => (
                  <div key={j} className="space-y-2">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
        <Card className="flex flex-col items-center p-10">
          <Skeleton className="size-24 rounded-full" />
          <Skeleton className="mt-6 h-5 w-40" />
          <Skeleton className="mt-3 h-3 w-56" />
        </Card>
      </div>
    </div>
  )
}

export function OfflineState({ message, onRetry }: { message: string; onRetry: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const slowRetry = useDelayedFlag(busy)
  const retry = async () => {
    setBusy(true)
    try {
      await onRetry()
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <span className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400 dark:shadow-[0_0_30px_-8px_rgb(244_63_94/0.6)]">
        <ServerCrash className="size-8" />
      </span>
      <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Can't load the application form</h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{message}</p>
      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-xs dark:border-slate-700 dark:bg-navy-950/60">
        <p className="mb-2 font-semibold text-slate-700 dark:text-slate-300">Start the backend from the repository root:</p>
        <code className="block font-mono text-emerald-700 dark:text-emerald-300">uvicorn app.main:app --reload --port 8000</code>
        <p className="mt-3 text-slate-500 dark:text-slate-400">
          API base URL: <span className="font-mono">{API_BASE_URL}</span> (set <span className="font-mono">VITE_API_BASE_URL</span> to change it)
        </p>
      </div>
      <button type="button" onClick={retry} disabled={busy} className={cn(buttonStyles.primary, 'mt-6')}>
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className={cn('size-4', nudge.spin)} />}
        {busy ? 'Retrying…' : 'Retry connection'}
      </button>
      {slowRetry && <WakeNotice className="mt-5" />}
    </Card>
  )
}
