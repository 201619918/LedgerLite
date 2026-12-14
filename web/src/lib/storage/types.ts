import type { Transaction } from '../../types'

/** 两种存储模式共同遵循的接口，组件层只认这 4 个方法。 */
export interface StorageAdapter {
  list(): Promise<Transaction[]>
  add(tx: Transaction): Promise<void>
  update(tx: Transaction): Promise<void>
  remove(id: string): Promise<void>
}

export type StorageMode = 'local' | 'cloud'
