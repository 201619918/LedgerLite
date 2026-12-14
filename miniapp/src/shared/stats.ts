import type { Transaction, TxType, Category } from './types'
import { getCategory } from './types'
import { dayKey } from './money'
import type { DayRange } from './period'

/**
 * 分类解析器由使用方注入：
 * - Web 端传入 categories.categoryOf（含本地/云端自定义分类）；
 * - 小程序端传入自己的注册表查询函数。
 * 共享层不碰任何存储，保证跨端可复用。
 */
export type CategoryResolver = (id: string) => Category

// 按天分组：{ '2026-12-13': [tx, ...], ... }
export function groupByDay(items: Transaction[]): Map<string, Transaction[]> {
  const groups = new Map<string, Transaction[]>()
  for (const tx of items) {
    const key = dayKey(tx.occurredAt)
    const bucket = groups.get(key) ?? []
    bucket.push(tx)
    groups.set(key, bucket)
  }
  return groups
}

export interface CategorySlice {
  categoryId: string
  name: string
  color: string
  amountCents: number
  percent: number
}

/** 一条账单的本地日历日是否落在周期内（闭区间） */
export function inRange(tx: Transaction, range: DayRange): boolean {
  const day = dayKey(tx.occurredAt)
  return day >= range.from && day <= range.to
}

/** 按分类汇总某区间的支出或收入，按金额倒序返回占比切片。 */
export function summarizeByCategory(
  items: Transaction[],
  range: DayRange,
  type: TxType,
  resolve: CategoryResolver = getCategory,
): CategorySlice[] {
  const scoped = items.filter((tx) => tx.type === type && inRange(tx, range))
  const total = scoped.reduce((sum, tx) => sum + tx.amountCents, 0)
  const byCategory = new Map<string, number>()
  for (const tx of scoped) {
    byCategory.set(tx.categoryId, (byCategory.get(tx.categoryId) ?? 0) + tx.amountCents)
  }
  return [...byCategory.entries()]
    .map(([categoryId, amountCents]) => {
      const cat = resolve(categoryId)
      return {
        categoryId,
        name: cat.name,
        color: cat.color,
        amountCents,
        percent: total === 0 ? 0 : (amountCents / total) * 100,
      }
    })
    .sort((a, b) => b.amountCents - a.amountCents)
}

export function totalByRange(items: Transaction[], range: DayRange, type: TxType): number {
  return items
    .filter((tx) => tx.type === type && inRange(tx, range))
    .reduce((sum, tx) => sum + tx.amountCents, 0)
}

export function countByRange(items: Transaction[], range: DayRange, type?: TxType): number {
  return items.filter(
    (tx) => inRange(tx, range) && (type === undefined || tx.type === type),
  ).length
}
