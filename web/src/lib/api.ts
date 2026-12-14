/**
 * 云端 API 客户端。
 * 统一处理 baseURL、JWT 存取、错误码，业务模块只管调方法。
 */

// 同源相对路径：本地由 Vite proxy 转发，服务器由 Nginx 反代到后端容器。
// 可用 VITE_API_BASE_URL 覆盖（如调试直连某台后端）。
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'
const TOKEN_KEY = 'ledger.cloud.token.v1'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

export function getToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

export function isLoggedIn(): boolean {
  return getToken().length > 0
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  auth?: boolean
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true } = options
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (auth && getToken()) headers.Authorization = `Bearer ${getToken()}`

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const text = await res.text()
  let json: unknown
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = text
  }

  if (!res.ok) {
    const err = json as { code?: string; message?: string } | null
    if (res.status === 401) clearToken()
    throw new ApiError(
      res.status,
      err?.code ?? 'HTTP_ERROR',
      err?.message ?? `请求失败（${res.status}）`,
    )
  }
  return json as T
}

// ---- 认证 ----
export interface AuthResult {
  accessToken: string
  user: { id: string; phone: string }
}

export function login(phone: string, password: string): Promise<AuthResult> {
  return request('/auth/login', { method: 'POST', body: { phone, password }, auth: false })
}

export function register(phone: string, password: string, nickname?: string): Promise<AuthResult> {
  return request('/auth/register', {
    method: 'POST',
    body: { phone, password, nickname },
    auth: false,
  })
}

// ---- 后端原始结构（BigInt 字段均为字符串）----
export interface CloudCategory {
  id: string
  name: string
  type: string
  icon: string
  userId: string | null
  isSystem: boolean
}

export interface CloudAccount {
  id: string
  name: string
  type: string
  isDefault: boolean
  balanceCents: string
}

export interface CloudTransaction {
  id: string
  userId: string
  accountId: string
  categoryId: string
  type: 'expense' | 'income'
  amountCents: string
  note: string | null
  occurredAt: string
  createdAt: string
  deletedAt?: string | null
  account?: { id: string; name: string; type: string }
  category?: { id: string; name: string; type: string; icon: string }
}

export interface CloudPage {
  items: CloudTransaction[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export function listCategories(): Promise<CloudCategory[]> {
  return request('/categories')
}

/** 创建私有分类。icon 传 emoji；后端只做长度校验，语义由前端解释。 */
export function createCategory(body: {
  name: string
  type: string
  icon: string
  sortOrder?: number
}): Promise<CloudCategory> {
  return request('/categories', { method: 'POST', body })
}

export function updateCategory(
  id: string,
  body: { name?: string; type?: string; icon?: string },
): Promise<CloudCategory> {
  return request(`/categories/${id}`, { method: 'PATCH', body })
}

export async function deleteCategory(id: string): Promise<void> {
  await request(`/categories/${id}`, { method: 'DELETE' })
}

export function listAccounts(): Promise<CloudAccount[]> {
  return request('/accounts')
}

export function listTransactions(page = 1, pageSize = 100): Promise<CloudPage> {
  return request(`/transactions?page=${page}&pageSize=${pageSize}`)
}

/** 后端单页上限 100，循环翻页取全量，用于合并。 */
export async function listAllTransactions(): Promise<CloudTransaction[]> {
  const all: CloudTransaction[] = []
  let page = 1
  let totalPages = 1
  do {
    const result = await listTransactions(page, 100)
    all.push(...result.items)
    totalPages = result.totalPages
    page++
  } while (page <= totalPages)
  return all
}

export function createTransaction(body: {
  accountId: string
  categoryId: string
  type: string
  amountCents: number
  note: string
  occurredAt: string
}): Promise<CloudTransaction> {
  return request('/transactions', { method: 'POST', body })
}

export function patchTransaction(
  id: string,
  body: Partial<{
    amountCents: number
    note: string
    type: string
    categoryId: string
    occurredAt: string
  }>,
): Promise<CloudTransaction> {
  return request(`/transactions/${id}`, { method: 'PATCH', body })
}

export async function deleteTransaction(id: string): Promise<void> {
  await request(`/transactions/${id}`, { method: 'DELETE' })
}

// ---- 统计与账户洞察 ----
export interface CloudCategorySlice {
  categoryId: string
  name: string
  icon: string
  type: 'expense' | 'income'
  amountCents: string
  percent: number
}

export interface CloudMonthlyStats {
  month: string
  incomeCents: string
  expenseCents: string
  balanceCents: string
  txCount: number
  categories: CloudCategorySlice[]
}

export interface CloudOverview {
  totalBalanceCents: string
  accountCount: number
  accounts: Array<{
    id: string
    name: string
    type: string
    isDefault: boolean
    balanceCents: string
  }>
}

export function getMonthlyStats(month: string): Promise<CloudMonthlyStats> {
  return request(`/stats/monthly?month=${encodeURIComponent(month)}`)
}

export function getOverview(): Promise<CloudOverview> {
  return request('/stats/overview')
}
