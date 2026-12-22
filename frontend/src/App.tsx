import { CircleAlert, LoaderCircle, ServerCog, Zap } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Backdrop } from './components/Backdrop'
import { Field } from './components/FormFields'
import { Header, type HealthState } from './components/Header'
import { ResultPanel, type Phase } from './components/ResultPanel'
import { FormSection, Hero, LoadingState, OfflineState, PresetBar } from './components/Sections'
import { buttonStyles, nudge } from './components/styles'
import { Card } from './components/ui'
import { ApiError, fetchHealth, fetchSchema, predict, type Schema } from './lib/api'
import { cn } from './lib/cn'
import {
  buildSections, emptyValues, presetValues, toPayload, trainingRangeNotice, validateAll,
  type FormErrors, type FormValues,
} from './lib/form'
import { useTheme } from './lib/theme'

type SchemaLoad = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; schema: Schema }

const HEALTH_POLL_MS = 30_000
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Fetch helpers that resolve to the next UI state and never throw. */
async function readHealth(): Promise<HealthState> {
  try {
    const h = await fetchHealth()
    return h.model_loaded ? { status: 'online', modelVersion: h.model_version } : { status: 'degraded' }
  } catch {
    return { status: 'offline' }
  }
}

async function readSchema(): Promise<SchemaLoad> {
  try {
    return { status: 'ready', schema: await fetchSchema() }
  } catch (err) {
    return { status: 'error', message: err instanceof ApiError ? err.message : 'Unexpected error while loading the form.' }
  }
}

function focusField(name: string) {
  const el = document.querySelector<HTMLElement>(`#f-${CSS.escape(name)}, input[name="${CSS.escape(name)}"]`)
  if (!el) return
  el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' })
  el.focus({ preventScroll: true })
}

