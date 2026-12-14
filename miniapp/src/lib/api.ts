/** 小程序云端 API 客户端：与 Web 端同构，用 Taro.request 替代 fetch。 */
import Taro from '@tarojs/taro'

const API_BASE = 'https://bill.zhengsiqi.cn/api/v1'
const TOKEN_KEY = 'ledger.cloud.token.v1'

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message)
  }
}

export function getToken(): string {
  try { return Taro.getStorageSync(TOKEN_KEY) || '' } catch { return '' }
}
export function setToken(token: string): void { Taro.setStorageSync(TOKEN_KEY, token) }
export function clearToken(): void { Taro.removeStorageSync(TOKEN_KEY) }
export function isLoggedIn(): boolean { return getToken().length > 0 }

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  auth?: boolean
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true } = options
  const header: Record<string, string> = { 'Content-Type': 'application/json' }
  if (auth && getToken()) header.Authorization = `Bearer ${getToken()}`

  const res = await Taro.request({
    url: `${API_BASE}${path}`,
    method,
    header,
    data: body,
  })

  const data = res.data as { code?: string; message?: string } & T
  if (res.statusCode < 200 || res.statusCode >= 300) {
    if (res.statusCode === 401) clearToken()
    throw new ApiError(res.statusCode, data?.code ?? 'HTTP_ERROR', data?.message ?? `请求失败（${res.statusCode}）`)
  }
  return data
}

/** 微信小程序登录：把 wx.login 的 code 发给后端换 JWT。 */
export function wechatLogin(code: string, nickname?: string): Promise<{
  accessToken: string
  user: { id: string; phone: string | null; nickname?: string }
}> {
  return request('/auth/wechat/login', { method: 'POST', body: { code, nickname }, auth: false })
}

export function login(phone: string, password: string) {
  return request<{ accessToken: string; user: { id: string; phone: string } }>('/auth/login', {
    method: 'POST', body: { phone, password }, auth: false,
  })
}

export interface CloudCategory { id: string; name: string; type: string; icon: string; userId: string | null; isSystem: boolean }
export interface CloudTransaction {
  id: string; userId: string; accountId: string; categoryId: string
  type: 'expense' | 'income'; amountCents: string; note: string | null
  occurredAt: string; createdAt: string; deletedAt?: string | null
}
export interface CloudPage { items: CloudTransaction[]; total: number; page: number; pageSize: number; totalPages: number }

export function listCategories(): Promise<CloudCategory[]> { return request('/categories') }
export function listAccounts(): Promise<CloudAccountRow[]> { return request('/accounts') }
interface CloudAccountRow { id: string; name: string; type: string; isDefault: boolean; balanceCents: string }

export function listTransactions(page = 1, pageSize = 100): Promise<CloudPage> {
  return request(`/transactions?page=${page}&pageSize=${pageSize}`)
}
export async function listAllTransactions(): Promise<CloudTransaction[]> {
  const all: CloudTransaction[] = []
  let page = 1, totalPages = 1
  do {
    const result = await listTransactions(page, 100)
    all.push(...result.items)
    totalPages = result.totalPages
    page++
  } while (page <= totalPages)
  return all
}
export function createTransaction(body: {
  accountId: string; categoryId: string; type: string
  amountCents: number; note: string; occurredAt: string
}): Promise<CloudTransaction> { return request('/transactions', { method: 'POST', body }) }
export function createCategory(body: { name: string; type: string; icon: string }): Promise<CloudCategory> {
  return request('/categories', { method: 'POST', body })
}
