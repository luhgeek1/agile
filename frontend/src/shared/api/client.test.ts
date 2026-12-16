import { afterEach, expect, it, vi } from 'vitest'
import { api } from './client'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('preserves custom headers and sends JSON only when there is a body', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ saved: true }))
  vi.stubGlobal('fetch', fetch)
  await api('/goal', { method: 'PUT', body: '{}', headers: new Headers({ 'X-Test': 'yes' }) })
  const [url, options] = fetch.mock.calls[0]
  expect(url).toBe('/api/goal')
  expect(options.credentials).toBe('same-origin')
  expect(options.headers.get('X-Test')).toBe('yes')
  expect(options.headers.get('Content-Type')).toBe('application/json')
})

it('keeps the timeout when a query supplies its own cancellation signal', async () => {
  const timer = new AbortController()
  vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timer.signal)
  const fetch = vi.fn().mockResolvedValue(Response.json({}))
  vi.stubGlobal('fetch', fetch)
  const query = new AbortController()
  await api('/state', { signal: query.signal })
  timer.abort()
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(true)
  expect(query.signal.aborted).toBe(false)
})

it('preserves cancellation without reporting a network failure', async () => {
  const controller = new AbortController()
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((_, { signal }) => signal.throwIfAborted()),
  )
  controller.abort()
  await expect(api('/state', { signal: controller.signal })).rejects.toBe(controller.signal.reason)
})

it('returns the API error status and message', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ detail: 'Ошибка' }, { status: 409 })),
  )
  await expect(api('/goal')).rejects.toMatchObject({ status: 409, message: 'Ошибка' })
})

it.each([200, 502])('hides unreadable response content for status %d', async (status) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>proxy</html>', { status })))
  await expect(api('/state')).rejects.toMatchObject({
    status: status === 200 ? 0 : status,
    message: 'Не удалось выполнить действие. Попробуйте ещё раз.',
  })
})
