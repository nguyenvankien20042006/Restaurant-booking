import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { login, listUsers, register, setAccountStatus, updateProfile } from '../src/api/authApi.ts'
import { ApiRequestError, requestJson } from '../src/api/httpClient.ts'
import { endAuthSession, readAuthSession, startAuthSession, updateAuthUser } from '../src/stores/authSession.ts'
import { accountError, validateContact, validatePassword } from '../src/utils/accountForms.ts'

const user = {
  id: 42,
  email: 'frontend-test@example.com',
  fullName: 'Khách thử nghiệm',
  phone: '0901234567',
  preferredLanguage: 'vi',
  role: 'CUSTOMER',
  status: 'ACTIVE',
}

function session(token = 'test-token', expiresIn = 3600) {
  startAuthSession({ token, tokenType: 'Bearer', expiresIn, user })
}

afterEach(() => endAuthSession())

test('attaches the current Bearer token only to local API requests', async () => {
  session()
  const fetchStub = async (url, options) => {
    assert.equal(options.headers.get('Authorization'), url === '/api/v1/auth/me' ? 'Bearer test-token' : null)
    return Response.json(user)
  }
  await requestJson('/api/v1/auth/me', undefined, fetchStub)
  await requestJson('https://example.com/api/v1/auth/me', undefined, fetchStub)
  await requestJson('/profile', undefined, fetchStub)
})

test('uses the T04 API paths and payloads without authenticating login or registration', async (context) => {
  session()
  const loginData = { email: user.email, password: 'sample password only' }
  const registerData = { ...loginData, fullName: user.fullName, phone: user.phone, confirmPassword: loginData.password }
  const profileData = { fullName: user.fullName, phone: user.phone, preferredLanguage: 'en' }
  const requests = []
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push([url, options.method ?? 'GET', options.headers.get('Authorization'),
      options.body ? JSON.parse(options.body) : undefined])
    return Response.json(user)
  })

  await login(loginData)
  await register(registerData)
  await updateProfile(profileData)
  await listUsers({ role: 'RECEPTIONIST', status: 'ACTIVE' })
  await setAccountStatus(user.id, 'LOCKED')
  assert.deepEqual(requests, [
    ['/api/v1/auth/login', 'POST', null, loginData],
    ['/api/v1/auth/register', 'POST', null, registerData],
    ['/api/v1/users/me', 'PUT', 'Bearer test-token', profileData],
    ['/api/v1/admin/users?role=RECEPTIONIST&status=ACTIVE', 'GET', 'Bearer test-token', undefined],
    ['/api/v1/admin/users/42/status', 'PATCH', 'Bearer test-token', { status: 'LOCKED' }],
  ])
})

test('preserves the current session on a role denial and clears a locked or expired session', async () => {
  session()
  const authError = (code, status) => async () => Response.json({ code }, { status })
  await assert.rejects(requestJson('/api/v1/admin/users', undefined, authError('ACCESS_DENIED', 403)), ApiRequestError)
  assert.equal(readAuthSession().session.token, 'test-token')
  await assert.rejects(requestJson('/api/v1/auth/me', undefined, authError('ACCOUNT_LOCKED', 403)), ApiRequestError)
  assert.equal(readAuthSession().session, null)
  assert.equal(readAuthSession().endedBy, 'locked')
  session('expired', -1)
  const fetchStub = async (_url, options) => {
    assert.equal(options.headers.get('Authorization'), null)
    return Response.json({ code: 'AUTH_REQUIRED' }, { status: 401 })
  }
  await assert.rejects(requestJson('/api/v1/auth/me', undefined, fetchStub), ApiRequestError)
  assert.equal(readAuthSession().session, null)
  assert.equal(readAuthSession().endedBy, 'expired')
})

test('a delayed 401 or profile response cannot overwrite a different session', async () => {
  session('old')
  const previousRequest = requestJson('/api/v1/auth/me', undefined, async () => {
    session('new')
    return Response.json({ code: 'AUTH_TOKEN_EXPIRED' }, { status: 401 })
  })
  await assert.rejects(previousRequest, ApiRequestError)
  updateAuthUser('old', { ...user, fullName: 'Phiên cũ' })
  assert.equal(readAuthSession().session.token, 'new')
  assert.equal(readAuthSession().user.fullName, user.fullName)
})

test('validates UTF-8 password length, Vietnamese phone formats and Retry-After', () => {
  assert.match(validatePassword('1234567'), /ít nhất 8/)
  assert.equal(validatePassword('ế'.repeat(24)), '')
  assert.match(validatePassword('ế'.repeat(25)), /72 byte/)
  assert.equal(validateContact('  Nguyễn An ', ' +84901234567 '), '')
  assert.equal(validateContact('Nguyễn An', '0901234567'), '')
  assert.match(validateContact('Nguyễn An', '123'), /số di động/)
  assert.match(accountError(new ApiRequestError(429, 'RATE_LIMITED', '', '60'), ''), /60 giây/)
  assert.match(accountError(new ApiRequestError(401, 'AUTH_INVALID_CREDENTIALS', ''), ''), /không đúng/)
  assert.match(accountError(new ApiRequestError(403, 'ACCOUNT_LOCKED', ''), ''), /bị khóa/)
  assert.match(accountError(new ApiRequestError(409, 'EMAIL_ALREADY_EXISTS', ''), ''), /đã được sử dụng/)
  assert.match(accountError(new ApiRequestError(409, 'LAST_ACTIVE_ADMIN', ''), ''), /quản trị viên/)
  assert.match(
    accountError(new ApiRequestError(400, 'VALIDATION_ERROR', '', null, { details: { phone: 'bad', email: 'bad' } }), ''),
    /Số điện thoại, Email/,
  )
})
