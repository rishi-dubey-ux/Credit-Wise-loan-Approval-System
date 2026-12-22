import {
  BrainCircuit, CircleCheck, Cpu, FileCheck, FileSearch, Gauge as GaugeIcon, Info, PencilLine, Radar,
  RefreshCw, RotateCcw, ScanLine, ShieldAlert, Sparkles, TriangleAlert, WifiOff,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import type { Payload, Prediction } from '../lib/api'
import { cn } from '../lib/cn'
import { fieldMeta, formatNumber } from '../lib/form'
import {
  APPROVED_NEXT_STEPS, REJECTED_ADVICE, computeMetrics, formatPercent, riskIndicators, strengths,
} from '../lib/insights'
import { buttonStyles, liftable, nudge } from './styles'
import { useDelayedFlag } from '../lib/useDelayedFlag'
import { Card, WakeNotice } from './ui'

export type Phase =
  | { kind: 'idle' }
  | { kind: 'analyzing'; modelVersion: string | null }
  | { kind: 'result'; prediction: Prediction; payload: Payload; stale: boolean }
  | { kind: 'error'; message: string; offline: boolean }

interface Props {
  phase: Phase
  onReset: () => void
  onEdit: () => void
  onRetry: () => void
}

export function ResultPanel({ phase, onReset, onEdit, onRetry }: Props) {
  return (
    <Card as="aside" className="overflow-hidden">
      <div aria-live="polite" aria-busy={phase.kind === 'analyzing'}>
        {phase.kind === 'idle' && <Idle />}
        {phase.kind === 'analyzing' && <Analyzing modelVersion={phase.modelVersion} />}
        {phase.kind === 'error' && <ErrorView message={phase.message} offline={phase.offline} onRetry={onRetry} />}
        {phase.kind === 'result' && (
          <Result prediction={phase.prediction} payload={phase.payload} stale={phase.stale} onReset={onReset} onEdit={onEdit} />
        )}
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------- idle
function Idle() {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="relative mb-6 grid size-24 place-items-center">
        <span className="absolute inset-0 rounded-full border border-dashed border-slate-300 motion-safe:animate-[sweep_18s_linear_infinite] dark:border-emerald-500/30" />
        <span className="absolute inset-3 rounded-full bg-emerald-50 dark:bg-emerald-500/10" />
        <FileSearch className="relative size-9 text-emerald-600 dark:text-emerald-300" />
      </div>
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Awaiting application</h2>
      <p className="mt-2 max-w-xs text-sm text-slate-500 dark:text-slate-400">
        Complete the form or load a demo preset, then run the analysis to get an instant decision.
      </p>
    </div>
  )
}

// ---------------------------------------------------------------- analyzing
const STEPS = [
  { icon: ScanLine, label: 'Validating application' },
  { icon: Cpu, label: 'Normalising risk features' },
  { icon: BrainCircuit, label: 'Scoring with the model' },
  { icon: GaugeIcon, label: 'Calibrating decision' },
]

function Analyzing({ modelVersion }: { modelVersion: string | null }) {
  const [step, setStep] = useState(0)
  const slow = useDelayedFlag(true)
  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 420)
    return () => window.clearInterval(id)
  }, [])

  return (
    <div className="px-6 py-10">
      <div className="relative mx-auto mb-8 grid size-40 place-items-center">
        <span className="absolute inset-0 rounded-full border border-emerald-500/20" />
        <span className="absolute inset-5 rounded-full border border-emerald-500/25" />
        <span className="absolute inset-10 rounded-full border border-emerald-500/30" />
        <span className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,rgb(16_185_129/0.45)_60deg,transparent_90deg)] motion-safe:animate-sweep" />
        <span className="absolute inset-[3.75rem] rounded-full bg-emerald-500/20 motion-safe:animate-ping" />
        <span className="relative grid size-14 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-green-600 text-white shadow-[0_0_40px_-4px_rgb(16_185_129/0.8)] dark:text-navy-950">
          <Radar className="size-7" />
        </span>
      </div>
      <p className="text-center text-xs font-semibold uppercase tracking-[0.3em] text-emerald-600 dark:text-emerald-400">Analysing risk</p>
      <ol className="mx-auto mt-6 max-w-xs space-y-3">
        {STEPS.map((s, i) => {
          const done = i < step
          const active = i === step
          const Icon = done ? CircleCheck : s.icon
          return (
            <li
              key={s.label}
              className={cn(
                'flex items-center gap-3 text-sm transition-all duration-300',
                done && 'text-emerald-700 dark:text-emerald-300',
                active && 'text-slate-900 dark:text-white',
                !done && !active && 'text-slate-400 dark:text-slate-600',
              )}
            >
              <Icon className={cn('size-4 shrink-0', active && 'motion-safe:animate-pulse text-emerald-500')} />
              {s.label}
              {i === 2 && modelVersion && <span className="ml-auto font-mono text-[10px] text-slate-400 dark:text-slate-500">{modelVersion}</span>}
            </li>
          )
        })}
      </ol>
      <div className="mx-auto mt-6 h-1 max-w-xs overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-400 transition-all duration-500" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>
      {slow && <WakeNotice className="mx-auto mt-6 max-w-xs" />}
    </div>
  )
}

