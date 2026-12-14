import type { Transaction } from '../../types'
import type { StorageAdapter } from './types'

const STORAGE_KEY = 'ledger.transactions.v1'

function readAll(): Transaction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Transaction[]) : []
  } catch {
    return []
  }
}

function writeAll(items: Transaction[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
}

/** 供合并算法直接读写，避免逐条 add 产生多次写入。 */
export function readLocal(): Transaction[] {
  return readAll()
}

export function writeLocal(items: Transaction[]): void {
  writeAll(items)
}

/** 清空本机全部账单（清空数据功能用），遗留数据不保留。 */
export function clearLocalItems(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export const localAdapter: StorageAdapter = {
  async list() {
    return readAll().sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
  },
  async add(tx) {
    writeAll([...readAll(), tx])
  },
  async update(tx) {
    writeAll(readAll().map((item) => (item.id === tx.id ? tx : item)))
  },
  async remove(id) {
    writeAll(readAll().filter((item) => item.id !== id))
  },
}
