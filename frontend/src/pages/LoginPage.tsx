import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { login } from '../api/authApi'
import { AccountFeedback, AccountField } from '../components/account/AccountFields'
import { AuthIntroAside } from '../components/account/AuthIntroAside'
import { startAuthSession } from '../stores/authSession'
import { useAuthStore } from '../stores/useAuthStore'
import { accountError } from '../utils/accountForms'

const sessionMessages = {
  expired: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  locked: 'Tài khoản đang bị khóa. Hãy liên hệ quản trị viên.',
}

export default function LoginPage() {
  const { endedBy } = useAuthStore()
  const { state: returnTo } = useLocation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    setBusy(true)
    setError('')
    try {
      const response = await login({ email: String(data.get('email')).trim(), password: String(data.get('password')) })
      if (form.isConnected) startAuthSession(response)
    } catch (cause) {
      setError(accountError(cause, 'Không thể đăng nhập. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-split">
      <AuthIntroAside
        heading="Chào mừng trở lại Nhà hàng Mộc"
        lead="Đăng nhập để hoàn tất đơn đặt bàn, quản lý danh sách đơn của bạn hoặc truy cập nghiệp vụ lễ tân."
      />
      <section className="account-card account-card--auth" aria-labelledby="login-title">
        <h1 id="login-title">Đăng nhập</h1>
        <form className="account-form" onSubmit={submit}>
          <AccountField label="Email" name="email" type="email" autoComplete="username" required maxLength={255} />
          <AccountField label="Mật khẩu" name="password" type="password" autoComplete="current-password" required />
          <AccountFeedback error={error || (endedBy ? sessionMessages[endedBy] : '')} />
          <button className="account-button account-button--primary" type="submit" disabled={busy}>
            {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
        </form>
        <p className="account-alternate">Chưa có tài khoản? <Link to="/register" state={returnTo}>Đăng ký</Link></p>
      </section>
    </div>
  )
}
