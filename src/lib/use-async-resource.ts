import { useCallback, useEffect, useState } from 'react'

export type ResourceStatus = 'loading' | 'success' | 'error'

export interface ResourceState<T> {
  status: ResourceStatus
  data: T | null
  error: string | null
  retry: () => void
}

export const REQUEST_TIMEOUT_MS = 20000
const TIMEOUT_MESSAGE = 'This is taking longer than expected. Please check your connection and try again.'

export const withTimeout = <T,>(promise: Promise<T>, ms = REQUEST_TIMEOUT_MS): Promise<T> => new Promise<T>((resolve, reject) => {
  const timer = window.setTimeout(() => reject(new Error(TIMEOUT_MESSAGE)), ms)
  promise.then(
    (value) => { window.clearTimeout(timer); resolve(value) },
    (error) => { window.clearTimeout(timer); reject(error) },
  )
})

export const useAsyncResource = <T,>(loader: () => Promise<T>, deps: ReadonlyArray<unknown>, enabled = true): ResourceState<T> => {
  const [state, setState] = useState<{ status: ResourceStatus; data: T | null; error: string | null }>({ status: 'loading', data: null, error: null })
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  useEffect(() => {
    if (!enabled) return
    let isCurrent = true
    setState((current) => current.status === 'loading' && current.error === null ? current : { status: 'loading', data: current.data, error: null })
    withTimeout(loader())
      .then((data) => { if (isCurrent) setState({ status: 'success', data, error: null }) })
      .catch((error) => { if (isCurrent) setState({ status: 'error', data: null, error: error instanceof Error ? error.message : 'Unable to load this content.' }) })
    return () => { isCurrent = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt, enabled])

  return { ...state, retry }
}
