import dayjs from 'dayjs'

// 分 → 展示字符串：3490 → "34.90"
export function centsToYuan(cents: number): string {
  return (cents / 100).toFixed(2)
}

// 金额格式规则：整数最多 7 位（不允许前导零，但允许 "0.xx"），小数最多 2 位，必须大于 0
// 注意不能用 Number() 直接转换——它会接受 "1e3"、"0x10"、带空格等非法输入
// 匹配：35 / 34.5 / 34.56 / 0.01 / 9999999.99；拒绝：01 / 1e3 / 0x10 / " 12" / 12.345
const AMOUNT_PATTERN = /^(0\.\d{1,2}|[1-9]\d{0,6}(\.\d{1,2})?)$/

/** 校验金额字符串是否合法（纯数字、整数≤7位、小数≤2位、>0） */
export function isValidAmount(input: string): boolean {
  return AMOUNT_PATTERN.test(input)
}

// 用户输入的元 → 分（整数）。
// 严格校验后才转换；乘以 100 后用 Math.round 消除浮点误差。
// 返回 null 表示非法或金额为 0。
export function yuanToCents(input: string): number | null {
  if (!isValidAmount(input)) return null
  const value = Number(input)
  const cents = Math.round(value * 100)
  // 7 位整数 + 2 位小数 = 最大 999999999 分，兜底防御
  if (!Number.isSafeInteger(cents) || cents > 999999999) return null
  return cents
}

/**
 * 输入过程中的即时过滤：只保留数字和一个小数点，最多 2 位小数、整数最多 7 位。
 * 用户在输入框里敲字母、符号时直接被拦掉，不必等到提交才报错。
 */
export function sanitizeAmountInput(raw: string): string {
  // 去掉所有非数字和非小数点字符
  let s = raw.replace(/[^\d.]/g, '')
  // 只保留第一个小数点
  const firstDot = s.indexOf('.')
  if (firstDot !== -1) {
    s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, '')
  }
  // 整数部分最多 7 位
  const [intPart, dot, decPart] = [s.split('.')[0] ?? '', s.includes('.') ? '.' : '', s.split('.')[1]]
  const intLimited = intPart.slice(0, 7)
  // 小数部分最多 2 位
  const decLimited = dot ? (decPart ?? '').slice(0, 2) : ''
  return intLimited + dot + decLimited
}

// "2026-12" → "2026年12月"
export function formatMonth(month: string): string {
  const [y, m] = month.split('-')
  return `${y}年${Number(m)}月`
}

// 当前月份 key，例如 "2026-12"
export function currentMonth(): string {
  return dayjs().format('YYYY-MM')
}

// 本地今天，格式 YYYY-MM-DD（用于日期选择器默认值）
export function todayKey(): string {
  return dayjs().format('YYYY-MM-DD')
}

/**
 * 把用户选择的日期（YYYY-MM-DD，本地日历日）转成写入 occurredAt 的 ISO 时间戳。
 * - 今天：保留当前时刻，行为与原来「随手记」一致；
 * - 其他日期：取当天本地中午 12:00，避免 UTC 与本地日历日跨天导致
 *   账单在按天分组/月度统计里落到相邻一天。
 */
export function dateToOccurredAt(date: string): string {
  if (!date || date === todayKey()) return dayjs().toISOString()
  return dayjs(date).hour(12).minute(0).second(0).millisecond(0).toISOString()
}

// 时间戳 → "12月13日 周日"
export function formatDayLabel(iso: string): string {
  const d = dayjs(iso)
  const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.day()]
  return `${d.month() + 1}月${d.date()}日 ${week}`
}

// 从 ISO 时间戳取出 "2026-12-13"，用于按天分组
export function dayKey(iso: string): string {
  return dayjs(iso).format('YYYY-MM-DD')
}