// ---------------------------------------------------------------- error
function ErrorView({ message, offline, onRetry }: { message: string; offline: boolean; onRetry: () => void }) {
  const Icon = offline ? WifiOff : TriangleAlert
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-5 grid size-16 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
        <Icon className="size-8" />
      </span>
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{offline ? 'Backend unreachable' : 'Analysis failed'}</h2>
      <p className="mt-2 max-w-xs text-sm text-slate-500 dark:text-slate-400">{message}</p>
      <button type="button" onClick={onRetry} className={cn(buttonStyles.secondary, 'mt-6')}>
        <RefreshCw className={cn('size-4', nudge.spin)} /> Try again
      </button>
    </div>
  )
}

// ---------------------------------------------------------------- gauge
function Gauge({ value, approved }: { value: number; approved: boolean }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value))
    return () => cancelAnimationFrame(id)
  }, [value])
  const pct = Math.max(0, Math.min(1, shown)) * 100
  return (
    <div className="mx-auto w-52">
      <div className="relative">
        <svg viewBox="0 0 200 112" className="w-full overflow-visible" role="img" aria-label={`Approval probability ${formatPercent(value)}`}>
          <defs>
            <linearGradient id="g-ok" x1="0" x2="1">
              <stop offset="0" stopColor="#10B981" />
              <stop offset="1" stopColor="#22C55E" />
            </linearGradient>
            <linearGradient id="g-bad" x1="0" x2="1">
              <stop offset="0" stopColor="#F43F5E" />
              <stop offset="1" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          <path d="M 16 100 A 84 84 0 0 1 184 100" fill="none" strokeWidth="14" strokeLinecap="round" className="stroke-slate-200 dark:stroke-slate-800" />
          <path
            d="M 16 100 A 84 84 0 0 1 184 100"
            fill="none"
            stroke={approved ? 'url(#g-ok)' : 'url(#g-bad)'}
            strokeWidth="14"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100 - Math.max(pct, 0.5)}
            style={{
              transition: 'stroke-dashoffset 1.1s cubic-bezier(0.2,0.8,0.2,1)',
              filter: `drop-shadow(0 0 6px ${approved ? 'rgb(16 185 129 / 0.55)' : 'rgb(244 63 94 / 0.45)'})`,
            }}
          />
        </svg>
        <div
          className={cn(
            'absolute inset-x-0 bottom-1 text-center font-mono text-3xl font-bold tabular-nums',
            approved ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
          )}
        >
          {formatPercent(value)}
        </div>
      </div>
      <div className="mt-2 text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">Approval probability</div>
    </div>
  )
}

// ---------------------------------------------------------------- result
function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className={cn('relative cursor-default rounded-xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-700/60 dark:bg-navy-950/50', liftable)}>
      <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-1 truncate font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white" title={value}>
        {value}
      </div>
      {hint && <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-500">{hint}</div>}
    </div>
  )
}

