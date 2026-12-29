import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { login } from '../api/authApi'
import { ApiRequestError } from '../api/httpClient'
import { AccountFeedback, AccountField } from '../components/account/AccountFields'
import { AuthIntroAside } from '../components/account/AuthIntroAside'
import { startAuthSession } from '../stores/authSession'
import { useAuthStore } from '../stores/useAuthStore'
import { accountError, validateEmail } from '../utils/accountForms'
import { extractFieldErrors } from '../utils/httpErrors'

const sessionMessages = {
  expired: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  locked: 'Tài khoản đang bị khóa. Hãy liên hệ quản trị viên.',
}

const DEMO_ACCOUNTS = [
  { label: 'Khách hàng (RB-001)', email: 'khachhang@nhahangmoc.vn' },
  { label: 'Lễ tân vận hành', email: 'letan@nhahangmoc.vn' },
  { label: 'Quản lý hệ thống', email: 'admin@nhahangmoc.vn' },
]

export default function LoginPage() {
  const { endedBy } = useAuthStore()
  const { state: returnTo } = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const returnFromBooking =
    typeof returnTo === 'object' && returnTo !== null && 'from' in returnTo && returnTo.from === '/booking'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const nextFieldErrors: Record<string, string> = {}
    const emailErr = validateEmail(email)
    if (emailErr) nextFieldErrors.email = emailErr
    if (!password) nextFieldErrors.password = 'Vui lòng nhập mật khẩu.'
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setError('')
      return
    }
    const form = event.currentTarget
    setBusy(true)
    setFieldErrors({})
    setError('')
    try {
      const response = await login({ email: email.trim(), password })
      if (form.isConnected) startAuthSession(response)
    } catch (cause) {
      if (cause instanceof ApiRequestError) {
        const serverFields = extractFieldErrors(cause)
        if (Object.keys(serverFields).length > 0) {
          setFieldErrors(serverFields)
          return
        }
      }
      setError(accountError(cause, 'Không thể đăng nhập. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-5xl w-full mx-auto flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md bg-white/90 backdrop-blur-sm border border-[#E2D6C3] rounded-2xl p-gutter-lg shadow-sm">
        <div>
          <h1 id="login-title" className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface m-0">
            Tài khoản Nhà hàng Mộc
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant m-0 mt-1">
            Đăng nhập, đăng ký tài khoản mới và cập nhật hồ sơ cá nhân.
          </p>
        </div>

        <details className="relative">
          <summary className="cursor-pointer select-none inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container">
            <span className="material-symbols-outlined text-title-sm text-light-primary" aria-hidden="true">
              key
            </span>
            <span>Điền nhanh tài khoản mẫu</span>
          </summary>
          <div className="mt-2 p-2.5 rounded-xl border border-light-outline-variant bg-white shadow-lg flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((demo) => (
              <button
                key={demo.email}
                type="button"
                onClick={() => {
                  setEmail(demo.email)
                  setPassword('Moc@123456')
                }}
                className="px-2.5 py-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-sm cursor-pointer"
              >
                {demo.label}
              </button>
            ))}
          </div>
        </details>
      </div>

      {returnFromBooking && (
        <div className="rounded-2xl p-gutter-md bg-info-container/40 border border-info flex flex-wrap items-center justify-between gap-2">
          <span className="text-body-md text-light-on-surface">
            Bạn đang trong quá trình đặt bàn. Đăng nhập hoặc tạo tài khoản để hoàn tất gửi đơn.
          </span>
          <Link
            to="/booking"
            className="px-3 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md text-light-primary hover:bg-light-surface-container-low"
          >
            ← Quay lại bước đặt bàn
          </Link>
        </div>
      )}

      <section
        aria-labelledby="login-title"
        className="bg-light-surface-container-lowest border border-[#E2D6C3] rounded-2xl overflow-hidden shadow-sm"
      >
        <div className="flex overflow-x-auto border-b border-light-outline-variant bg-light-surface-container-low px-gutter-md md:px-gutter-lg">
          <Link
            to="/login"
            state={returnTo}
            aria-current="page"
            className="px-gutter-md min-h-[44px] py-3 border-b-2 border-light-primary text-light-primary font-label text-label-lg whitespace-nowrap no-underline inline-flex items-center"
          >
            Đăng nhập
          </Link>
          <Link
            to="/register"
            state={returnTo}
            className="px-gutter-md min-h-[44px] py-3 border-b-2 border-transparent text-light-on-surface-variant hover:text-light-on-surface font-label text-label-lg whitespace-nowrap no-underline inline-flex items-center"
          >
            Đăng ký
          </Link>
        </div>

        <div className="p-gutter-lg md:p-gutter-xl grid grid-cols-1 md:grid-cols-12 gap-gutter-xl items-start">
          <form className="md:col-span-7 flex flex-col gap-gutter-md" noValidate onSubmit={submit}>
            <AccountFeedback error={error || (endedBy ? sessionMessages[endedBy] : '')} />
            <AccountField
              label="Email"
              name="email"
              type="email"
              autoComplete="username"
              required
              maxLength={255}
              placeholder="khachhang@nhahangmoc.vn"
              value={email}
              error={fieldErrors.email}
              onChange={(event) => {
                setEmail(event.target.value)
                setFieldErrors((current) => ({ ...current, email: '' }))
              }}
            />
            <AccountField
              label="Mật khẩu"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              error={fieldErrors.password}
              onChange={(event) => {
                setPassword(event.target.value)
                setFieldErrors((current) => ({ ...current, password: '' }))
              }}
            />
            <div className="flex flex-wrap items-center gap-gutter-sm pt-1">
              <button
                className="px-gutter-lg min-h-[44px] py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 cursor-pointer disabled:opacity-60"
                type="submit"
                disabled={busy}
              >
                {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
              </button>
              <Link
                to="/booking"
                className="inline-flex items-center px-gutter-md min-h-[44px] py-2.5 rounded-xl border border-light-outline-variant bg-white text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low no-underline"
              >
                Tiếp tục Đặt bàn
              </Link>
            </div>
            <p className="text-body-sm text-light-on-surface-variant m-0">
              Chưa có tài khoản?{' '}
              <Link to="/register" state={returnTo} className="text-light-primary font-label underline">
                Đăng ký ngay
              </Link>
            </p>
          </form>

          <div className="md:col-span-5">
            <AuthIntroAside
              heading="Chào mừng trở lại Nhà hàng Mộc"
              lead="Bạn có thể xem thực đơn và tìm bàn trước. Khi gửi yêu cầu đặt bàn hoặc xem Đơn của tôi, hệ thống yêu cầu đăng nhập."
            />
          </div>
        </div>
      </section>
    </div>
  )
}
