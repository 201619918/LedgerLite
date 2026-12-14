/* 流水账 Service Worker：应用外壳离线可用，API 永不缓存。 */
const CACHE = 'ledgerlite-shell-v1'
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
]

const scopeUrl = () => self.registration.scope

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(SHELL.map((u) => new URL(u, scopeUrl())))
      // index.html 里的 JS/CSS 带构建 hash，运行时解析出来一并预缓存
      try {
        const res = await fetch(new URL('./index.html', scopeUrl()))
        if (res.ok) {
          const html = await res.text()
          const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1])
          await Promise.all(assets.map((a) => cache.add(new URL(a, scopeUrl())).catch(() => {})))
        }
      } catch (_) {
        // 首次安装网络异常时不阻断，后续静态请求会按需缓存
      }
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((k) => k.startsWith('ledgerlite-') && k !== CACHE)
          .map((k) => caches.delete(k)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // 接口请求不缓存：登录态、余额、同步数据必须实时，离线时直接失败由前端本地模式兜底
  if (url.pathname.startsWith('/api/')) return

  // 页面导航：网络优先，离线回退到缓存的 index.html（SPA 可离线打开）
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req)
          if (res.ok) {
            const cache = await caches.open(CACHE)
            cache.put(new URL('./index.html', scopeUrl()), res.clone())
          }
          return res
        } catch (_) {
          const cached = await caches.match(new URL('./index.html', scopeUrl()))
          return cached || Response.error()
        }
      })(),
    )
    return
  }

  // 静态资源：缓存优先，未命中则请求并缓存（新 hash 资源自动进入缓存）
  event.respondWith(
    (async () => {
      const hit = await caches.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok) {
        const cache = await caches.open(CACHE)
        cache.put(req, res.clone())
      }
      return res
    })(),
  )
})

// 新版本 sw.js 安装后由页面调用，立即接管
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})
