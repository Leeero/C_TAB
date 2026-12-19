import '@testing-library/jest-dom'
import { vi } from 'vitest'

function createStorageArea() {
  const data: Record<string, unknown> = {}

  const get = vi.fn((keys?: string | string[] | Record<string, unknown> | null) => {
    if (keys === null || keys === undefined) return Promise.resolve({ ...data })
    if (typeof keys === 'string') return Promise.resolve(keys in data ? { [keys]: data[keys] } : {})
    if (Array.isArray(keys)) {
      const result: Record<string, unknown> = {}
      for (const key of keys) if (key in data) result[key] = data[key]
      return Promise.resolve(result)
    }
    const result: Record<string, unknown> = {}
    for (const key of Object.keys(keys)) result[key] = key in data ? data[key] : keys[key]
    return Promise.resolve(result)
  })

  const set = vi.fn((items: Record<string, unknown>) => {
    Object.assign(data, items)
    return Promise.resolve()
  })

  const remove = vi.fn((keys: string | string[]) => {
    for (const key of Array.isArray(keys) ? keys : [keys]) delete data[key]
    return Promise.resolve()
  })

  const clear = vi.fn(() => {
    for (const key of Object.keys(data)) delete data[key]
    return Promise.resolve()
  })

  return { data, get, set, remove, clear }
}

const local = createStorageArea()
const sync = createStorageArea()
const session = createStorageArea()

globalThis.chrome = {
  storage: { local, sync, session },
  runtime: {
    sendMessage: vi.fn(() => Promise.resolve(undefined)),
    onMessage: { addListener: vi.fn(), removeListener: vi.fn() },
    getURL: (path: string) => `chrome-extension://test/${path}`,
    lastError: undefined,
  },
  permissions: {
    contains: vi.fn(() => Promise.resolve(false)),
    request: vi.fn(() => Promise.resolve(false)),
  },
} as unknown as typeof chrome

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

// jsdom 没有实现 scrollIntoView / scrollTo
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {}
}
if (!window.scrollTo) {
  window.scrollTo = () => {}
}

export { local as mockLocalStorage, sync as mockSyncStorage, session as mockSessionStorage }
