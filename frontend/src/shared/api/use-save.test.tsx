import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { useSave } from './use-save'

afterEach(() => vi.unstubAllGlobals())

it('refreshes only the requested query groups after a successful write', async () => {
  const client = new QueryClient()
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const history = ['transactions', 'save', 'deposit']
  const access = ['parent-access']
  for (const key of [history, access, ['state']]) client.setQueryData(key, {})
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ saved: true })))
  const { result } = renderHook(
    () => useSave('/transactions', { invalidate: [['state'], ['transactions']] }),
    { wrapper },
  )
  await act(async () => {
    await result.current.mutateAsync({})
  })
  expect(client.getQueryState(['state'])?.isInvalidated).toBe(true)
  expect(client.getQueryState(history)?.isInvalidated).toBe(true)
  expect(client.getQueryState(access)?.isInvalidated).toBe(false)
  client.clear()
})