function Block({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-slate-200/80 px-6 py-5 dark:border-slate-800">
      <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  )
}

function CertificateBadge() {
  return (
    <div className="group/badge relative mx-auto mb-5 grid size-28 cursor-default place-items-center">
      <span className="absolute inset-0 rounded-full bg-emerald-400/20 opacity-70 blur-xl transition-[opacity,transform,translate,scale,rotate] duration-300 ease-out group-hover/badge:opacity-100 motion-safe:group-hover/badge:scale-125 dark:bg-emerald-400/25" />
      <span className="absolute inset-2 rounded-full border border-emerald-400/40 motion-safe:animate-ping [animation-duration:2.6s] group-hover/badge:[animation-duration:1.3s]" />
      <div className="relative motion-safe:animate-float">
        <div className="relative grid h-20 w-16 place-items-center rounded-lg border-2 border-emerald-500 bg-white shadow-[0_0_30px_-4px_rgb(16_185_129/0.7)] transition-transform duration-300 ease-out motion-safe:group-hover/badge:scale-105 dark:border-emerald-400 dark:bg-navy-900">
          <FileCheck className="size-8 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
          <span className="absolute -bottom-3 -right-3 grid size-8 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-green-600 text-white ring-4 ring-white dark:text-navy-950 dark:ring-navy-900">
            <CircleCheck className="size-5" strokeWidth={2.5} />
          </span>
        </div>
      </div>
    </div>
  )
}

function RejectBadge() {
  return (
    <div className="group/badge relative mx-auto mb-5 grid size-28 cursor-default place-items-center">
      <span className="absolute inset-0 rounded-full bg-rose-400/20 opacity-70 blur-xl transition-[opacity,transform,translate,scale,rotate] duration-300 ease-out group-hover/badge:opacity-100 motion-safe:group-hover/badge:scale-125" />
      <span className="absolute inset-4 rounded-2xl border border-rose-400/50 opacity-0 transition-opacity duration-300 group-hover/badge:opacity-100 motion-safe:group-hover/badge:animate-ping" />
      <div className="relative grid size-20 place-items-center rounded-2xl border-2 border-rose-400 bg-white shadow-[0_0_30px_-6px_rgb(244_63_94/0.6)] transition-transform duration-300 ease-out motion-safe:group-hover/badge:scale-105 dark:border-rose-400/80 dark:bg-navy-900">
        <ShieldAlert className="size-9 text-rose-500 dark:text-rose-400" strokeWidth={1.8} />
      </div>
    </div>
  )
}

