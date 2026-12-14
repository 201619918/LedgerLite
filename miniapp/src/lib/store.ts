/** 小程序状态层：账单本地优先，登录后可拉取云端合并。复用 shared 的指纹算法。 */
import Taro from '@tarojs/taro'
import type { Transaction, Category } from '../shared/types'
import { CATEGORIES } from '../shared/types'
import { fingerprint, planMerge, mergePullIntoLocal } from '../shared/merge'
import * as api from './api'
import * as storage from './storage'

let transactions: Transaction[] = storage.readLocal()
let categories: Category[] = [...CATEGORIES, ...storage.readCustomCategories<Category>()]
const listeners = new Set<() => void>()

function emit() { listeners.forEach((fn) => fn()) }
export function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export function getSnapshot() {
  return { transactions, categories, loggedIn: api.isLoggedIn() }
}

export function categoryOf(id: string): Category {
  return categories.find((c) => c.id === id) ?? CATEGORIES[6]
}
export function categoriesOfType(type: 'expense' | 'income'): Category[] {
  return categories.filter((c) => c.type === type)
}

export function addTransaction(tx: Transaction): void {
  transactions = [tx, ...transactions]
  storage.writeLocal(transactions)
  emit()
}
export function updateTransaction(tx: Transaction): void {
  transactions = transactions.map((t) => (t.id === tx.id ? tx : t))
  storage.writeLocal(transactions)
  emit()
}
export function removeTransaction(id: string): void {
  const tx = transactions.find((t) => t.id === id)
  if (tx) storage.addTombstone(fingerprint(tx))
  transactions = transactions.filter((t) => t.id !== id)
  storage.writeLocal(transactions)
  emit()
}
export function addCategory(cat: Category): void {
  categories = [...categories, cat]
  storage.writeCustomCategories(categories.filter((c) => !CATEGORIES.some((p) => p.id === c.id)))
  emit()
}

export function newId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

/**
 * 微信登录：code 换 JWT，然后把云端账单与本地合并。
 * 分类 ID 双向映射是关键——本地用 'food' 等稳定 id，云端用雪花 id，
 * 只有统一到本地 id，指纹才能两端对上，避免重复账单。
 */
export async function wechatLogin(): Promise<void> {
  const loginRes = await Taro.login()
  if (!loginRes.code) throw new Error('微信登录失败：无法获取 code')
  const result = await api.wechatLogin(loginRes.code)
  api.setToken(result.accessToken)

  // 1. 拉分类和账户，补建缺失分类，建立 本地id -> 云端雪花id 映射
  let cloudCats = await api.listCategories()
  const accounts = await api.listAccounts()
  const localCats = storage.readCustomCategories<Category>()
  const toCloud = new Map<string, string>()
  const byKey = new Map(cloudCats.map((c) => [`${c.name}|${c.type}`, c]))

  for (const local of categories) {
    const cloud = byKey.get(`${local.name}|${local.type}`)
    if (cloud) {
      toCloud.set(local.id, cloud.id)
    } else {
      const created = await api.createCategory({ name: local.name, type: local.type, icon: local.icon })
      toCloud.set(local.id, created.id)
      cloudCats = [...cloudCats, created]
      byKey.set(`${local.name}|${local.type}`, created)
    }
  }
  // 云端私有分类并入本地注册表
  const synced = cloudCats
    .filter((c) => !c.isSystem && (c.type === 'expense' || c.type === 'income'))
    .filter((c) => !categories.some((x) => x.name === c.name && x.type === c.type))
    .map((c) => ({
      id: c.id, name: c.name, icon: c.icon || '🏷️',
      type: c.type as 'expense' | 'income', color: '#8b5cf6',
    }))
  categories = [...categories, ...synced]
  storage.writeCustomCategories([...localCats, ...synced])

  // 2. 云端账单 -> 本地结构，按分类 id 还原成稳定 id（指纹才对得上）
  const cloud = await api.listAllTransactions()
  const cloudLocal: Transaction[] = cloud.map((c) => {
    const localCat = categories.find((x) => x.name === (c as any).category?.name && x.type === c.type)
    return {
      id: c.id, type: c.type, amountCents: Number(c.amountCents),
      categoryId: localCat?.id ?? c.categoryId,
      note: c.note ?? '', occurredAt: c.occurredAt, createdAt: c.createdAt,
    }
  })
  const plan = planMerge(transactions, cloudLocal, storage.readTombstones())

  // 3. 本地独有账单上传，账户用默认账户，分类反查雪花 id
  const account = accounts.find((a) => a.isDefault) ?? accounts[0]
  if (!account) throw new Error('云端没有可用账户')
  for (const tx of plan.toUpload) {
    const cloudId = toCloud.get(tx.categoryId)
    if (!cloudId) continue
    await api.createTransaction({
      accountId: account.id, categoryId: cloudId, type: tx.type,
      amountCents: tx.amountCents, note: tx.note, occurredAt: tx.occurredAt,
    })
  }

  // 4. 云端独有账单拉回本地，清空墓碑
  transactions = mergePullIntoLocal(transactions, plan.toPull, storage.readTombstones())
  storage.writeLocal(transactions)
  storage.clearTombstones()
  emit()
}

export function logout(): void {
  api.clearToken()
  emit()
}
