import { useEffect, useState, type FormEvent } from 'react'
import { createReceptionist, listUsers, setAccountStatus } from '../api/authApi'
import { ApiRequestError } from '../api/httpClient'
import { AccountFeedback, AccountField, AccountIdentityFields } from '../components/account/AccountFields'
import { roleLabels, statusLabels, type AccountStatus, type User, type UserRole } from '../types/auth'
import { accountError, validateEmail, validateFullName, validatePassword, validatePhone } from '../utils/accountForms'
import { extractFieldErrors } from '../utils/httpErrors'

type UsersResult = { users: User[]; error?: string }

export default function AdminUsersPage({ user }: { user: User }) {
  const [role, setRole] = useState<UserRole | ''>('')
  const [status, setStatus] = useState<AccountStatus | ''>('')
  const [search, setSearch] = useState('')
  const [reload, setReload] = useState(0)
  const [result, setResult] = useState<UsersResult | null>(null)
  const [pending, setPending] = useState<'create' | number | null>(null)
  const [createError, setCreateError] = useState('')
  const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({})
  const [tableError, setTableError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    void listUsers({ role, status }, controller.signal).then(
      (users) => {
        if (!controller.signal.aborted) setResult({ users })
      },
      (cause: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ users: [], error: accountError(cause, 'Không thể tải danh sách tài khoản.') })
        }
      },
    )
    return () => controller.abort()
  }, [role, status, reload])

  function refresh() {
    setResult(null)
    setTableError('')
    setReload((value) => value + 1)
  }

  function showSavedAccount(saved: User) {
    setResult((current) => {
      if (!current || current.error) return current
      const others = current.users.filter((account) => account.id !== saved.id)
      const matches = (!role || saved.role === role) && (!status || saved.status === status)
      return { users: matches ? [...others, saved].sort((first, second) => first.id - second.id) : others }
    })
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending !== null || !result) return
    const form = event.currentTarget
    const data = new FormData(form)
    const fullName = String(data.get('fullName') ?? '').trim()
    const email = String(data.get('email') ?? '').trim()
    const phone = String(data.get('phone') ?? '').trim()
    const password = String(data.get('password') ?? '')
    setMessage('')
    const nextFieldErrors: Record<string, string> = {}
    const nameErr = validateFullName(fullName)
    const emailErr = validateEmail(email)
    const phoneErr = validatePhone(phone)
    const passwordErr = validatePassword(password)
    if (nameErr) nextFieldErrors.fullName = nameErr
    if (emailErr) nextFieldErrors.email = emailErr
    if (phoneErr) nextFieldErrors.phone = phoneErr
    if (passwordErr) nextFieldErrors.password = passwordErr
    if (Object.keys(nextFieldErrors).length > 0) {
      setCreateFieldErrors(nextFieldErrors)
      setCreateError('')
      return
    }
    setCreateFieldErrors({})
    setCreateError('')
    setPending('create')
    try {
      const saved = await createReceptionist({ fullName, phone, password, email })
      showSavedAccount(saved)
      form.reset()
      setMessage(`Đã tạo tài khoản lễ tân cho ${saved.fullName}.`)
    } catch (cause) {
      if (cause instanceof ApiRequestError) {
        const serverFields = extractFieldErrors(cause)
        if (Object.keys(serverFields).length > 0) {
          setCreateFieldErrors(serverFields)
          return
        }
        if (cause.code === 'EMAIL_ALREADY_EXISTS') {
          setCreateFieldErrors({ email: accountError(cause, 'Email này đã được sử dụng.') })
          return
        }
      }
      setCreateError(accountError(cause, 'Không thể tạo tài khoản lễ tân. Vui lòng thử lại.'))
    } finally {
      setPending(null)
    }
  }

  async function changeStatus(account: User) {
    if (pending !== null) return
    const nextStatus = account.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE'
    setPending(account.id)
    setTableError('')
    setMessage('')
    try {
      const saved = await setAccountStatus(account.id, nextStatus)
      showSavedAccount(saved)
      setMessage(nextStatus === 'LOCKED' ? `Đã khóa tài khoản ${saved.fullName}.`
        : `Đã mở khóa tài khoản ${saved.fullName}.`)
    } catch (cause) {
      setTableError(accountError(cause, 'Không thể đổi trạng thái tài khoản. Vui lòng thử lại.'))
    } finally {
      setPending(null)
    }
  }

  const query = search.trim().toLowerCase()
  const visibleUsers = result?.users.filter(
    (account) => !query || account.fullName.toLowerCase().includes(query) || account.email.toLowerCase().includes(query),
  ) ?? []

  return (
    <section className="flex flex-col gap-gutter-md" aria-labelledby="admin-title">
      <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 id="admin-title" className="font-headline text-headline-lg-mobile md:text-headline-lg m-0 text-light-on-surface">
            Quản lý tài khoản
          </h1>
          <p className="text-body-sm text-light-on-surface-variant m-0 mt-1">
            Tạo tài khoản Lễ tân, lọc theo vai trò và khóa/mở khóa tài khoản (bảo vệ tự khóa &amp; quản lý cuối cùng).
          </p>
        </div>
      </div>

      <AccountFeedback message={message} />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-start">
        <section
          className="xl:col-span-8 bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md flex flex-col gap-gutter-md"
          aria-labelledby="users-title"
        >
          <div className="flex flex-wrap items-end justify-between gap-gutter-md pb-3 border-b border-light-outline-variant">
            <h2 id="users-title" className="font-title text-title-md text-light-on-surface m-0">
              Danh sách tài khoản
            </h2>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1 min-w-[200px]">
                <span className="font-label text-label-sm text-light-on-surface-variant">Tìm kiếm</span>
                <input
                  id="account-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tìm họ tên hoặc email…"
                  className="min-h-[40px] rounded-xl border border-light-outline-variant px-3 py-1.5 text-body-sm bg-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">Vai trò</span>
                <select
                  id="account-role-filter"
                  value={role}
                  disabled={pending !== null}
                  onChange={(event) => {
                    setRole(event.target.value as UserRole | '')
                    setResult(null)
                    setTableError('')
                  }}
                  className="min-h-[40px] rounded-xl border border-light-outline-variant px-3 py-1.5 text-body-sm bg-white"
                >
                  <option value="">Tất cả vai trò</option>
                  {Object.entries(roleLabels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">Trạng thái</span>
                <select
                  id="account-status-filter"
                  value={status}
                  disabled={pending !== null}
                  onChange={(event) => {
                    setStatus(event.target.value as AccountStatus | '')
                    setResult(null)
                    setTableError('')
                  }}
                  className="min-h-[40px] rounded-xl border border-light-outline-variant px-3 py-1.5 text-body-sm bg-white"
                >
                  <option value="">Tất cả trạng thái</option>
                  {Object.entries(statusLabels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select>
              </label>
            </div>
          </div>

          <AccountFeedback error={result?.error || tableError} />

          {!result && <p role="status" className="text-body-sm text-light-on-surface-variant m-0">Đang tải tài khoản…</p>}

          {result?.error && (
            <button
              type="button"
              className="min-h-[40px] px-4 py-1.5 rounded-xl border border-light-outline-variant bg-white font-label text-label-md self-start cursor-pointer"
              onClick={refresh}
              disabled={pending !== null}
            >
              Tải lại
            </button>
          )}

          {result && !result.error && visibleUsers.length === 0 && (
            <div className="p-6 text-center rounded-xl border border-dashed border-[#E2D6C3] bg-light-surface-container-low/50 flex flex-col items-center gap-2">
              <p role="status" className="text-body-sm text-light-on-surface-variant m-0">
                Không có tài khoản phù hợp với bộ lọc.
              </p>
              <button
                type="button"
                className="min-h-[40px] px-4 py-1.5 rounded-xl border border-light-primary text-light-primary font-label text-label-sm bg-white cursor-pointer"
                onClick={() => {
                  setSearch('')
                  if (role || status) {
                    setRole('')
                    setStatus('')
                    setResult(null)
                  }
                  setTableError('')
                }}
              >
                Xóa bộ lọc
              </button>
            </div>
          )}

          {result && visibleUsers.length > 0 && (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden flex flex-col gap-2.5">
                {visibleUsers.map((account) => {
                  const action = account.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'
                  const active = account.status === 'ACTIVE'
                  return (
                    <div
                      key={account.id}
                      className="p-3.5 rounded-xl border border-[#E2D6C3] bg-light-surface-container-low flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <strong className="font-title text-title-sm text-light-on-surface block">{account.fullName}</strong>
                          <span className="font-mono text-body-sm text-light-on-surface-variant">{account.email}</span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                            active ? 'bg-success-container text-on-success-container' : 'bg-light-error-container text-light-on-error-container'
                          }`}
                          data-status={account.status}
                        >
                          {statusLabels[account.status]}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant">
                        <span className="text-body-sm font-label text-light-on-surface-variant">{roleLabels[account.role]}</span>
                        {account.id === user.id ? (
                          <span className="text-body-sm text-light-on-surface-variant">Tài khoản của bạn</span>
                        ) : (
                          <button
                            type="button"
                            className="px-3 py-1.5 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                            aria-label={`${action} tài khoản ${account.email}`}
                            onClick={() => { void changeStatus(account) }}
                            disabled={pending !== null}
                          >
                            {pending === account.id ? 'Đang lưu…' : action}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto" tabIndex={0} role="region" aria-labelledby="users-title">
                <table className="w-full text-left border-collapse" aria-labelledby="users-title">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Tài khoản</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Vai trò</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Trạng thái</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {visibleUsers.map((account) => {
                      const action = account.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'
                      const active = account.status === 'ACTIVE'
                      return (
                        <tr key={account.id} className="hover:bg-light-surface-container-low transition-colors">
                          <th scope="row" className="px-4 py-3 text-left">
                            <span className="font-medium text-light-on-surface block">{account.fullName}</span>
                            <span className="font-mono text-body-sm text-light-on-surface-variant">{account.email}</span>
                          </th>
                          <td className="px-4 py-3 text-body-md">{roleLabels[account.role]}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                                active ? 'bg-success-container text-on-success-container' : 'bg-light-error-container text-light-on-error-container'
                              }`}
                              data-status={account.status}
                            >
                              {statusLabels[account.status]}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {account.id === user.id ? (
                              <span className="text-body-sm text-light-on-surface-variant">Tài khoản của bạn</span>
                            ) : (
                              <button
                                type="button"
                                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-light-outline-variant bg-white hover:border-light-primary font-label text-label-sm cursor-pointer disabled:opacity-50"
                                aria-label={`${action} tài khoản ${account.email}`}
                                onClick={() => { void changeStatus(account) }}
                                disabled={pending !== null}
                              >
                                {pending === account.id ? 'Đang lưu…' : action}
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <section
          className="xl:col-span-4 bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md flex flex-col gap-gutter-md"
          aria-labelledby="create-title"
        >
          <h2 id="create-title" className="font-title text-title-md text-light-on-surface m-0">
            + Tạo tài khoản lễ tân
          </h2>
          <form
            className="flex flex-col gap-3"
            noValidate
            onSubmit={create}
            onInput={(event) => {
              const name = (event.target as HTMLInputElement).name
              if (name && createFieldErrors[name]) {
                setCreateFieldErrors((current) => ({ ...current, [name]: '' }))
              }
            }}
          >
            <AccountIdentityFields errors={createFieldErrors} />
            <AccountField
              label="Mật khẩu"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              error={createFieldErrors.password}
              aria-describedby="staff-password-hint"
            />
            <p className="text-body-sm text-light-on-surface-variant m-0" id="staff-password-hint">
              Tối thiểu 8 ký tự, tối đa 72 byte UTF-8.
            </p>
            <AccountFeedback error={createError} />
            <button
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md shadow-sm hover:opacity-95 cursor-pointer disabled:opacity-60"
              type="submit"
              disabled={pending !== null || !result}
            >
              {pending === 'create' ? 'Đang tạo…' : 'Tạo lễ tân'}
            </button>
          </form>
        </section>
      </div>
    </section>
  )
}
