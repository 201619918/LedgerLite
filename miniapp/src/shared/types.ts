// 交易类型：支出 / 收入
export type TxType = 'expense' | 'income'

// 一条账单记录
export interface Transaction {
  id: string;
  type: TxType;
  // 金额以「分」为单位的整数存储，例如 3490 表示 ¥34.90。
  // 绝不用浮点数存钱，否则 0.1 + 0.2 这类误差会在对账时暴露。
  amountCents: number;
  categoryId: string;
  note: string;
  // 带时区的时间戳（ISO 8601），显示时才格式化成本地日期
  occurredAt: string;
  createdAt: string;
}

// 分类元数据
export interface Category {
  id: string;
  name: string;
  icon: string;
  type: TxType;
  color: string;
}

// 预置分类。用户自定义分类后续可存入数据库，这里先内置。
export const CATEGORIES: Category[] = [
  { id: 'food', name: '餐饮', icon: '🍚', type: 'expense', color: '#f97316' },
  { id: 'transport', name: '交通', icon: '🚌', type: 'expense', color: '#3b82f6' },
  { id: 'shopping', name: '购物', icon: '🛍️', type: 'expense', color: '#ec4899' },
  { id: 'housing', name: '居住', icon: '🏠', type: 'expense', color: '#8b5cf6' },
  { id: 'entertainment', name: '娱乐', icon: '🎮', type: 'expense', color: '#14b8a6' },
  { id: 'health', name: '医疗', icon: '💊', type: 'expense', color: '#ef4444' },
  { id: 'other_expense', name: '其他', icon: '📦', type: 'expense', color: '#6b7280' },
  { id: 'salary', name: '工资', icon: '💰', type: 'income', color: '#22c55e' },
  { id: 'bonus', name: '奖金', icon: '🎁', type: 'income', color: '#84cc16' },
  { id: 'invest', name: '理财', icon: '📈', type: 'income', color: '#0ea5e9' },
  { id: 'other_income', name: '其他', icon: '📥', type: 'income', color: '#64748b' },
]

export function getCategory(id: string): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[6]
}
