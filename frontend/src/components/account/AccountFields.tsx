import type { ComponentPropsWithoutRef } from 'react'

export function AccountField({ label, ...props }: ComponentPropsWithoutRef<'input'> & { label: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-label text-label-md text-light-on-surface">{label}</span>
      <input
        {...props}
        className="w-full min-h-[44px] rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary disabled:bg-light-surface-container disabled:text-light-on-surface-variant"
      />
    </label>
  )
}

export function AccountIdentityFields() {
  return (
    <>
      <AccountField label="Họ và tên" name="fullName" autoComplete="name" required maxLength={100} placeholder="Trần Thảo Vy" />
      <AccountField label="Email" name="email" type="email" autoComplete="email" required maxLength={255} placeholder="thaovy@gmail.com" />
      <AccountField label="Số điện thoại" name="phone" type="tel" autoComplete="tel" required placeholder="0901234567" />
    </>
  )
}

export function AccountFeedback({ error, message }: { error?: string; message?: string }) {
  return (
    <>
      {error && (
        <div
          className="rounded-xl p-gutter-md bg-light-error-container text-light-on-error-container border border-light-error/30 flex items-start gap-2.5"
          role="alert"
        >
          <span className="material-symbols-outlined text-title-md mt-0.5 shrink-0" aria-hidden="true">
            error
          </span>
          <span className="font-label text-label-md">{error}</span>
        </div>
      )}
      {message && (
        <div
          className="rounded-xl p-gutter-md bg-success-container text-on-success-container border border-success/30 flex items-start gap-2.5"
          role="status"
        >
          <span className="material-symbols-outlined text-title-md mt-0.5 shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="font-label text-label-md">{message}</span>
        </div>
      )}
    </>
  )
}
