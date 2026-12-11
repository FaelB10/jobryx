/**
 * REST client for the Jobryx backend.
 *
 * All HTTP calls go through `request<T>()` (JSON) or `requestForm<T>()`
 * (multipart, used for CV upload). They both:
 *   - prefix the path with `/api/v1`
 *   - throw `ApiError` on non-2xx responses
 *
 * `ApiError` carries the HTTP status and, for 400s with a `detail` array,
 * a list of `{ field, message }` field errors. Pages and components catch
 * it like this:
 *
 *   try {
 *     await apiClient.register(data)
 *   } catch (err) {
 *     if (err instanceof ApiError && err.fieldErrors.length > 0) {
 *       // show err.fieldErrors on each input
 *     } else {
 *       // show err.message as a global error banner
 *     }
 *   }
 *
 * The JWT is read from localStorage by `authHeader()`. Calls that need
 * auth pass `{ headers: authHeader() }`.
 */
import type { LoginCredentials, RegisterCredentials, TokenResponse, User } from '../types/auth'
import type { Resume } from '../types/cv'

const BASE = '/api/v1'

export interface FieldError {
  field: string
  message: string
}

export class ApiError extends Error {
  status: number
  fieldErrors: FieldError[]

  constructor(message: string, status: number, fieldErrors: FieldError[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export interface Offer {
  id: string
  title: string
  company: string
  description: string
  location: string
  work_mode: string
  contract: 'CDI' | 'STAGE' | 'ALTERNANCE' | 'FREELANCE'
  salary: string | null
  tags: string[]
  score: number
  is_active: boolean
  source: string | null
  source_url: string | null
  posted_at: string
  created_at: string
  match_score?: number
}

export interface JobsResponse {
  jobs: Offer[]
  total: number
  page: number
  limit: number
}

export interface ChatResponse {
  reply: string
  offers: Offer[]
}

export interface IngestionResult {
  offersFetched: number
  offersCreated: number
  offersSkipped: number
  durationMs: number
  error?: string
}

function authHeader(): Record<string, string> {
  const token = localStorage.getItem('token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function requestForm<T>(path: string, form: FormData): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    body:    form,
    headers: { ...authHeader() }, // no Content-Type — let the browser set the boundary
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: `Réponse non-JSON (HTTP ${res.status})` }))
    throw new ApiError(body.detail ?? body.error ?? 'La requête a échoué', res.status)
  }
  return res.json()
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: `Réponse non-JSON (HTTP ${res.status})` }))
    if (Array.isArray(body.detail)) {
      throw new ApiError('Validation échouée', res.status, body.detail as FieldError[])
    }
    throw new ApiError(body.detail ?? body.error ?? 'La requête a échoué', res.status)
  }
  return res.json()
}

export const apiClient = {
  register: (data: RegisterCredentials) =>
    request<{ user: User }>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),

  login: (data: LoginCredentials) =>
    request<TokenResponse>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),

  getMe: async (token: string): Promise<User> => {
    const data = await request<{ user: User }>('/auth/me', { headers: { Authorization: `Bearer ${token}` } })
    return data.user
  },

  getJobs: (params?: { contract?: string; q?: string; page?: number }) => {
    const qs = new URLSearchParams()
    if (params?.contract && params.contract !== 'Tous') qs.set('contract', params.contract)
    if (params?.q) qs.set('q', params.q)
    if (params?.page) qs.set('page', String(params.page))
    const query = qs.toString() ? `?${qs}` : ''
    return request<JobsResponse>(`/jobs${query}`, { headers: authHeader() })
  },

  getJob: async (id: string): Promise<Offer> => {
    const data = await request<{ job: Offer }>(`/jobs/${id}`, { headers: authHeader() })
    return data.job
  },

  chat: (message: string) =>
    request<ChatResponse>('/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
      headers: authHeader(),
    }),

  uploadCV: (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return requestForm<Resume>('/cv', fd)
  },

  getCV: () =>
    request<Resume>('/cv', { headers: authHeader() }),

  deleteCV: async (): Promise<void> => {
    const res = await fetch(`${BASE}/cv`, { method: 'DELETE', headers: authHeader() })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new ApiError(body.detail ?? 'Suppression échouée', res.status)
    }
  },

  // ─── Admin ──────────────────────────────────────────────────────────────
  getAdminUsers: () =>
    request<{ users: User[]; total: number }>('/admin/users', { headers: authHeader() }),

  updateAdminUser: (id: string, data: { role?: 'USER' | 'ADMIN'; is_active?: boolean }) =>
    request<{ user: User }>(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      headers: authHeader(),
    }),

  deleteAdminUser: async (id: string): Promise<void> => {
    const res = await fetch(`${BASE}/admin/users/${id}`, { method: 'DELETE', headers: authHeader() })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new ApiError(body.detail ?? 'Suppression échouée', res.status)
    }
  },

  getAdminOffers: () =>
    request<{ offers: Offer[]; total: number }>('/admin/offers', { headers: authHeader() }),

  updateAdminOffer: (id: string, data: { is_active?: boolean; score?: number }) =>
    request<{ offer: Offer }>(`/admin/offers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      headers: authHeader(),
    }),

  deleteAdminOffer: async (id: string): Promise<void> => {
    const res = await fetch(`${BASE}/admin/offers/${id}`, { method: 'DELETE', headers: authHeader() })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new ApiError(body.detail ?? 'Suppression échouée', res.status)
    }
  },

  runIngestion: () =>
    request<{ message: string; result: IngestionResult }>('/admin/ingest', {
      method: 'POST',
      headers: authHeader(),
    }),
}
