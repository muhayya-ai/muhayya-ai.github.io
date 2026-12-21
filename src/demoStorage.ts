const PREFIX = 'muhayya-local-v2:'
const EXPIRY = PREFIX + 'expires'
const DB_NAME = 'muhayya-local-images-v2'
const DURATION = 24 * 60 * 60 * 1000

let expiryTimer: ReturnType<typeof setTimeout> | undefined

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)

    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('images')) {
        request.result.createObjectStore('images')
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function imageOperation<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {

  const db = await openDB()

  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction('images', mode)
      const request = action(transaction.objectStore('images'))

      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}

export const localImages = {
  get: (id: number) =>
    imageOperation<Blob | undefined>(
      'readonly', store => store.get(id)
    ),

  set: (id: number, image: Blob) =>
    imageOperation('readwrite', store => store.put(image, id)),

  delete: (id: number) =>
    imageOperation('readwrite', store => store.delete(id)),

  clear: () =>
    imageOperation('readwrite', store => store.clear())
}

export function readLocal<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(PREFIX + key)
    return value === null ? fallback : JSON.parse(value) as T
  } catch {
    return fallback
  }
}

export function removeLocal(key: string) { localStorage.removeItem(PREFIX + key) }

export function writeLocal(key: string, value: unknown) {
  localStorage.setItem(PREFIX + key, JSON.stringify(value))
}

export function getDemoToken(): string | null {
  const expires = Number(localStorage.getItem(EXPIRY))

  if (expires <= Date.now()) return null

  return readLocal<string | null>('token', null)
}

export function setDemoToken(token: string | null) {
  if (token === null) {
    localStorage.removeItem(PREFIX + 'token')
    return
  }

  if (!localStorage.getItem(EXPIRY)) {
    localStorage.setItem(
      EXPIRY,
      String(Date.now() + DURATION)
    )
  }

  writeLocal('token', token)
  scheduleExpiry()
}

export async function clearDemoData() {
  clearTimeout(expiryTimer)

  await localImages.clear()

  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(PREFIX)) {
      localStorage.removeItem(key)
    }
  }

  for (const key of [
    'muhayya-token',
    'muhayya-demo-token',
    'muhayya-admin-token',
    'muhayya-assessment-return'
  ]) {
    sessionStorage.removeItem(key)
  }
}

function scheduleExpiry() {
  clearTimeout(expiryTimer)

  const expires = Number(localStorage.getItem(EXPIRY))

  if (!expires) return

  expiryTimer = setTimeout(async () => {
    await clearDemoData()
    location.reload()
  }, Math.max(0, expires - Date.now()))
}

export async function initializeDemoStorage() {
  const expires = Number(localStorage.getItem(EXPIRY))

  if (!expires || expires <= Date.now()) {
    await clearDemoData()
  } else {
    scheduleExpiry()
  }
}

