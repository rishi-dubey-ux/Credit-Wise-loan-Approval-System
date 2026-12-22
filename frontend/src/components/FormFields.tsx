import { ChevronDown, CircleAlert, Info } from 'lucide-react'
import type { Schema } from '../lib/api'
import { cn } from '../lib/cn'
import { boundsHelp, fieldMeta, type FieldMeta } from '../lib/form'

interface FieldProps {
  schema: Schema
  name: string
  value: string
  error: string | null
  notice: string | null
  onChange: (name: string, value: string) => void
  onBlur: (name: string) => void
}

const controlBase =
  'w-full rounded-xl border bg-white/90 text-sm text-slate-900 shadow-sm transition-[border-color,box-shadow,background-color] duration-200 ease-out placeholder:text-slate-400 ' +
  'focus:outline-none focus:ring-4 dark:bg-navy-950/60 dark:text-slate-100 dark:placeholder:text-slate-500'

const controlState = (error: boolean) =>
  error
    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-500/60'
    : 'border-slate-200 hover:border-emerald-300 hover:shadow-[0_0_0_3px_rgb(16_185_129/0.07)] focus:border-emerald-500 focus:ring-emerald-500/15 ' +
      'dark:border-slate-700/80 dark:hover:border-emerald-500/45 dark:hover:shadow-[0_0_16px_-6px_rgb(16_185_129/0.55)] ' +
      'dark:focus:border-emerald-400 dark:focus:ring-emerald-400/15 dark:focus:shadow-[0_0_22px_-6px_rgb(16_185_129/0.7)]'

const fieldIcon =
  'pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400 transition-colors duration-200 ' +
  'group-hover/field:text-emerald-500 group-focus-within/field:text-emerald-600 dark:text-emerald-400/60 ' +
  'dark:group-hover/field:text-emerald-300 dark:group-focus-within/field:text-emerald-300'

function Label({ id, meta }: { id: string; meta: FieldMeta }) {
  return (
    <label htmlFor={id} className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
      {meta.label}
    </label>
  )
}

function Feedback({ id, error, notice, help }: { id: string; error: string | null; notice: string | null; help: string | null }) {
  if (error) {
    return (
      <p id={id} className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
        <CircleAlert className="mt-px size-3.5 shrink-0" />
        {error}
      </p>
    )
  }
  if (notice) {
    return (
      <p id={id} className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300/90">
        <Info className="mt-px size-3.5 shrink-0" />
        {notice}
      </p>
    )
  }
  if (!help) return null
  return (
    <p id={id} className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
      {help}
    </p>
  )
}

export function NumberField({ schema, name, value, error, notice, onChange, onBlur }: FieldProps) {
  const meta = fieldMeta(name)
  const spec = schema.numeric[name]
  const id = `f-${name}`
  const Icon = meta.icon
  const help = [meta.help, boundsHelp(schema, name)].filter(Boolean).join(' ') || null
  return (
    <div>
      <Label id={id} meta={meta} />
      <div className="group/field relative">
        <Icon className={fieldIcon} />
        <input
          id={id}
          name={name}
          type="text"
          inputMode={spec.type === 'integer' ? 'numeric' : 'decimal'}
          autoComplete="off"
          value={value}
          placeholder={meta.placeholder}
          onChange={(e) => onChange(name, e.target.value)}
          onBlur={() => onBlur(name)}
          aria-invalid={!!error}
          aria-describedby={`${id}-fb`}
          className={cn(controlBase, controlState(!!error), 'py-2.5 pl-10 font-mono tabular-nums', meta.unit ? 'pr-16' : 'pr-3')}
        />
        {meta.unit && (
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400 dark:text-slate-500">{meta.unit}</span>
        )}
      </div>
      <Feedback id={`${id}-fb`} error={error} notice={notice} help={help} />
    </div>
  )
}

export function EnumField({ schema, name, value, error, onChange, onBlur }: FieldProps) {
  const meta = fieldMeta(name)
  const options = schema.enums[name]
  const id = `f-${name}`
  const Icon = meta.icon

  // Up to 3 options: segmented radio group. Otherwise a select.
  if (options.length <= 3) {
    return (
      <fieldset aria-describedby={`${id}-fb`}>
        <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{meta.label}</legend>
        <div
          className={cn(
            'grid gap-1 rounded-xl border p-1 transition-[border-color,box-shadow] duration-200 ease-out',
            error
              ? 'border-rose-400 dark:border-rose-500/60'
              : 'border-slate-200 hover:border-emerald-300 dark:border-slate-700/80 dark:hover:border-emerald-500/45 dark:hover:shadow-[0_0_16px_-6px_rgb(16_185_129/0.55)]',
            'bg-slate-100/70 dark:bg-navy-950/60',
          )}
          style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
        >
          {options.map((opt) => {
            const checked = value === opt
            return (
              <label
                key={opt}
                className={cn(
                  'relative cursor-pointer rounded-lg px-2 py-2 text-center text-sm font-medium transition-all duration-200',
                  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-500',
                  checked
                    ? 'bg-white text-emerald-700 shadow-sm ring-1 ring-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:shadow-[0_0_16px_-4px_rgb(16_185_129/0.6)] dark:ring-emerald-400/40'
                    : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-emerald-500/[0.07] dark:hover:text-slate-100',
                )}
              >
                <input
                  type="radio"
                  name={name}
                  value={opt}
                  checked={checked}
                  onChange={() => onChange(name, opt)}
                  onBlur={() => onBlur(name)}
                  aria-invalid={!!error}
                  className="sr-only"
                />
                {opt}
              </label>
            )
          })}
        </div>
        <Feedback id={`${id}-fb`} error={error} notice={null} help={null} />
      </fieldset>
    )
  }

  return (
    <div>
      <Label id={id} meta={meta} />
      <div className="group/field relative">
        <Icon className={fieldIcon} />
        <select
          id={id}
          name={name}
          value={value}
          onChange={(e) => onChange(name, e.target.value)}
          onBlur={() => onBlur(name)}
          aria-invalid={!!error}
          aria-describedby={`${id}-fb`}
          className={cn(controlBase, controlState(!!error), 'appearance-none py-2.5 pl-10 pr-10', !value && 'text-slate-400 dark:text-slate-500')}
        >
          <option value="" disabled>
            Select…
          </option>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      </div>
      <Feedback id={`${id}-fb`} error={error} notice={null} help={null} />
    </div>
  )
}

export function Field(props: FieldProps) {
  return props.schema.enums[props.name] ? <EnumField {...props} /> : <NumberField {...props} />
}
