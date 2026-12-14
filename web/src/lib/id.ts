/**
 * 生成前端账单 ID。
 *
 * crypto.randomUUID() 只在安全上下文（HTTPS 或 localhost）可用。
 * 应用通过明文 HTTP + IP 访问时（如 http://120.24.224.195），
 * 浏览器里 crypto.randomUUID 是 undefined，直接调用会抛 TypeError，
 * 表现就是点击「记一笔」提交后没有任何反应。
 *
 * 这里做能力检测，不支持时用 Math.random 兜底，生成 UUID v4 风格字符串，
 * 格式与 randomUUID 完全一致（36 位），保证任意部署环境都能正常记账。
 */
export function newId(): string {
  const c = globalThis.crypto as Crypto | undefined
  if (c && typeof c.randomUUID === 'function') {
    return c.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0
    const v = ch === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
