import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { register } from '../api/authApi'
import { ApiRequestError } from '../api/httpClient'
import { AccountFeedback, AccountField, AccountIdentityFields } from '../components/account/AccountFields'
import { AuthIntroAside } from '../components/account/AuthIntroAside'
import { startAuthSession } from '../stores/authSession'
import { accountError, validateEmail, validateFullName, validatePassword, validatePhone } from '../utils/accountForms'
import { extractFieldErrors } from '../utils/httpErrors'

export default function RegisterPage() {
  const { state: returnTo } = useLocation()
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    const fullName = String(data.get('fullName') ?? '').trim()
    const email = String(data.get('email') ?? '').trim()
    const phone = String(data.get('phone') ?? '').trim()
    const password = String(data.get('password') ?? '')
    const confirmPassword = String(data.get('confirmPassword') ?? '')
    const nextFieldErrors: Record<string, string> = {}
    const nameErr = validateFullName(fullName)
    const emailErr = validateEmail(email)
    const phoneErr = validatePhone(phone)
    const passwordErr = validatePassword(password)
    if (nameErr) nextFieldErrors.fullName = nameErr
    if (emailErr) nextFieldErrors.email = emailErr
    if (phoneErr) nextFieldErrors.phone = phoneErr
    if (passwordErr) nextFieldErrors.password = passwordErr
    if (!confirmPassword) nextFieldErrors.confirmPassword = 'Vui lòng nhập lại mật khẩu.'
    else if (password !== confirmPassword) nextFieldErrors.confirmPassword = 'Xác nhận mật khẩu không khớp.'
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setError('')
      return
    }
    setFieldErrors({})
    setError('')
    setBusy(true)
    try {
      const response = await register({ fullName, phone, password, confirmPassword, email })
      if (form.isConnected) startAuthSession(response)
    } catch (cause) {
      if (cause instanceof ApiRequestError) {
        const serverFields = extractFieldErrors(cause)
        if (Object.keys(serverFields).length > 0) {
          setFieldErrors(serverFields)
          return
        }
        if (cause.code === 'EMAIL_ALREADY_EXISTS') {
          setFieldErrors({ email: accountError(cause, 'Email này đã được sử dụng.') })
          return
        }
      }
      setError(accountError(cause, 'Không thể đăng ký. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-5xl w-full mx-auto flex flex-col gap-gutter-lg">
      <div className="bg-white/90 backdrop-blur-sm border border-[#E2D6C3] rounded-2xl p-gutter-lg shadow-sm">
        <h1 id="register-title" className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface m-0">
          Tài khoản khách hàng
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant m-0 mt-1">
          Tạo tài khoản mới để lưu thông tin liên hệ và theo dõi lịch sử đặt bàn.
        </p>
      </div>

      <section
        aria-labelledby="register-title"
        className="bg-light-surface-container-lowest border border-[#E2D6C3] rounded-2xl overflow-hidden shadow-sm"
      >
        <div className="flex overflow-x-auto border-b border-light-outline-variant bg-light-surface-container-low px-gutter-md md:px-gutter-lg">
          <Link
            to="/login"
            state={returnTo}
            className="px-gutter-md min-h-[44px] py-3 border-b-2 border-transparent text-light-on-surface-variant hover:text-light-on-surface font-label text-label-lg whitespace-nowrap no-underline inline-flex items-center"
          >
            Đăng nhập
          </Link>
          <Link
            to="/register"
            state={returnTo}
            aria-current="page"
            className="px-gutter-md min-h-[44px] py-3 border-b-2 border-light-primary text-light-primary font-label text-label-lg whitespace-nowrap no-underline inline-flex items-center"
          >
            Đăng ký
          </Link>
        </div>

        <div className="p-gutter-lg md:p-gutter-xl grid grid-cols-1 md:grid-cols-12 gap-gutter-xl items-start">
          <form
            className="md:col-span-7 flex flex-col gap-gutter-md"
            noValidate
            onSubmit={submit}
            onInput={(event) => {
              const name = (event.target as HTMLInputElement).name
              if (name && fieldErrors[name]) {
                setFieldErrors((current) => ({ ...current, [name]: '' }))
              }
            }}
          >
            <AccountFeedback error={error} />
            <AccountIdentityFields errors={fieldErrors} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div>
                <AccountField
                  label="Mật khẩu"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  error={fieldErrors.password}
                  aria-describedby="password-hint"
                />
                <p className="text-body-sm text-light-on-surface-variant m-0 mt-1" id="password-hint">
                  Tối thiểu 8 ký tự, tối đa 72 byte UTF-8.
                </p>
              </div>
              <AccountField
                label="Xác nhận mật khẩu"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                error={fieldErrors.confirmPassword}
              />
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm pt-1">
              <button
                className="px-gutter-lg min-h-[44px] py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 cursor-pointer disabled:opacity-60"
                type="submit"
                disabled={busy}
              >
                {busy ? 'Đang đăng ký…' : 'Tạo tài khoản'}
              </button>
              <Link to="/login" state={returnTo} className="text-body-sm text-light-primary font-label underline">
                Đã có tài khoản? Đăng nhập
              </Link>
            </div>
          </form>

          <div className="md:col-span-5">
            <AuthIntroAside
              heading="Tạo tài khoản thực khách"
              lead="Lưu nhanh thông tin liên hệ cho các lần đặt bàn và theo dõi trạng thái xác nhận từ quầy lễ tân."
            />
          </div>
        </div>
      </section>
    </div>
  )
}
