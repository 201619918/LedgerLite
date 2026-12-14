import type { Transaction } from '../types'
import * as api from './api'
import * as cats from './categories'
import { readLocal, writeLocal } from './storage/local'
import { planMerge, mergePullIntoLocal, clearTombstones, type MergePlan } from './merge'

interface IdMaps {
  toCloud: Map<string, string>  // 前端分类 id -> 雪花 id
  accountId: string
}

/** 一次拉取分类与账户，建立完整映射，避免循环内重复请求。 */
async function loadIdMaps(): Promise<IdMaps> {
  let [categories, accounts] = await Promise.all([
    api.listCategories(),
    api.listAccounts(),
  ])
  cats.syncCloudCategories(categories)
  const toCloud = new Map<string, string>()

  // 云端缺失的前端分类（含本地自定义）补建为私有分类，保证映射完整
  const cloudKeys = new Set(categories.map((c) => `${c.name}|${c.type}`))
  for (const local of cats.allCategories()) {
    const k = `${local.name}|${local.type}`
    const cloud = categories.find((c) => `${c.name}|${c.type}` === k)
    if (cloud) {
      toCloud.set(local.id, cloud.id)
    } else {
      const created = await api.request<{ id: string }>('/categories', {
        method: 'POST',
        body: { name: local.name, type: local.type, icon: local.icon },
      })
      toCloud.set(local.id, created.id)
      cloudKeys.add(k)
      categories = [...categories, { ...created, name: local.name, type: local.type, icon: local.icon, userId: null, isSystem: false } as api.CloudCategory]
    }
  }
  cats.syncCloudCategories(categories)

  const account = accounts.find((a) => a.isDefault) ?? accounts[0]
  if (!account) throw new Error('云端没有可用账户')
  return { toCloud, accountId: account.id }
}

/** 云端原始账单 -> 前端 Transaction，分类映射为前端稳定 id，指纹才对得上。 */
function cloudToLocal(tx: api.CloudTransaction): Transaction {
  return {
    id: tx.id,
    type: tx.type,
    amountCents: Number(tx.amountCents),
    categoryId: cats.localIdForCloud(tx.categoryId, tx.category?.name ?? '', tx.type),
    note: tx.note ?? '',
    occurredAt: tx.occurredAt,
    createdAt: tx.createdAt,
  }
}

/** 转换云端账单前先加载分类映射，保证 categoryId 能被还原成前端稳定 id。 */
async function loadCloudAsLocal(): Promise<Transaction[]> {
  const categories = await api.listCategories()
  cats.syncCloudCategories(categories)
  const rows = await api.listAllTransactions()
  return rows.map(cloudToLocal)
}

/** 同步预览：只读，不产生任何写入。 */
export async function previewSync(): Promise<MergePlan> {
  const [local, cloud] = await Promise.all([
    Promise.resolve(readLocal()),
    loadCloudAsLocal(),
  ])
  return planMerge(local, cloud)
}

/** 执行同步：上传本地新增 -> 拉回云端独有 -> 软删墓碑命中 -> 清空墓碑。 */
export async function executeSync(plan: MergePlan): Promise<void> {
  const maps = await loadIdMaps()

  for (const tx of plan.toUpload) {
    await api.createTransaction({
      accountId: maps.accountId,
      categoryId: maps.toCloud.get(tx.categoryId) ?? maps.toCloud.get('other_expense')!,
      type: tx.type,
      amountCents: tx.amountCents,
      note: tx.note,
      occurredAt: new Date(tx.occurredAt).toISOString(),
    })
  }

  writeLocal(mergePullIntoLocal(readLocal(), plan.toPull))

  for (const tx of plan.toSoftDelete) {
    await api.deleteTransaction(tx.id)
  }

  clearTombstones()
}

/** 关闭开关：把云端最新数据合并回本地，不上传、不删除云端。 */
export async function pullBackToLocal(): Promise<number> {
  const cloud = await loadCloudAsLocal()
  const merged = mergePullIntoLocal(readLocal(), cloud)
  const added = merged.length - readLocal().length
  writeLocal(merged)
  return added
}