function Result({ prediction, payload, stale, onReset, onEdit }: { prediction: Prediction; payload: Payload; stale: boolean; onReset: () => void; onEdit: () => void }) {
  const m = computeMetrics(payload, prediction)
  const ok = prediction.approved
  const risks = ok ? [] : riskIndicators(payload)
  const goods = ok ? strengths(payload) : []
  const income = Number(payload.applicant_income) + Number(payload.coapplicant_income)

  return (
    <div className="motion-safe:animate-rise">
      {/* decision header */}
      <div
        className={cn(
          'relative px-6 pb-6 pt-8 text-center',
          ok
            ? 'bg-gradient-to-b from-emerald-50 to-transparent dark:from-emerald-500/10'
            : 'bg-gradient-to-b from-rose-50 to-transparent dark:from-rose-500/10',
        )}
      >
        {stale && (
          <p className="mb-4 flex items-center justify-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
            <Info className="size-3.5" /> Inputs changed since this result. Run the analysis again to update it.
          </p>
        )}
        {ok ? <CertificateBadge /> : <RejectBadge />}
        <p className={cn('text-xs font-semibold uppercase tracking-[0.3em]', ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
          {ok ? 'Application approved' : 'Application not approved'}
        </p>
        <h2
          className={cn(
            'mt-1 text-4xl font-black tracking-tight',
            ok ? 'text-emerald-600 drop-shadow-[0_0_18px_rgb(16_185_129/0.35)] dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
          )}
        >
          {ok ? 'APPROVED' : 'REJECTED'}
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Model confidence in this decision: <span className="font-semibold text-slate-900 dark:text-white">{formatPercent(m.confidence)}</span>
        </p>
        {m.closeCall && (
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
            <TriangleAlert className="size-3.5" /> Close call: within 10 points of the threshold
          </span>
        )}
        <div className="mt-6">
          <Gauge value={m.probability} approved={ok} />
        </div>
      </div>

      {/* metrics */}
      <div className="grid grid-cols-2 gap-2.5 px-6 pb-6">
        <Stat label="Approval probability" value={formatPercent(m.probability)} hint={`Threshold ${formatPercent(prediction.threshold)}`} />
        <Stat label="Loan-to-income" value={m.loanToIncome === null ? 'n/a' : `${m.loanToIncome.toFixed(2)}×`} hint="Loan ÷ combined income" />
        <Stat label="Debt burden" value={m.debtBurden === null ? 'n/a' : `${Math.round(m.debtBurden * 100)}%`} hint="Declared debt-to-income" />
        <Stat label="Model version" value={prediction.model_version} hint="Logistic regression" />
      </div>

      {prediction.warnings.length > 0 && (
        <Block title="Reliability notes" icon={<TriangleAlert className="size-3.5 text-amber-500" />}>
          <ul className="space-y-2">
            {prediction.warnings.map((w) => (
              <li key={w.field} className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">
                <span className="font-semibold">{fieldMeta(w.field).label}:</span> {w.message}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {ok ? (
        <>
          <Block title="Loan summary" icon={<FileCheck className="size-3.5 text-emerald-500" />}>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {[
                ['Amount', formatNumber(Number(payload.loan_amount))],
                ['Term', `${payload.loan_term} months`],
                ['Purpose', String(payload.loan_purpose)],
                ['Combined income', formatNumber(income)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">{k}</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">{v}</dd>
                </div>
              ))}
            </dl>
            {goods.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {goods.map((g) => (
                  <span key={g} className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300">
                    <Sparkles className="size-3" /> {g}
                  </span>
                ))}
              </div>
            )}
          </Block>
          <Block title="Next steps" icon={<CircleCheck className="size-3.5 text-emerald-500" />}>
            <ol className="space-y-2.5">
              {APPROVED_NEXT_STEPS.map((s, i) => (
                <li key={s} className="flex gap-3 text-sm text-slate-700 dark:text-slate-300">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-100 font-mono text-[11px] font-bold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </Block>
        </>
      ) : (
        <>
          <Block title="Indicators to review" icon={<TriangleAlert className="size-3.5 text-amber-500" />}>
            {risks.length > 0 ? (
              <ul className="space-y-2">
                {risks.map((r) => (
                  <li key={r.title} className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 dark:border-amber-400/20 dark:bg-amber-400/[0.06]">
                    <div className="text-sm font-semibold text-amber-900 dark:text-amber-200">{r.title}</div>
                    <div className="mt-0.5 text-xs text-amber-800/80 dark:text-amber-200/70">{r.detail}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-400">No single input stands out; the decision reflects the combination of factors.</p>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-500">
              Based on common lending rules of thumb applied to your inputs. These are not the model's internal reasons.
            </p>
          </Block>
          <Block title="Appeal & review options" icon={<ShieldAlert className="size-3.5 text-rose-500" />}>
            <ul className="space-y-2.5">
              {REJECTED_ADVICE.map((s) => (
                <li key={s} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-rose-400" />
                  {s}
                </li>
              ))}
            </ul>
          </Block>
        </>
      )}

      <div className="flex gap-2 border-t border-slate-200/80 px-6 py-5 dark:border-slate-800">
        <button type="button" onClick={onEdit} className={cn(buttonStyles.secondary, 'flex-1 whitespace-nowrap px-3 text-sm')}>
          <PencilLine className={cn('size-4 shrink-0', nudge.pop)} /> Edit
        </button>
        <button type="button" onClick={onReset} className={cn(buttonStyles.secondary, 'flex-1 whitespace-nowrap px-3 text-sm')}>
          <RotateCcw className={cn('size-4 shrink-0', nudge.spin)} /> New application
        </button>
      </div>
    </div>
  )
}
