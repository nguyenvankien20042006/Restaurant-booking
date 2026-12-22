import { useState, type FormEvent } from 'react'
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
          <form className="md:col-span-7 flex flex-col gap-gutter-md" onSubmit={submit}>
            <AccountFeedback error={error} />
            <AccountIdentityFields />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div>
                <AccountField
                  label="Mật khẩu"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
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
