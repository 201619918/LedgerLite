// 把 packages/shared/src 的纯逻辑同步到小程序 src/shared，
// 保证跨端共用同一份算法来源（构建时 Taro 只编译 src 内的文件）。
const fs = require('fs')
const path = require('path')

const from = path.resolve(__dirname, '../../../packages/shared/src')
const to = path.resolve(__dirname, '../src/shared')

fs.mkdirSync(to, { recursive: true })
const files = fs.readdirSync(from).filter((f) => f.endsWith('.ts'))
for (const f of files) {
  fs.copyFileSync(path.join(from, f), path.join(to, f))
  console.log('synced', f)
}
