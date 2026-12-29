import { useId, type ComponentPropsWithoutRef } from 'react'

export function AccountField({
  label,
  error,
  className,
  'aria-describedby': describedBy,
  ...props
}: ComponentPropsWithoutRef<'input'> & { label: string; error?: string }) {
  const errorId = useId()
  const mergedDescribedBy = [describedBy, error ? errorId : undefined].filter(Boolean).join(' ') || undefined

  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5">
        <span className="font-label text-label-md text-light-on-surface">{label}</span>
        <input
          {...props}
          aria-invalid={error ? true : undefined}
          aria-describedby={mergedDescribedBy}
          className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-body-md text-light-on-surface transition-colors disabled:bg-light-surface-container disabled:text-light-on-surface-variant ${
            error
              ? 'border-light-error bg-light-error-container/15 focus:border-light-error focus-visible:outline-light-error'
              : 'border-light-outline-variant bg-light-surface-container-lowest focus:border-light-primary'
          }${className ? ` ${className}` : ''}`}
        />
      </label>
      {error && (
        <p id={errorId} className="m-0 flex items-start gap-1 text-body-sm font-medium text-light-error" role="alert">
          <span className="material-symbols-outlined text-title-sm shrink-0 mt-px" aria-hidden="true">
            error
          </span>
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}

export function AccountIdentityFields({ errors = {} }: { errors?: Partial<Record<'fullName' | 'email' | 'phone', string>> } = {}) {
  return (
    <>
      <AccountField
        label="Họ và tên"
        name="fullName"
        autoComplete="name"
        required
        maxLength={100}
        placeholder="Trần Thảo Vy"
        error={errors.fullName}
      />
      <AccountField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={255}
        placeholder="thaovy@gmail.com"
        error={errors.email}
      />
      <AccountField
        label="Số điện thoại"
        name="phone"
        type="tel"
        autoComplete="tel"
        required
        placeholder="0901234567"
        error={errors.phone}
      />
    </>
  )
}

export function AccountFeedback({ error, message }: { error?: string; message?: string }) {
  const errorLines = error ? error.split('\n').map((line) => line.trim()).filter(Boolean) : []
  const errorHeading = errorLines.length > 1 ? errorLines[0] : ''
  const errorItems = errorLines.length > 1 ? errorLines.slice(1) : []

  return (
    <>
      {error && (
        <div
          className="rounded-xl p-gutter-md bg-light-error-container/85 text-light-on-error-container border border-light-error/35 flex items-start gap-2.5"
          role="alert"
        >
          <span className="material-symbols-outlined text-title-md text-light-error mt-0.5 shrink-0" aria-hidden="true">
            error
          </span>
          {errorItems.length > 0 ? (
            <div className="flex flex-col gap-1 min-w-0">
              <strong className="font-label text-label-md">{errorHeading}</strong>
              <ul className="m-0 pl-4 text-body-sm flex flex-col gap-0.5 list-disc">
                {errorItems.map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ul>
            </div>
          ) : (
            <span className="font-label text-label-md">{error}</span>
          )}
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
