import type {
  AccountStatus, AuthResponse, CreateReceptionistInput, LoginInput, ProfileInput, RegisterInput, User, UserRole,
} from '../types/auth.ts'
import { requestJson } from './httpClient.ts'

const api = '/api/v1'
const timeoutMs = 10_000

function jsonBody(method: 'POST' | 'PUT' | 'PATCH', data: object) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(timeoutMs),
  }
}

function readSignal(signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(timeoutMs)
  return signal ? AbortSignal.any([signal, timeout]) : timeout
}

export function login(input: LoginInput) {
  return requestJson<AuthResponse>(`${api}/auth/login`, { ...jsonBody('POST', input), auth: false })
}

export function register(input: RegisterInput) {
  return requestJson<AuthResponse>(`${api}/auth/register`, { ...jsonBody('POST', input), auth: false })
}

export function getCurrentUser(signal?: AbortSignal) {
  return requestJson<User>(`${api}/auth/me`, { signal: readSignal(signal) })
}

export function updateProfile(input: ProfileInput) {
  return requestJson<User>(`${api}/users/me`, jsonBody('PUT', input))
}

export function listUsers(filters: { role: UserRole | ''; status: AccountStatus | '' }, signal?: AbortSignal) {
  const query = new URLSearchParams()
  if (filters.role) query.set('role', filters.role)
  if (filters.status) query.set('status', filters.status)
  return requestJson<User[]>(`${api}/admin/users${query.size ? `?${query}` : ''}`, { signal: readSignal(signal) })
}

export function createReceptionist(input: CreateReceptionistInput) {
  return requestJson<User>(`${api}/admin/users`, jsonBody('POST', input))
}

export function setAccountStatus(id: number, status: AccountStatus) {
  return requestJson<User>(`${api}/admin/users/${id}/status`, jsonBody('PATCH', { status }))
}
