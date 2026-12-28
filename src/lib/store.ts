import { useSyncExternalStore } from 'react'

/**
 * A value kept in localStorage and shared by every component that reads it.
 * The server and the first client render both see `fallback`, so pages that are
 * rendered on the server hydrate cleanly and then switch to the saved value.
 */
export function persistentStore<T>(
  key: string,
  fallback: T,
  parse: (raw: unknown) => T,
) {
  let value: T | undefined
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())

  const read = (): T => {
    if (value === undefined) {
      try {
        const saved = localStorage.getItem(key)
        value = saved === null ? fallback : parse(JSON.parse(saved))
      } catch {
        value = fallback
      }
    }
    return value
  }

  const set = (next: T): boolean => {
    value = next
    notify()
    try {
      localStorage.setItem(key, JSON.stringify(next))
      return true
    } catch {
      return false
    }
  }

  const subscribe = (listener: () => void) => {
    // Another tab changed the saved value.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== key) return
      value = undefined
      listener()
    }
    listeners.add(listener)
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', onStorage)
    }
  }

  return {
    get: read,
    set,
    use: () => useSyncExternalStore(subscribe, read, () => fallback),
  }
}
