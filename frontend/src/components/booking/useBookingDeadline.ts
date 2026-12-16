import { useEffect, useState } from 'react'

export function useBookingDeadline(deadline: number) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: number | undefined
    const check = () => {
      const current = Date.now()
      setNow(current)
      if (current < deadline) timer = window.setTimeout(check, Math.min(deadline - current, 2147483647))
    }
    check()
    return () => window.clearTimeout(timer)
  }, [deadline])
  return now >= deadline
}
