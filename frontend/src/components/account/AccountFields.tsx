import type { ComponentPropsWithoutRef } from 'react'

export function AccountField({ label, ...props }: ComponentPropsWithoutRef<'input'> & { label: string }) {
  return (
    <label className="account-field">
      <span>{label}</span>
      <input {...props} />
    </label>
  )
}

export function AccountIdentityFields() {
  return (
    <>
      <AccountField label="Họ và tên" name="fullName" autoComplete="name" required maxLength={100} />
      <AccountField label="Email" name="email" type="email" autoComplete="email" required maxLength={255} />
      <AccountField label="Số điện thoại" name="phone" type="tel" autoComplete="tel" required />
    </>
  )
}

export function AccountFeedback({ error, message }: { error?: string; message?: string }) {
  return (
    <>
      {error && <p className="account-feedback" data-tone="error" role="alert">{error}</p>}
      {message && <p className="account-feedback" data-tone="success" role="status">{message}</p>}
    </>
  )
}
