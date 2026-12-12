import assert from 'node:assert/strict'
import test from 'node:test'
import { checkConnection } from '../src/api/healthApi.ts'

const signal = new AbortController().signal

test('reports connected when the health API responds UP', async () => {
  const request = async (url, options) => {
    assert.equal(url, '/api/health')
    assert.equal(options.signal, signal)
    assert.equal(options.cache, 'no-store')
    return Response.json({ status: 'UP' })
  }
  assert.equal(await checkConnection(signal, request), 'connected')
})

test('reports unavailable when the proxy returns an HTTP error', async () => {
  const request = async () => Response.json({ status: 'UP' }, { status: 503 })
  assert.equal(await checkConnection(signal, request), 'unavailable')
})

test('reports unavailable for an unexpected payload or an HTML fallback', async () => {
  const unhealthy = async () => Response.json({ status: 'DOWN' })
  const html = async () => new Response('<html></html>')
  assert.equal(await checkConnection(signal, unhealthy), 'unavailable')
  assert.equal(await checkConnection(signal, html), 'unavailable')
})

test('reports unavailable when the request fails or times out', async () => {
  const failed = async () => { throw new TypeError('Failed to fetch') }
  const timedOut = async () => { throw new DOMException('Timed out', 'TimeoutError') }
  assert.equal(await checkConnection(signal, failed), 'unavailable')
  assert.equal(await checkConnection(signal, timedOut), 'unavailable')
})
