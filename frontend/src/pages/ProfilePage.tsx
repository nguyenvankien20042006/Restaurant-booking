import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { updateProfile } from '../api/authApi'
import { ApiRequestError } from '../api/httpClient'
import { AccountFeedback, AccountField } from '../components/account/AccountFields'
import { updateAuthUser } from '../stores/authSession'
import { roleLabels, type Language, type User } from '../types/auth'
import { accountError, validateFullName, validatePhone } from '../utils/accountForms'
import { extractFieldErrors } from '../utils/httpErrors'

export default function ProfilePage({ user, token }: { user: User; token: string }) {
  const [fullName, setFullName] = useState(user.fullName)
  const [phone, setPhone] = useState(user.phone)
  const [language, setLanguage] = useState(user.preferredLanguage)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setMessage('')
    const nextFieldErrors: Record<string, string> = {}
    const nameErr = validateFullName(fullName)
    const phoneErr = validatePhone(phone)
    if (nameErr) nextFieldErrors.fullName = nameErr
    if (phoneErr) nextFieldErrors.phone = phoneErr
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setError('')
      return
    }
    setFieldErrors({})
    setError('')
    setBusy(true)
    try {
      const saved = await updateProfile({
        fullName: fullName.trim(), phone: phone.trim(), preferredLanguage: language,
      })
      updateAuthUser(token, saved)
      setFullName(saved.fullName)
      setPhone(saved.phone)
      setLanguage(saved.preferredLanguage)
      setMessage('Đã lưu cập nhật hồ sơ cá nhân.')
    } catch (cause) {
      if (cause instanceof ApiRequestError) {
        const serverFields = extractFieldErrors(cause)
        if (Object.keys(serverFields).length > 0) {
          setFieldErrors(serverFields)
          return
        }
      }
      setError(accountError(cause, 'Không thể lưu hồ sơ. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-gutter-lg">
      <div className="bg-white/90 backdrop-blur-sm border border-[#E2D6C3] rounded-2xl p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 id="profile-title" className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface m-0">
            Hồ sơ cá nhân
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant m-0 mt-1">
            Quản lý thông tin liên hệ và ngôn ngữ ưu tiên khi đặt bàn.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-md">
          {roleLabels[user.role]}
        </span>
      </div>

      <section
        aria-labelledby="profile-title"
        className="bg-light-surface-container-lowest border border-[#E2D6C3] rounded-2xl p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg"
      >
        <form className="max-w-xl flex flex-col gap-gutter-md" noValidate onSubmit={submit}>
          <AccountFeedback error={error} message={message} />

          <AccountField
            label="Email (không thể đổi)"
            type="email"
            value={user.email}
            disabled
          />

          <AccountField
            label="Họ và tên"
            name="fullName"
            autoComplete="name"
            required
            maxLength={100}
            value={fullName}
            error={fieldErrors.fullName}
            onChange={(event) => {
              setFullName(event.target.value)
              setFieldErrors((current) => ({ ...current, fullName: '' }))
            }}
          />

          <AccountField
            label="Số điện thoại"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            value={phone}
            error={fieldErrors.phone}
            onChange={(event) => {
              setPhone(event.target.value)
              setFieldErrors((current) => ({ ...current, phone: '' }))
            }}
          />

          <label className="flex flex-col gap-1.5" htmlFor="preferred-language">
            <span className="font-label text-label-md text-light-on-surface">Ngôn ngữ ưa thích</span>
            <select
              id="preferred-language"
              name="preferredLanguage"
              value={language}
              onChange={(event) => setLanguage(event.target.value as Language)}
              className="w-full min-h-[44px] rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
            >
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </select>
          </label>

          <div className="pt-1">
            <button
              className="px-gutter-lg min-h-[44px] py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 cursor-pointer disabled:opacity-60"
              type="submit"
              disabled={busy}
            >
              {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>

        <div className="border-t border-light-outline-variant pt-gutter-md flex flex-wrap gap-2">
          {user.role === 'CUSTOMER' && (
            <>
              <Link
                className="px-4 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-md text-light-on-surface no-underline"
                to="/reservations"
              >
                Đơn của tôi
              </Link>
              <Link
                className="px-4 py-2 rounded-xl bg-light-secondary text-light-on-secondary font-label text-label-md no-underline"
                to="/booking"
              >
                Đặt bàn ngay
              </Link>
            </>
          )}
          {(user.role === 'RECEPTIONIST' || user.role === 'ADMIN') && (
            <Link
              className="px-4 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-md text-light-on-surface no-underline"
              to="/staff"
            >
              Quầy lễ tân
            </Link>
          )}
          {user.role === 'ADMIN' && (
            <Link
              className="px-4 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-md text-light-on-surface no-underline"
              to="/admin/users"
            >
              Quản trị hệ thống
            </Link>
          )}
        </div>
      </section>
    </div>
  )
}
