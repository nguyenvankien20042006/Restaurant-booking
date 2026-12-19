import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { createReceptionist, listUsers, setAccountStatus } from '../api/authApi'
import { AccountFeedback, AccountField, AccountIdentityFields } from '../components/account/AccountFields'
import { roleLabels, statusLabels } from '../types/auth'
import type { AccountStatus, User, UserRole } from '../types/auth'
import { accountError, validateContact, validatePassword } from '../utils/accountForms'

type UsersResult = { users: User[]; error?: string }

export default function AdminUsersPage({ user }: { user: User }) {
  const [role, setRole] = useState<UserRole | ''>('')
  const [status, setStatus] = useState<AccountStatus | ''>('')
  const [reload, setReload] = useState(0)
  const [result, setResult] = useState<UsersResult | null>(null)
  const [pending, setPending] = useState<'create' | number | null>(null)
  const [createError, setCreateError] = useState('')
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
    const fullName = String(data.get('fullName')).trim()
    const phone = String(data.get('phone')).trim()
    const password = String(data.get('password'))
    setMessage('')
    const validation = validateContact(fullName, phone) || validatePassword(password)
    setCreateError(validation)
    if (validation) return
    setPending('create')
    try {
      const saved = await createReceptionist({ fullName, phone, password, email: String(data.get('email')).trim() })
      showSavedAccount(saved)
      form.reset()
      setMessage(`Đã tạo tài khoản lễ tân cho ${saved.fullName}.`)
    } catch (cause) {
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

  return (
    <section className="admin-page" aria-labelledby="admin-title">
      <h1 id="admin-title">Quản trị tài khoản</h1>
      <AccountFeedback message={message} />
      <div className="admin-grid">
        <section className="account-card admin-list" aria-labelledby="users-title">
          <h2 id="users-title">Danh sách tài khoản</h2>
          <div className="account-filters">
            <div className="account-field">
              <label htmlFor="account-role-filter">Vai trò</label>
              <select id="account-role-filter" value={role} disabled={pending !== null}
                onChange={(event) => {
                  setRole(event.target.value as UserRole | '')
                  setResult(null)
                  setTableError('')
                }}>
                <option value="">Tất cả vai trò</option>
                {Object.entries(roleLabels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
              </select>
            </div>
            <div className="account-field">
              <label htmlFor="account-status-filter">Trạng thái</label>
              <select id="account-status-filter" value={status} disabled={pending !== null}
                onChange={(event) => {
                  setStatus(event.target.value as AccountStatus | '')
                  setResult(null)
                  setTableError('')
                }}>
                <option value="">Tất cả trạng thái</option>
                {Object.entries(statusLabels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
              </select>
            </div>
          </div>
          <AccountFeedback error={result?.error || tableError} />
          {!result && <p role="status" className="account-muted">Đang tải tài khoản…</p>}
          {result?.error && (
            <button type="button" className="account-button" onClick={refresh} disabled={pending !== null}>
              Tải lại
            </button>
          )}
          {result && !result.error && result.users.length === 0 && (
            <p role="status" className="account-muted">Không có tài khoản phù hợp với bộ lọc.</p>
          )}
          {result && result.users.length > 0 && (
            <div className="account-table-wrap" tabIndex={0} role="region" aria-labelledby="users-title">
              <table className="account-table" aria-labelledby="users-title">
                <thead>
                  <tr>
                    <th scope="col">Tài khoản</th>
                    <th scope="col">Vai trò</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {result.users.map((account) => {
                    const action = account.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'
                    return (
                      <tr key={account.id}>
                        <th scope="row">
                          {account.fullName}
                          <span className="account-table-email">{account.email}</span>
                        </th>
                        <td>{roleLabels[account.role]}</td>
                        <td><span className="account-badge" data-status={account.status}>{statusLabels[account.status]}</span></td>
                        <td>
                          {account.id === user.id ? <span className="account-muted">Tài khoản của bạn</span> : (
                            <button type="button" className="account-button account-button--table"
                              aria-label={`${action} tài khoản ${account.email}`}
                              onClick={() => { void changeStatus(account) }} disabled={pending !== null}>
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
          )}
        </section>
        <section className="account-card admin-create" aria-labelledby="create-title">
          <h2 id="create-title">Tạo tài khoản lễ tân</h2>
          <form className="account-form" onSubmit={create}>
            <AccountIdentityFields />
            <AccountField label="Mật khẩu" name="password" type="password" autoComplete="new-password"
              required aria-describedby="staff-password-hint" />
            <p className="account-hint" id="staff-password-hint">Tối thiểu 8 ký tự, tối đa 72 byte UTF-8.</p>
            <AccountFeedback error={createError} />
            <button className="account-button account-button--primary" type="submit" disabled={pending !== null || !result}>
              {pending === 'create' ? 'Đang tạo…' : 'Tạo lễ tân'}
            </button>
          </form>
        </section>
      </div>
    </section>
  )
}
