import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { bookingError } from '../../utils/booking'
import { AccountFeedback } from '../account/AccountFields'

export function ReservationActionDialog({ title, button, children, disabled, dismiss, submit }: {
  title: string
  button: string
  children?: ReactNode
  disabled?: boolean
  dismiss: () => void
  submit: (data: FormData) => Promise<void>
}) {
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    element?.showModal()
    back.current?.focus()
    return () => {
      element?.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || saving.current) return
    const form = event.currentTarget
    const data = new FormData(form)
    saving.current = true
    setBusy(true)
    setError('')
    try {
      await submit(data)
    } catch (cause) {
      if (form.isConnected) setError(bookingError(cause, 'Chưa thể cập nhật đơn. Vui lòng thử lại.'))
    } finally {
      saving.current = false
      if (form.isConnected) setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="account-card booking-action-dialog" aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!saving.current) dismiss() }}>
      <form className="account-form" onSubmit={(event) => { void save(event) }}>
        <h2 id={titleId}>{title}</h2>
        <fieldset className="booking-action-fields" disabled={busy}>
          {children}
        </fieldset>
        <AccountFeedback error={error} />
        <div className="account-actions">
          <button ref={back} className="account-button" type="button" onClick={dismiss} disabled={busy}>Quay lại</button>
          <button className="account-button account-button--primary" type="submit" disabled={busy || disabled}>
            {busy ? 'Đang cập nhật…' : button}
          </button>
        </div>
      </form>
    </dialog>
  )
}
