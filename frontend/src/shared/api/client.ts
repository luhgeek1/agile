export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

const unavailable = 'Нет связи с копилкой. Проверьте подключение и попробуйте ещё раз.'
const failed = 'Не удалось выполнить действие. Попробуйте ещё раз.'

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const timeout = AbortSignal.timeout(30_000)
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout

  try {
    const response = await fetch(`/api${path}`, {
      ...options,
      credentials: 'same-origin',
      headers,
      signal,
    })
    if (!response.ok) {
      const data = await response.json().catch(() => null)
      throw new ApiError(response.status, typeof data?.detail === 'string' ? data.detail : failed)
    }
    return await response.json()
  } catch (error) {
    if (options.signal?.aborted) throw options.signal.reason
    if (error instanceof ApiError) throw error
    throw new ApiError(0, error instanceof SyntaxError ? failed : unavailable)
  }
}
