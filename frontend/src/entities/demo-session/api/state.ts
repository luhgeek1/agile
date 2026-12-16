import { api } from '@/shared/api'
import type { AppState } from '@/shared/api/contracts'
import { useQuery } from '@tanstack/react-query'

export const stateKey = ['state'] as const

export const useAppState = () =>
  useQuery({
    queryKey: stateKey,
    queryFn: ({ signal }) => api<AppState>('/state', { signal }),
    retry: false,
    staleTime: 15000,
  })
