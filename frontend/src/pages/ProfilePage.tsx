import { useState } from 'react'
import type { FormEvent } from 'react'
import { updateProfile } from '../api/authApi'
import { AccountFeedback, AccountField } from '../components/account/AccountFields'
import { updateAuthUser } from '../stores/authSession'
import { roleLabels } from '../types/auth'
import type { Language, User } from '../types/auth'
import { accountError, validateContact } from '../utils/accountForms'

export default function ProfilePage({ user, token }: { user: User; token: string }) {
  const [fullName, setFullName] = useState(user.fullName)
  const [phone, setPhone] = useState(user.phone)
  const [language, setLanguage] = useState(user.preferredLanguage)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setMessage('')
    const validation = validateContact(fullName, phone)
    setError(validation)
    if (validation) return
    setBusy(true)
    try {
      const saved = await updateProfile({
        fullName: fullName.trim(), phone: phone.trim(), preferredLanguage: language,
      })
      updateAuthUser(token, saved)
      setFullName(saved.fullName)
      setPhone(saved.phone)
      setLanguage(saved.preferredLanguage)
      setMessage('Đã lưu hồ sơ.')
    } catch (cause) {
      setError(accountError(cause, 'Không thể lưu hồ sơ. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="account-card account-card--auth" aria-labelledby="profile-title">
      <h1 id="profile-title">Hồ sơ cá nhân</h1>
      <dl className="account-summary">
        <div><dt>Email</dt><dd>{user.email}</dd></div>
        <div><dt>Vai trò</dt><dd>{roleLabels[user.role]}</dd></div>
      </dl>
      <form className="account-form" onSubmit={submit}>
        <AccountField label="Họ và tên" name="fullName" autoComplete="name" required maxLength={100}
          value={fullName} onChange={(event) => setFullName(event.target.value)} />
        <AccountField label="Số điện thoại" name="phone" type="tel" autoComplete="tel" required
          value={phone} onChange={(event) => setPhone(event.target.value)} />
        <div className="account-field">
          <label htmlFor="preferred-language">Ngôn ngữ ưu tiên</label>
          <select id="preferred-language" name="preferredLanguage" value={language}
            onChange={(event) => setLanguage(event.target.value as Language)}>
            <option value="vi">Tiếng Việt</option>
            <option value="en">Tiếng Anh</option>
          </select>
        </div>
        <AccountFeedback error={error} message={message} />
        <button className="account-button account-button--primary" type="submit" disabled={busy}>
          {busy ? 'Đang lưu…' : 'Lưu hồ sơ'}
        </button>
      </form>
    </section>
  )
}
