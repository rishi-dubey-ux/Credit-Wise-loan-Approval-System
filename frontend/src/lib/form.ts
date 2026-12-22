/**
 * Form model driven by GET /api/v1/schema.
 *
 * The schema decides WHICH fields exist, their types, bounds and options.
 * This file only adds presentation (labels, icons, grouping). Any field the
 * backend adds later and that is not listed here still renders, in an
 * "Additional details" section, so the form never silently drops a field.
 */
import type { LucideIcon } from 'lucide-react'
import {
  Banknote, Briefcase, Building2, CalendarClock, CreditCard, GraduationCap, Hash, Heart,
  Landmark, ListChecks, MapPin, Percent, PiggyBank, Scale, Target, User, Users, Wallet,
} from 'lucide-react'
import type { Payload, Schema } from './api'

export type FormValues = Record<string, string>
export type FormErrors = Record<string, string>

export interface FieldMeta {
  label: string
  icon: LucideIcon
  unit?: string
  placeholder?: string
  help?: string
}

export const FIELD_META: Record<string, FieldMeta> = {
  gender: { label: 'Gender', icon: User },
  marital_status: { label: 'Marital status', icon: Heart },
  dependents: { label: 'Dependents', icon: Users, placeholder: 'e.g. 1' },
  age: { label: 'Age', icon: CalendarClock, unit: 'yrs', placeholder: 'e.g. 35' },
  education_level: { label: 'Education', icon: GraduationCap },
  employment_status: { label: 'Employment status', icon: Briefcase },
  employer_category: { label: 'Employer category', icon: Building2 },
  applicant_income: { label: 'Applicant income', icon: Wallet, placeholder: 'e.g. 18000' },
  coapplicant_income: { label: 'Co-applicant income', icon: Users, placeholder: '0 if none' },
  savings: { label: 'Savings', icon: PiggyBank, placeholder: 'e.g. 15000' },
  collateral_value: { label: 'Collateral value', icon: Landmark, placeholder: '0 if none' },
  loan_amount: { label: 'Loan amount', icon: Banknote, placeholder: 'e.g. 10000' },
  loan_term: { label: 'Loan term', icon: CalendarClock, unit: 'months', placeholder: 'e.g. 60' },
  loan_purpose: { label: 'Loan purpose', icon: Target },
  credit_score: { label: 'Credit score', icon: CreditCard, placeholder: 'e.g. 720' },
  existing_loans: { label: 'Existing loans', icon: ListChecks, placeholder: 'e.g. 0' },
  dti_ratio: { label: 'Debt-to-income ratio', icon: Percent, placeholder: 'e.g. 0.25', help: 'As a fraction: 0.25 = 25%.' },
  property_area: { label: 'Property area', icon: MapPin },
}

export interface SectionDef {
  id: string
  title: string
  subtitle: string
  icon: LucideIcon
  fields: string[]
}

const SECTION_DEFS: SectionDef[] = [
  {
    id: 'applicant', title: 'Applicant Information', subtitle: 'Who is applying', icon: User,
    fields: ['gender', 'marital_status', 'education_level', 'dependents', 'age', 'employment_status', 'employer_category'],
  },
  {
    id: 'financials', title: 'Financials', subtitle: 'Income and assets', icon: Wallet,
    fields: ['applicant_income', 'coapplicant_income', 'savings', 'collateral_value'],
  },
  {
    id: 'loan', title: 'Loan Details', subtitle: 'What is being requested', icon: Banknote,
    fields: ['loan_amount', 'loan_term', 'loan_purpose'],
  },
  {
    id: 'credit', title: 'Credit & History', subtitle: 'Credit profile and obligations', icon: Scale,
    fields: ['credit_score', 'existing_loans', 'dti_ratio', 'property_area'],
  },
]

export function schemaFields(schema: Schema): string[] {
  return [...Object.keys(schema.numeric), ...Object.keys(schema.enums)]
}

/** Sections containing only fields the backend actually accepts, plus a catch-all for unknown new ones. */
export function buildSections(schema: Schema): SectionDef[] {
  const available = new Set(schemaFields(schema))
  const placed = new Set<string>()
  const sections = SECTION_DEFS.map((s) => {
    const fields = s.fields.filter((f) => available.has(f))
    fields.forEach((f) => placed.add(f))
    return { ...s, fields }
  }).filter((s) => s.fields.length > 0)
  const rest = [...available].filter((f) => !placed.has(f))
  if (rest.length) sections.push({ id: 'other', title: 'Additional details', subtitle: 'Other inputs the model uses', icon: Hash, fields: rest })
  return sections
}

export function fieldMeta(name: string): FieldMeta {
  return FIELD_META[name] ?? { label: humanize(name), icon: Hash }
}

