/**
 * 动态分类注册表。
 *
 * 三类来源：
 *  1. 内置预置分类（types.ts 的 CATEGORIES），不可增删改；
 *  2. 本地自定义分类，未登录时创建，存 localStorage；
 *  3. 云端自定义分类，登录后由后端拉取/创建，存内存（雪花 id）。
 *
 * 对外统一用 allCategories() / categoryOf() 读取，避免「建了新分类却看不到」。
 * 云端模式下前端直接用雪花 id 作为分类 id；本地模式用 UUID。两种模式不互相污染。
 */
import type { Category, TxType } from '../types'
import { CATEGORIES as PRESET_CATEGORIES } from '../types'
import { newId } from './id'

const LOCAL_KEY = 'ledger.categories.custom.v1'
const PALETTE = ['#f97316', '#3b82f6', '#ec4899', '#8b5cf6', '#14b8a6', '#eab308', '#ef4444', '#0ea5e9']

/** 云端原始分类（只关心私有分类字段） */
export interface CloudCatRow {
  id: string
  name: string
  icon: string
  type: string
  isSystem: boolean
}

interface LocalCustom extends Category {
  id: string
}

let localCache: LocalCustom[] | null = null
let cloudCustom: Category[] = []
let cloudById = new Map<string, CloudCatRow>()
let cloudByKey = new Map<string, CloudCatRow>()

function key(name: string, type: string): string {
  return `${name}|${type}`
}

function loadLocal(): LocalCustom[] {
  if (localCache) return localCache
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    const parsed = raw ? (JSON.parse(raw) as LocalCustom[]) : []
    localCache = Array.isArray(parsed) ? parsed : []
  } catch {
    localCache = []
  }
  return localCache
}

function persistLocal(): void {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(loadLocal()))
}

/** 预置 + 本地自定义 + 云端自定义 */
export function allCategories(): Category[] {
  return [...PRESET_CATEGORIES, ...loadLocal(), ...cloudCustom]
}

export function categoriesOfType(type: TxType): Category[] {
  return allCategories().filter((c) => c.type === type)
}

export function findCategory(id: string): Category | undefined {
  return allCategories().find((c) => c.id === id)
}

/** 找不到时回退到「其他支出」，避免历史账单分类被删后显示异常 */
export function categoryOf(id: string): Category {
  return findCategory(id) ?? PRESET_CATEGORIES[6]
}

export function isCustom(id: string): boolean {
  return [...loadLocal(), ...cloudCustom].some((c) => c.id === id)
}

export function nameExists(name: string, type: TxType, exceptId?: string): boolean {
  return allCategories().some(
    (c) => c.type === type && c.name === name && c.id !== exceptId,
  )
}

/**
 * 编辑自定义分类时的重名校验：只和其他「自定义」分类比较。
 * 云端同步可能自动生成与预置同名的分类（如 其他/医疗），
 * 这类历史分类原本就存在，编辑图标或颜色时应允许保存，不能因为预置分类同名被拦下。
 */
export function nameExistsForEdit(name: string, type: TxType, id: string): boolean {
  return [...loadLocal(), ...cloudCustom].some(
    (c) => c.type === type && c.name === name && c.id !== id,
  )
}

/** 供界面选择的一组预设图标 */
export const ICON_CHOICES = [
  '🍚', '🚌', '🛍️', '🏠', '🎮', '💊', '🐱', '☕', '✈️', '📚', '🎁', '💪', '💰', '📈', '🏷️',
]

export function colorAt(index: number): string {
  return PALETTE[index % PALETTE.length]
}

/** 本地模式新增分类 */
export function createLocalCategory(input: {
  name: string
  icon: string
  type: TxType
  color: string
}): Category {
  const cat: LocalCustom = { id: newId(), ...input }
  loadLocal().push(cat)
  persistLocal()
  return cat
}

export function updateCategory(
  id: string,
  patch: Partial<Pick<Category, 'name' | 'icon' | 'color'>>,
): Category | null {
  const local = loadLocal().find((c) => c.id === id)
  if (local) {
    if (patch.name !== undefined) local.name = patch.name
    if (patch.icon !== undefined) local.icon = patch.icon
    if (patch.color !== undefined) local.color = patch.color
    persistLocal()
    return local
  }
  const cloud = cloudCustom.find((c) => c.id === id)
  if (cloud) {
    if (patch.name !== undefined) cloud.name = patch.name
    if (patch.icon !== undefined) cloud.icon = patch.icon
    if (patch.color !== undefined) cloud.color = patch.color
    return cloud
  }
  return null
}

export function removeCategory(id: string): boolean {
  const local = loadLocal()
  const i = local.findIndex((c) => c.id === id)
  if (i >= 0) {
    local.splice(i, 1)
    persistLocal()
    return true
  }
  const j = cloudCustom.findIndex((c) => c.id === id)
  if (j >= 0) {
    cloudCustom.splice(j, 1)
    return true
  }
  return false
}

/** 登录后拉取云端分类：注入私有分类，并建立双向映射所需的索引 */
export function syncCloudCategories(rows: CloudCatRow[]): void {
  cloudById = new Map(rows.map((r) => [r.id, r]))
  cloudByKey = new Map()
  for (const r of rows) cloudByKey.set(key(r.name, r.type), r)

  // 与预置分类同名的云端分类是同步时给预置分类补建的映射，
  // 不再作为「自定义分类」重复展示（否则记账页会出现两个「其他」/「医疗」）。
  const presetKeys = new Set(PRESET_CATEGORIES.map((c) => key(c.name, c.type)))
  cloudCustom = rows
    .filter((r) => !r.isSystem && (r.type === 'expense' || r.type === 'income'))
    .filter((r) => !presetKeys.has(key(r.name, r.type)))
    .map((r) => {
      // 若本地已有同名同类型的自定义分类，沿用本地 id，保证账单里引用不失效
      const local = loadLocal().find((c) => c.type === r.type && c.name === r.name)
      return {
        id: local?.id ?? r.id,
        name: r.name,
        icon: r.icon || '🏷️',
        type: r.type as TxType,
        color: local?.color ?? '#8b5cf6',
      }
    })
}

export function resetCloudCategories(): void {
  cloudCustom = []
  cloudById = new Map()
  cloudByKey = new Map()
}

/** 本地未登录时创建的自定义分类（补建到云端用） */
export function localCustomCategories(): Category[] {
  return [...loadLocal()]
}

/**
 * 云端分类雪花 id -> 前端稳定 id。
 * 前端 id 保持一致（预置 'food'、本地 UUID、云端独有雪花），
 * 才能保证同步指纹两端对得上。
 */
export function localIdForCloud(cloudId: string, name: string, type: string): string {
  const row = cloudById.get(cloudId) ?? { id: cloudId, name, type, isSystem: false }
  // 按「名称+类型」在已注册分类里找对应 id，预置优先
  const matched = allCategories().find((c) => c.name === row.name && c.type === row.type)
  return matched?.id ?? cloudId
}

/** 前端分类 id -> 云端雪花 id；找不到时返回 null，由调用方补建或回退 */
export function cloudIdFor(localId: string): string | null {
  // 云端独有分类的 id 本身就是雪花 id
  if (cloudById.has(localId)) return localId
  const cat = findCategory(localId)
  if (!cat) return null
  return cloudByKey.get(key(cat.name, cat.type))?.id ?? null
}

/** 未登录清空本机数据时一并清掉自定义分类 */
export function clearLocalCategories(): void {
  localCache = []
  localStorage.removeItem(LOCAL_KEY)
}