export default function App() {
  const [theme, toggleTheme] = useTheme()
  const [health, setHealth] = useState<HealthState>({ status: 'checking' })
  const [load, setLoad] = useState<SchemaLoad>({ status: 'loading' })
  const [values, setValues] = useState<FormValues>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [submitted, setSubmitted] = useState(false)
  const [serverErrors, setServerErrors] = useState<FormErrors>({})
  const [formMessage, setFormMessage] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const resultRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const schema = load.status === 'ready' ? load.schema : null

  // ------------------------------------------------------------ backend connectivity
  const applySchema = useCallback((next: SchemaLoad) => {
    if (next.status === 'ready') setValues((prev) => ({ ...emptyValues(next.schema), ...prev }))
    setLoad(next)
  }, [])

  const retryConnection = useCallback(async () => {
    setHealth({ status: 'checking' })
    const [h, s] = await Promise.all([readHealth(), readSchema()])
    setHealth(h)
    applySchema(s)
  }, [applySchema])

  useEffect(() => {
    let active = true
    const poll = () => readHealth().then((h) => active && setHealth(h))
    poll()
    readSchema().then((s) => active && applySchema(s))
    const id = window.setInterval(poll, HEALTH_POLL_MS)
    return () => {
      active = false
      window.clearInterval(id)
    }
  }, [applySchema])

  // ------------------------------------------------------------ form state
  const sections = useMemo(() => (schema ? buildSections(schema) : []), [schema])
  const fieldOrder = useMemo(() => sections.flatMap((s) => s.fields), [sections])
  const clientErrors = useMemo(() => (schema ? validateAll(schema, values) : {}), [schema, values])

  const visibleError = (name: string): string | null =>
    serverErrors[name] ?? ((touched[name] || submitted) && clientErrors[name] ? clientErrors[name] : null)

  const resetFormState = () => {
    setTouched({})
    setSubmitted(false)
    setServerErrors({})
    setFormMessage(null)
  }

  const onChange = (name: string, value: string) => {
    setValues((v) => ({ ...v, [name]: value }))
    if (serverErrors[name]) setServerErrors(({ [name]: _removed, ...rest }) => rest)
  }
  const onBlur = (name: string) => setTouched((t) => (t[name] ? t : { ...t, [name]: true }))

  const applyPreset = (kind: 'low' | 'high') => {
    if (!schema) return
    setValues(presetValues(schema, kind))
    resetFormState()
  }

  const clearForm = () => {
    if (!schema) return
    setValues(emptyValues(schema))
    resetFormState()
    setPhase({ kind: 'idle' })
  }

  // ------------------------------------------------------------ analysis
  const runAnalysis = async () => {
    if (!schema || phase.kind === 'analyzing') return
    setSubmitted(true)
    setFormMessage(null)

    const errors = validateAll(schema, values)
    const invalid = fieldOrder.filter((f) => errors[f])
    if (invalid.length) {
      setFormMessage(`${invalid.length} field${invalid.length === 1 ? ' needs' : 's need'} attention before the analysis can run.`)
      focusField(invalid[0])
      return
    }

    const payload = toPayload(schema, values)
    setPhase({ kind: 'analyzing', modelVersion: health.status === 'online' ? health.modelVersion : null })
    if (window.innerWidth < 1024) resultRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })

    // Let the analysis animation play out even when the API answers instantly.
    const minDuration = sleep(prefersReducedMotion() ? 250 : 1800)
    try {
      const prediction = await predict(payload)
      await minDuration
      setPhase({ kind: 'result', prediction, payload, stale: false })
      setHealth({ status: 'online', modelVersion: prediction.model_version })
    } catch (err) {
      await minDuration
      if (err instanceof ApiError && err.status === 422) {
        // Backend rejected fields the client accepted: show them inline.
        setServerErrors(Object.fromEntries(err.fields.map((f) => [f.field, f.message])))
        setFormMessage(err.message)
        setPhase({ kind: 'idle' })
        const first = err.fields.find((f) => fieldOrder.includes(f.field))
        if (first) focusField(first.field)
        return
      }
      if (err instanceof ApiError && err.kind === 'network') setHealth({ status: 'offline' })
      if (err instanceof ApiError && err.code === 'MODEL_NOT_LOADED') setHealth({ status: 'degraded' })
      setPhase({
        kind: 'error',
        message: err instanceof ApiError ? err.message : 'Something went wrong. Please try again.',
        offline: err instanceof ApiError && err.kind === 'network',
      })
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void runAnalysis()
  }

  const editApplication = () => {
    formRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
    if (fieldOrder[0]) window.setTimeout(() => focusField(fieldOrder[0]), prefersReducedMotion() ? 0 : 400)
  }

  // A result goes stale once the inputs no longer match what was scored.
  const displayedPhase: Phase =
    phase.kind === 'result' && schema
      ? { ...phase, stale: JSON.stringify(toPayload(schema, values)) !== JSON.stringify(phase.payload) }
      : phase

  const analyzing = phase.kind === 'analyzing'
  const fieldCount = fieldOrder.length

  return (
    <>
      <Backdrop />
      <Header health={health} theme={theme} onToggleTheme={toggleTheme} />

      <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <Hero />

        {load.status === 'loading' && <LoadingState />}
        {load.status === 'error' && <OfflineState message={load.message} onRetry={retryConnection} />}

        {schema && (
          <>
            <PresetBar onPreset={applyPreset} onClear={clearForm} disabled={analyzing} />

            {health.status === 'degraded' && (
              <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
                <ServerCog className="mt-0.5 size-4 shrink-0" />
                <span>
                  The API is running but no model is loaded. Run <code className="font-mono font-semibold">python train.py</code> in the repository
                  root, then restart the backend.
                </span>
              </div>
            )}

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
              <form ref={formRef} noValidate onSubmit={onSubmit} className="scroll-mt-24 space-y-6" aria-label="Loan application">
                {sections.map((section, i) => (
                  <FormSection
                    key={section.id}
                    section={section}
                    index={i}
                    errorCount={section.fields.filter((f) => visibleError(f)).length}
                  >
                    {section.fields.map((name) => (
                      <Field
                        key={name}
                        schema={schema}
                        name={name}
                        value={values[name] ?? ''}
                        error={visibleError(name)}
                        notice={trainingRangeNotice(schema, name, values[name])}
                        onChange={onChange}
                        onBlur={onBlur}
                      />
                    ))}
                  </FormSection>
                ))}

                <Card interactive className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="flex-1 text-sm">
                    {formMessage ? (
                      <p role="alert" className="flex items-start gap-2 font-medium text-rose-600 dark:text-rose-400">
                        <CircleAlert className="mt-0.5 size-4 shrink-0" /> {formMessage}
                      </p>
                    ) : (
                      <p className="text-slate-500 dark:text-slate-400">
                        All {fieldCount} fields are required and checked against the live API schema.
                      </p>
                    )}
                  </div>
                  <button type="submit" disabled={analyzing} className={cn(buttonStyles.primary, 'sm:min-w-52')}>
                    {analyzing ? <LoaderCircle className="size-5 animate-spin" /> : <Zap className={cn('size-5', nudge.pop)} />}
                    {analyzing ? 'Analysing…' : 'Run risk analysis'}
                  </button>
                </Card>
              </form>

              <div ref={resultRef} className="scroll-mt-24 lg:sticky lg:top-24">
                <ResultPanel phase={displayedPhase} onReset={clearForm} onEdit={editApplication} onRetry={() => void runAnalysis()} />
              </div>
            </div>
          </>
        )}

        <footer className="mt-16 border-t border-slate-200/80 pt-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-500">
          CreditWise predictions come from a statistical model and are for decision support only. Final lending decisions require human review.
        </footer>
      </main>
    </>
  )
}