export function humanize(name: string): string {
  const s = name.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// ---------------------------------------------------------------- number helpers
const plain = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

export function formatNumber(n: number): string {
  return Math.abs(n) >= 1_000_000 ? compact.format(n) : plain.format(n)
}

/** Accepts "18000", "18,000", "0.25", ".25". Returns null if not a plain decimal number. */
export function parseNumber(raw: string): number | null {
  const s = raw.replace(/[,\s_]/g, '')
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

// ---------------------------------------------------------------- validation (mirrors the backend's messages)
export function validateField(schema: Schema, name: string, raw: string | undefined): string | null {
  const value = (raw ?? '').trim()
  const options = schema.enums[name]
  if (options) {
    if (!value) return 'Field is required.'
    return options.includes(value) ? null : `Must be one of: ${options.join(', ')}.`
  }
  const spec = schema.numeric[name]
  if (!spec) return null
  if (!value) return 'Field is required.'
  const n = parseNumber(value)
  if (n === null) return spec.type === 'integer' ? 'Must be a whole number.' : 'Must be a number.'
  if (spec.type === 'integer' && !Number.isInteger(n)) return 'Must be a whole number.'
  if (spec.exclusive_min ? n <= spec.min : n < spec.min) return `Must be ${spec.exclusive_min ? '>' : '>='} ${formatNumber(spec.min)}.`
  if (n > spec.max) return `Must be <= ${formatNumber(spec.max)}.`
  return null
}

export function validateAll(schema: Schema, values: FormValues): FormErrors {
  const errors: FormErrors = {}
  for (const name of schemaFields(schema)) {
    const err = validateField(schema, name, values[name])
    if (err) errors[name] = err
  }
  return errors
}

/** Soft notice for valid values outside what the model saw in training. */
export function trainingRangeNotice(schema: Schema, name: string, raw: string | undefined): string | null {
  const spec = schema.numeric[name]
  const range = spec?.training_range
  if (!range || !raw?.trim()) return null
  const n = parseNumber(raw)
  if (n === null || validateField(schema, name, raw)) return null
  if (n >= range.min && n <= range.max) return null
  return `Outside the typical range (${formatNumber(range.min)} to ${formatNumber(range.max)}), so the prediction is less reliable.`
}

export function boundsHelp(schema: Schema, name: string): string | null {
  const spec = schema.numeric[name]
  if (!spec) return null
  const lo = `${spec.exclusive_min ? 'above ' : ''}${formatNumber(spec.min)}`
  const parts = [`Accepted ${lo} to ${formatNumber(spec.max)}${spec.type === 'integer' ? ', whole numbers' : ''}`]
  if (spec.training_range) parts.push(`typical ${formatNumber(spec.training_range.min)} to ${formatNumber(spec.training_range.max)}`)
  return parts.join(' · ')
}

export function toPayload(schema: Schema, values: FormValues): Payload {
  const payload: Payload = {}
  for (const name of Object.keys(schema.numeric)) payload[name] = parseNumber(values[name] ?? '') ?? NaN
  for (const name of Object.keys(schema.enums)) payload[name] = (values[name] ?? '').trim()
  return payload
}

export function emptyValues(schema: Schema): FormValues {
  return Object.fromEntries(schemaFields(schema).map((f) => [f, '']))
}

// ---------------------------------------------------------------- demo presets
type Preset = Record<string, string | number>

const LOW_RISK: Preset = {
  applicant_income: 18000, coapplicant_income: 6000, age: 35, dependents: 1, credit_score: 790,
  existing_loans: 0, dti_ratio: 0.15, savings: 15000, collateral_value: 40000, loan_amount: 10000,
  loan_term: 60, employment_status: 'Salaried', marital_status: 'Married', loan_purpose: 'Home',
  property_area: 'Urban', education_level: 'Graduate', gender: 'Male', employer_category: 'MNC',
}

const HIGH_RISK: Preset = {
  ...LOW_RISK,
  applicant_income: 2500, coapplicant_income: 500, credit_score: 560, existing_loans: 4, dti_ratio: 0.55,
  savings: 200, collateral_value: 1000, loan_amount: 38000, employment_status: 'Unemployed',
  employer_category: 'Unemployed', gender: 'Female',
}

/** Fill only fields the schema knows, and only with values the schema allows. */
export function presetValues(schema: Schema, kind: 'low' | 'high'): FormValues {
  const preset = kind === 'low' ? LOW_RISK : HIGH_RISK
  const values = emptyValues(schema)
  for (const name of Object.keys(values)) {
    const v = preset[name]
    if (v === undefined) continue
    const options = schema.enums[name]
    if (options && !options.includes(String(v))) continue
    values[name] = String(v)
  }
  return values
}
