const cacheName = 'diego-private-v1'

function openCache() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(cacheName, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('snapshots')
      const writes = request.result.createObjectStore('writes', { keyPath: 'p_mutation' })
      writes.createIndex('owner', 'owner')
      request.result.createObjectStore('drafts')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function transact(table, mode, run) {
  const database = await openCache()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(table, mode)
      const request = run(transaction.objectStore(table))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error ?? new Error('No se pudo guardar en este dispositivo.'))
    })
  } finally {
    database.close()
  }
}

export const readSnapshot = (owner) => transact('snapshots', 'readonly', (table) => table.get(owner))
export const writeSnapshot = (owner, snapshot) => transact('snapshots', 'readwrite', (table) => table.put(snapshot, owner))
export const deleteSnapshot = (owner) => transact('snapshots', 'readwrite', (table) => table.delete(owner))
export const readWrites = (owner) => transact('writes', 'readonly', (table) => table.index('owner').getAll(owner))
export const queueWrites = (writes) => transact('writes', 'readwrite', (table) => {
  // One IndexedDB transaction, including the final request returned to transact.
  const requests = writes.map(write => table.add(write))
  return requests.at(-1)
})
export const removeWrite = (mutation) => transact('writes', 'readwrite', (table) => table.delete(mutation))
export const readTimer = (owner) => transact('drafts', 'readonly', (table) => table.get(owner))
export const writeTimer = (owner, value) => transact('drafts', 'readwrite', (table) => value ? table.put(value, owner) : table.delete(owner))

const importDemoKey = (owner) => 'synthetic-import:' + owner
export const readImportDemo = (owner) => transact('drafts', 'readonly', (table) => table.get(importDemoKey(owner)))

export async function changeImportDemo(owner, apply) {
  const database = await openCache()
  const key = importDemoKey(owner)
  try {
    return await new Promise((resolve, reject) => {
      const tx = database.transaction('drafts', 'readwrite')
      const table = tx.objectStore('drafts')
      const request = table.get(key)
      let result
      let failure
      request.onsuccess = () => {
        try {
          result = apply(request.result)
          table.put(result, key)
        } catch (error) {
          failure = error
          tx.abort()
        }
      }
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('No se pudo guardar el lote de prueba.'))
    })
  } finally {
    database.close()
  }
}
