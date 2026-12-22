/**
 * Derived metrics and plain-language guidance for the decision panel.
 *
 * IMPORTANT: the API returns a decision and a probability, not an explanation.
 * The indicators here are transparent rule-of-thumb checks on the applicant's
 * own inputs. The UI labels them as such and never presents them as the
 * model's internal reasoning.
 */
import type { Payload, Prediction } from './api'

export interface Metrics {
  probability: number
  /** Model confidence in the decision it made: p if approved, 1 - p if rejected. */
  confidence: number
  /** Loan amount divided by combined income; null if income is 0. */
  loanToIncome: number | null
  /** Declared debt-to-income ratio (0..1). */
  debtBurden: number | null
  closeCall: boolean
}

const num = (p: Payload, k: string): number | null => (typeof p[k] === 'number' && Number.isFinite(p[k]) ? (p[k] as number) : null)

export function computeMetrics(payload: Payload, prediction: Prediction): Metrics {
  const income = (num(payload, 'applicant_income') ?? 0) + (num(payload, 'coapplicant_income') ?? 0)
  const loan = num(payload, 'loan_amount')
  return {
    probability: prediction.probability,
    confidence: prediction.approved ? prediction.probability : 1 - prediction.probability,
    loanToIncome: loan !== null && income > 0 ? loan / income : null,
    debtBurden: num(payload, 'dti_ratio'),
    closeCall: Math.abs(prediction.probability - prediction.threshold) < 0.1,
  }
}

export interface Indicator {
  title: string
  detail: string
}

/** Weak spots in the application, by common lending rules of thumb. */
export function riskIndicators(payload: Payload): Indicator[] {
  const out: Indicator[] = []
  const credit = num(payload, 'credit_score')
  const dti = num(payload, 'dti_ratio')
  const loans = num(payload, 'existing_loans')
  const savings = num(payload, 'savings')
  const collateral = num(payload, 'collateral_value')
  const loan = num(payload, 'loan_amount')
  const income = (num(payload, 'applicant_income') ?? 0) + (num(payload, 'coapplicant_income') ?? 0)

  if (credit !== null && credit < 650) {
    out.push({ title: 'Low credit score', detail: `A score of ${credit} is below the 650 level many lenders look for. Credit score has the strongest link to approval in the training data.` })
  }
  if (dti !== null && dti > 0.4) {
    out.push({ title: 'High debt-to-income', detail: `${Math.round(dti * 100)}% of income already goes to debt; 40% or less is generally preferred.` })
  }
  if (loans !== null && loans >= 3) {
    out.push({ title: 'Several existing loans', detail: `${loans} loans already open increases repayment risk.` })
  }
  if (payload.employment_status === 'Unemployed') {
    out.push({ title: 'No current employment', detail: 'Without employment income, repayment capacity is harder to demonstrate.' })
  }
  if (loan !== null && income > 0 && loan / income > 3) {
    out.push({ title: 'Large loan relative to income', detail: `The loan is ${(loan / income).toFixed(1)}× combined income.` })
  }
  if (loan !== null && collateral !== null && collateral < loan * 0.25) {
    out.push({ title: 'Limited collateral', detail: 'Collateral covers less than a quarter of the requested amount.' })
  }
  if (savings !== null && savings < 1000) {
    out.push({ title: 'Low savings buffer', detail: 'Little savings to fall back on if income is disrupted.' })
  }
  return out
}

/** Strong points in the application, by the same rules of thumb. */
export function strengths(payload: Payload): string[] {
  const out: string[] = []
  const credit = num(payload, 'credit_score')
  const dti = num(payload, 'dti_ratio')
  const loans = num(payload, 'existing_loans')
  const collateral = num(payload, 'collateral_value')
  const loan = num(payload, 'loan_amount')
  if (credit !== null && credit >= 720) out.push('Strong credit score')
  if (dti !== null && dti <= 0.3) out.push('Healthy debt-to-income')
  if (loans === 0) out.push('No existing loans')
  if (loan !== null && collateral !== null && collateral >= loan) out.push('Fully collateralised')
  if (payload.employment_status === 'Salaried') out.push('Salaried income')
  return out
}

export const APPROVED_NEXT_STEPS = [
  'Verify identity and income documents with a loan officer.',
  'Review the final offer: rate, fees and repayment schedule.',
  'Sign the agreement; funds are released after final checks.',
]

export const REJECTED_ADVICE = [
  'Request a manual review: a loan officer can consider context the model cannot.',
  'Lower the requested amount or extend the term to reduce repayment pressure.',
  'Add a co-applicant or collateral to strengthen the application.',
  'Pay down existing debt and improve your credit score, then reapply.',
]

export function formatPercent(p: number): string {
  if (p < 0.001) return '<0.1%'
  if (p > 0.999) return '>99.9%'
  return `${(p * 100).toFixed(1)}%`
}
