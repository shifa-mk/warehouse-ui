declare const __API__: string
export const API_BASE = __API__.replace(/\/+$/, '')

export type Role = 'admin' | 'auditor' | 'technician'
export interface User { id: number; username: string; role: Role; is_active: boolean }
export interface Pallet {
  id: number; pallet_number: string; barcode: string; product_name: string; quantity: number
  status: string; location: string; loaded_at: string; loaded_by: string | null
}
export interface Loc {
  code: string; column: string; row: number; is_transfer_point: boolean
  state: 'free' | 'occupied' | 'transfer'; pallet: Pallet | null
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

let token: string | null = localStorage.getItem('token')
export const hasToken = () => !!token
export function setToken(t: string | null) {
  token = t
  if (t) localStorage.setItem('token', t); else localStorage.removeItem('token')
}

function message(d: any, status: number): string {
  if (!d) return `Request failed (${status})`
  if (typeof d.detail === 'string') return d.detail
  return Object.entries(d).map(([k, v]) => `${k.replace('_', ' ')}: ${[v].flat().join(' ')}`).join(' · ')
}

export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }
  if (r.status === 204) return undefined as T
  const d = await r.json().catch(() => null)
  if (!r.ok) {
    if (r.status === 401 && token) { setToken(null); window.dispatchEvent(new Event('session-expired')) }
    throw new ApiError(r.status, message(d, r.status))
  }
  return d as T
}
