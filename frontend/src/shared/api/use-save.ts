import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { api } from './client'

type SaveOptions = {
  method?: 'POST' | 'PUT'
  invalidate?: readonly QueryKey[]
}

export function useSave<T>(path: string, { method = 'POST', invalidate = [] }: SaveOptions = {}) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (data: T) => api(path, { method, body: JSON.stringify(data) }),
    onSuccess: async () => {
      await Promise.all(invalidate.map((queryKey) => client.invalidateQueries({ queryKey })))
    },
  })
}
