/**
 * 统计/洞察数据层：统计统一基于前端已同步的全量账单按周期计算（周/月/年同口径），
 * 账户洞察仅云端有，调 API。组件不关心数据从哪来。
 */
import type { Transaction } from '../types'
import * as api from './api'
import { totalByRange, countByRange, summarizeByCategory } from './stats'
import { periodRange, type Period } from './period'

export interface StatsSlice {
  categoryId: string
  name: string
  color: string
  amountCents: number
  percent: number
}

export interface StatsData {
  period: Period
  incomeCents: number
  expenseCents: number
  balanceCents: number
  txCount: number
  expenseCount: number
  incomeCount: number
  expenseSlices: StatsSlice[]
  incomeSlices: StatsSlice[]
}

export interface AccountInsight {
  id: string
  name: string
  type: string
  isDefault: boolean
  balanceCents: number
}

export interface InsightsData {
  totalBalanceCents: number
  accounts: AccountInsight[]
}

/** 本地按周期聚合：收支合计 + 两套分类占比（切换大类时直接用对应的一套） */
export function computeStats(items: Transaction[], period: Period): StatsData {
  const range = periodRange(period)
  const income = totalByRange(items, range, 'income')
  const expense = totalByRange(items, range, 'expense')
  const toSlice = (s: ReturnType<typeof summarizeByCategory>[number]): StatsSlice => ({
    categoryId: s.categoryId,
    name: s.name,
    color: s.color,
    amountCents: s.amountCents,
    percent: s.percent,
  })
  return {
    period,
    incomeCents: income,
    expenseCents: expense,
    balanceCents: income - expense,
    txCount: countByRange(items, range),
    expenseCount: countByRange(items, range, 'expense'),
    incomeCount: countByRange(items, range, 'income'),
    expenseSlices: summarizeByCategory(items, range, 'expense').map(toSlice),
    incomeSlices: summarizeByCategory(items, range, 'income').map(toSlice),
  }
}

/** 取账户洞察：仅云端有账户概念，本地模式返回 null */
export async function loadInsights(cloudMode: boolean): Promise<InsightsData | null> {
  if (!cloudMode) return null
  const cloud = await api.getOverview()
  return {
    totalBalanceCents: Number(cloud.totalBalanceCents),
    accounts: cloud.accounts.map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      isDefault: a.isDefault,
      balanceCents: Number(a.balanceCents),
    })),
  }
}

/** 后端账户类型 → 文案 */
export const ACCOUNT_TYPE_LABEL: Record<string, string> = {
  cash: '现金',
  bank: '银行卡',
  ewallet: '电子钱包',
  credit: '信用卡',
}
