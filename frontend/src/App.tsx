import { useEffect, useState } from 'react'
import { checkConnection } from './api/healthApi'
import type { ConnectionStatus } from './types/api'
import ChatPanel from './components/chat/ChatPanel'
import './App.css'

const messages: Record<ConnectionStatus, string> = {
  checking: 'Đang kiểm tra kết nối…',
  connected: 'Đã kết nối với máy chủ.',
  unavailable: 'Không thể kết nối với máy chủ.',
}

function App() {
  const [status, setStatus] = useState<ConnectionStatus>('checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)])

    void checkConnection(signal).then((result) => {
      if (!controller.signal.aborted) setStatus(result)
    })

    return () => controller.abort()
  }, [attempt])

  function retry() {
    setStatus('checking')
    setAttempt((previous) => previous + 1)
  }

  return (
    <main className="status-card">
      <h1>Đặt bàn nhà hàng</h1>
      <p className="connection-status" data-status={status} role="status">
        {messages[status]}
      </p>
      <button type="button" onClick={retry} disabled={status === 'checking'}>
        Kiểm tra lại
      </button>
      <ChatPanel />
    </main>
  )
}

export default App
