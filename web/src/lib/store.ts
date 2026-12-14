import type { Transaction, Category, TxType } from '../types'
import { localAdapter, clearLocalItems } from './storage/local'
import { cloudAdapter, ensureReady, resetCloudState } from './storage/cloud'
import { clearTombstones } from './merge'
import * as cats from './categories'
import * as api from './api'
import type { StorageAdapter, StorageMode } from './storage/types'

const MODE_KEY = 'ledger.storage.mode.v1'

export function getMode(): StorageMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'cloud' ? 'cloud' : 'local'
  } catch {
    return 'local'
  }
}

export function setMode(mode: StorageMode): void {
  localStorage.setItem(MODE_KEY, mode)
  if (mode === 'local') resetCloudState()
}

function active(): StorageAdapter {
  return getMode() === 'cloud' ? cloudAdapter : localAdapter
}

/** 组件层唯一入口，签名保持不变。 */
export function list(): Promise<Transaction[]> {
  return active().list()
}
export function add(tx: Transaction): Promise<void> {
  return active().add(tx)
}
export function update(tx: Transaction): Promise<void> {
  return active().update(tx)
}
export function remove(id: string): Promise<void> {
  return active().remove(id)
}

/** 清空本机数据：账单 + 删除墓碑 + 本地自定义分类一并清除。 */
export function clearLocalData(): void {
  clearLocalItems()
  clearTombstones()
  cats.clearLocalCategories()
}

// ---- 分类：双模式统一入口 ----

/** 读取全部分类（预置 + 自定义）；云端模式会先确保分类已拉取。 */
export async function listCategories(): Promise<Category[]> {
  if (getMode() === 'cloud') await ensureReady()
  return cats.allCategories()
}

export interface CategoryInput {
  name: string
  icon: string
  type: TxType
  color: string
}

export async function addCategory(input: CategoryInput): Promise<Category> {
  if (getMode() === 'cloud') {
    await ensureReady()
    const row = await api.createCategory({
      name: input.name, type: input.type, icon: input.icon,
    })
    cats.syncCloudCategories(await api.listCategories())
    return {
      id: row.id, name: row.name, icon: row.icon || input.icon,
      type: input.type, color: input.color,
    }
  }
  return cats.createLocalCategory(input)
}

export async function editCategory(
  id: string,
  patch: Partial<Pick<Category, 'name' | 'icon' | 'color'>>,
): Promise<void> {
  if (getMode() === 'cloud') {
    await api.updateCategory(id, patch)
    cats.syncCloudCategories(await api.listCategories())
    // 改名后重新拉取账单，让本地账单的分类 id 映射到最新名称
  } else {
    cats.updateCategory(id, patch)
  }
}

export async function removeCategory(id: string): Promise<void> {
  if (getMode() === 'cloud') {
    await api.deleteCategory(id)
    cats.syncCloudCategories(await api.listCategories())
  } else {
    cats.removeCategory(id)
  }
}

/** 供分类管理页判断是否可删：某分类下是否有账单。 */
export function countByCategory(items: Array<{ categoryId: string }>, id: string): number {
  return items.filter((tx) => tx.categoryId === id).length
}
