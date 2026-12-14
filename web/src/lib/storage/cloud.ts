import type { Transaction } from '../../types'
import * as api from '../api'
import * as cats from '../categories'
import type { StorageAdapter } from './types'

let readyPromise: Promise<void> | null = null
let defaultAccountId = ''

/** 登录后或账号切换时调用，清空缓存强制重建映射。 */
export function resetCloudState(): void {
  readyPromise = null
  defaultAccountId = ''
  cats.resetCloudCategories()
}

/**
 * 懒加载：拉一次分类与账户，注入分类注册表；本地自定义分类若云端缺失则补建，
 * 保证同步时指纹里的 categoryId 两端一致。
 */
export function ensureReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      let [categories, accounts] = await Promise.all([
        api.listCategories(),
        api.listAccounts(),
      ])

      // 拉到的私有分类先并入注册表（云端模式直接用雪花 id）
      cats.syncCloudCategories(categories)

      // 本地未登录时建的自定义分类，云端若没有同名同类型的就补建
      const cloudKeys = new Set(categories.map((c) => `${c.name}|${c.type}`))
      const localCustom = cats.localCustomCategories()
      for (const c of localCustom) {
        if (cloudKeys.has(`${c.name}|${c.type}`)) continue
        const created = await api.createCategory({
          name: c.name, type: c.type, icon: c.icon,
        })
        categories = [...categories, created]
        cloudKeys.add(`${created.name}|${created.type}`)
      }
      // 补建后重建映射
      cats.syncCloudCategories(categories)

      const defaultAccount = accounts.find((a) => a.isDefault) ?? accounts[0]
      if (!defaultAccount) throw new Error('云端没有可用账户')
      defaultAccountId = defaultAccount.id
    })().catch((err) => {
      readyPromise = null // 失败时允许下次重试
      throw err
    })
  }
  return readyPromise
}

/** 云端原始账单 -> 前端 Transaction（金额 string->number，雪花分类 id -> 前端 id） */
function toLocal(tx: api.CloudTransaction): Transaction {
  const name = tx.category?.name ?? ''
  return {
    id: tx.id,
    type: tx.type,
    amountCents: Number(tx.amountCents),
    categoryId: cats.localIdForCloud(tx.categoryId, name, tx.type),
    note: tx.note ?? '',
    occurredAt: tx.occurredAt,
    createdAt: tx.createdAt,
  }
}

export const cloudAdapter: StorageAdapter = {
  async list() {
    await ensureReady()
    const all = await api.listAllTransactions()
    return all.map(toLocal).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
  },

  async add(tx) {
    await ensureReady()
    await api.createTransaction({
      accountId: defaultAccountId,
      categoryId: cats.cloudIdFor(tx.categoryId) ?? cats.cloudIdFor('other_expense')!,
      type: tx.type,
      amountCents: tx.amountCents,
      note: tx.note,
      occurredAt: new Date(tx.occurredAt).toISOString(),
    })
  },

  async update(tx) {
    await ensureReady()
    await api.patchTransaction(tx.id, {
      amountCents: tx.amountCents,
      note: tx.note,
      type: tx.type,
      categoryId: cats.cloudIdFor(tx.categoryId) ?? cats.cloudIdFor('other_expense')!,
      // 编辑可改日期，必须把 occurredAt 一并写回云端
      occurredAt: new Date(tx.occurredAt).toISOString(),
    })
  },

  async remove(id) {
    await api.deleteTransaction(id)
  },
}
