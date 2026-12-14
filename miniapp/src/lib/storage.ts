/** 小程序本地存储：与 Web 端 localStorage 版同构，键名一致以便数据口径统一。 */
import Taro from '@tarojs/taro'
import type { Transaction } from '../shared/types'

const TX_KEY = 'ledger.transactions.v1'
const TOMBSTONE_KEY = 'ledger.deleted.fingerprints.v1'
const CAT_KEY = 'ledger.categories.custom.v1'

export function readLocal(): Transaction[] {
  try { return Taro.getStorageSync(TX_KEY) || [] } catch { return [] }
}
export function writeLocal(items: Transaction[]): void {
  Taro.setStorageSync(TX_KEY, items)
}
export function readTombstones(): string[] {
  try { return Taro.getStorageSync(TOMBSTONE_KEY) || [] } catch { return [] }
}
export function addTombstone(fp: string): void {
  const set = new Set(readTombstones())
  set.add(fp)
  Taro.setStorageSync(TOMBSTONE_KEY, [...set])
}
export function clearTombstones(): void { Taro.removeStorageSync(TOMBSTONE_KEY) }
export function readCustomCategories<T>(): T[] {
  try { return Taro.getStorageSync(CAT_KEY) || [] } catch { return [] }
}
export function writeCustomCategories<T>(cats: T[]): void {
  Taro.setStorageSync(CAT_KEY, cats)
}
export function clearAllLocal(): void {
  Taro.removeStorageSync(TX_KEY)
  Taro.removeStorageSync(TOMBSTONE_KEY)
  Taro.removeStorageSync(CAT_KEY)
}
