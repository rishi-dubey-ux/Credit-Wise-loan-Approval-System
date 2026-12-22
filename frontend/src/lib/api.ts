/** Typed client for the CreditWise FastAPI backend. */

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '')

// Generous enough to ride out a Render free-tier cold start (the service sleeps when idle).
const TIMEOUT_MS = 60_000

export interface NumericSpec {
  type: 'integer' | 'number'
  min: number
  max: number
  exclusive_min: boolean
  description: string
  training_range: { min: number; max: number } | null
}

export interface Schema {
  enums: Record<string, string[]>
  numeric: Record<string, NumericSpec>
}

export interface Health {
  status: 'ok' | 'unavailable'
  model_loaded: boolean
  model_version: string | null
}

export interface ApiFieldError {
  field: string
  message: string
}

export interface Prediction {
  approved: boolean
  decision: 'Approved' | 'Rejected'
  probability: number
  threshold: number
  model_version: string
  warnings: ApiFieldError[]
}

export type Payload = Record<string, string | number>

/** Every failure the client can surface. `kind: 'network'` means the API could not be reached at all. */
export class ApiError extends Error {
  readonly kind: 'network' | 'http'
  readonly status: number
  readonly code: string
  readonly fields: ApiFieldError[]

  constructor(opts: { kind: 'network' | 'http'; status?: number; code?: string; message: string; fields?: ApiFieldError[] }) {
    super(opts.message)
    this.name = 'ApiError'
    this.kind = opts.kind
    this.status = opts.status ?? 0
    this.code = opts.code ?? (opts.kind === 'network' ? 'NETWORK_ERROR' : 'HTTP_ERROR')
    this.fields = opts.fields ?? []
  }
}

function isErrorBody(body: unknown): body is { error: { code: string; message: string; fields?: ApiFieldError[] } } {
  if (typeof body !== 'object' || body === null || !('error' in body)) return false
  const err = (body as { error: unknown }).error
  return typeof err === 'object' && err !== null && 'code' in err && 'message' in err
}

async function request(path: string, init: RequestInit = {}): Promise<{ res: Response; body: unknown }> {
  let res: Response
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
      signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === 'TimeoutError'
    throw new ApiError({
      kind: 'network',
      message: timedOut
        ? 'The CreditWise API took too long to respond.'
        : `Can't reach the CreditWise API at ${API_BASE_URL}. Is the backend running?`,
    })
  }
  const body: unknown = await res.json().catch(() => null)
  return { res, body }
}

function httpError(res: Response, body: unknown): ApiError {
  if (isErrorBody(body)) {
    return new ApiError({ kind: 'http', status: res.status, code: body.error.code, message: body.error.message, fields: body.error.fields })
  }
  return new ApiError({ kind: 'http', status: res.status, message: `Unexpected response from the API (HTTP ${res.status}).` })
}

export async function fetchHealth(signal?: AbortSignal): Promise<Health> {
  const { res, body } = await request('/api/v1/health', { signal })
  // 503 still carries a Health body ("model not loaded"), which is useful to show.
  if ((res.ok || res.status === 503) && typeof body === 'object' && body !== null && 'model_loaded' in body) {
    return body as Health
  }
  throw httpError(res, body)
}

export async function fetchSchema(signal?: AbortSignal): Promise<Schema> {
  const { res, body } = await request('/api/v1/schema', { signal })
  if (res.ok && typeof body === 'object' && body !== null && 'enums' in body && 'numeric' in body) {
    return body as Schema
  }
  throw httpError(res, body)
}

export async function predict(payload: Payload): Promise<Prediction> {
  const { res, body } = await request('/api/v1/predict', { method: 'POST', body: JSON.stringify(payload) })
  if (res.ok && typeof body === 'object' && body !== null && 'approved' in body) {
    return body as Prediction
  }
  throw httpError(res, body)
}
