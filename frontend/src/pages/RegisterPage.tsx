import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { register } from '../api/authApi'
import { AccountFeedback, AccountField, AccountIdentityFields } from '../components/account/AccountFields'
import { AuthIntroAside } from '../components/account/AuthIntroAside'
import { startAuthSession } from '../stores/authSession'
import { accountError, validateContact, validatePassword } from '../utils/accountForms'

export default function RegisterPage() {
  const { state: returnTo } = useLocation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    const fullName = String(data.get('fullName')).trim()
    const phone = String(data.get('phone')).trim()
    const password = String(data.get('password'))
    const confirmPassword = String(data.get('confirmPassword'))
    const validation = validateContact(fullName, phone) || validatePassword(password)
      || (password !== confirmPassword ? 'Xác nhận mật khẩu không khớp.' : '')
    setError(validation)
    if (validation) return
    setBusy(true)
    try {
      const response = await register({
        fullName, phone, password, confirmPassword, email: String(data.get('email')).trim(),
      })
      if (form.isConnected) startAuthSession(response)
    } catch (cause) {
      setError(accountError(cause, 'Không thể đăng ký. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-split">
      <AuthIntroAside
        heading="Tạo tài khoản thực khách"
        lead="Lưu nhanh thông tin liên hệ cho các lần đặt bàn và theo dõi trạng thái xác nhận từ quầy lễ tân."
      />
      <section className="account-card account-card--auth" aria-labelledby="register-title">
        <h1 id="register-title">Đăng ký</h1>
        <form className="account-form" onSubmit={submit}>
          <AccountIdentityFields />
          <AccountField label="Mật khẩu" name="password" type="password" autoComplete="new-password" required
            aria-describedby="password-hint" />
          <p className="account-hint" id="password-hint">Tối thiểu 8 ký tự, tối đa 72 byte UTF-8.</p>
          <AccountField label="Xác nhận mật khẩu" name="confirmPassword" type="password"
            autoComplete="new-password" required />
          <AccountFeedback error={error} />
          <button className="account-button account-button--primary" type="submit" disabled={busy}>
            {busy ? 'Đang đăng ký…' : 'Tạo tài khoản'}
          </button>
        </form>
        <p className="account-alternate">Đã có tài khoản? <Link to="/login" state={returnTo}>Đăng nhập</Link></p>
      </section>
    </div>
  )
}
