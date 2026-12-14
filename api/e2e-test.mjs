// 迭代二集成测试：注册 -> 账户 -> 分类 -> 账单 CRUD -> 软删 -> 行隔离 -> 校验
// 登录账号已改为手机号；金额上限校验纳入测试
// 用完即删，测试用户与数据会清理
const BASE = 'http://localhost:3000/api/v1'
const PHONE = '13700000001'
const OTHER_PHONE = '13700000002'
const PASSWORD = 'test123456'

let token = ''
let pass = 0
let fail = 0

async function req(method, path, body, useToken = true) {
  const headers = { 'Content-Type': 'application/json' }
  if (useToken && token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let json
  try { json = JSON.parse(text) } catch { json = text }
  return { status: res.status, body: json }
}

function check(name, cond, detail) {
  if (cond) { pass++; console.log(`  PASS ${name}`) }
  else { fail++; console.log(`  FAIL ${name} :: ${JSON.stringify(detail)}`) }
}

async function main() {
  console.log('=== 0. 手机号注册/登录 ===')
  let r = await req('POST', '/auth/register', { phone: PHONE, password: PASSWORD, nickname: 'E2E' }, false)
  check('手机号注册成功', r.status === 201 || r.status === 200, r)
  token = r.body.accessToken || r.body.data?.accessToken || ''
  check('拿到 JWT', token.length > 50, r.body)
  check('响应用 phone 而非 email', r.body?.user?.phone === PHONE && r.body?.user?.email === undefined, r.body)
  const userId = r.body.user?.id

  r = await req('POST', '/auth/login', { phone: PHONE, password: PASSWORD }, false)
  check('手机号登录成功', r.status === 201 || r.status === 200, r)

  r = await req('POST', '/auth/login', { phone: PHONE, password: 'wrongpass' }, false)
  check('错误密码被拒(401)', r.status === 401, r)

  r = await req('POST', '/auth/register', { phone: '12345', password: PASSWORD }, false)
  check('非法手机号被拒(400)', r.status === 400, r)

  r = await req('POST', '/auth/register', { phone: PHONE, password: PASSWORD }, false)
  check('重复手机号被拒(409)', r.status === 409, r)

  console.log('=== 1. 账户 ===')
  r = await req('GET', '/accounts')
  check('账户列表返回数组', Array.isArray(r.body), r.body)
  check('默认账户已自动创建', r.body.length === 1 && r.body[0].isDefault, r.body)
  check('余额为字符串(序列化修复验证)', typeof r.body[0]?.balanceCents === 'string', r.body[0])
  const defaultAccount = r.body[0]

  r = await req('POST', '/accounts', { name: '招商银行', type: 'bank' })
  check('创建账户成功', r.status === 201, r)
  const bankAccount = r.body

  r = await req('POST', '/accounts', { name: '招商银行', type: 'bank' })
  check('账户名重复被拒(409)', r.status === 409, r)

  console.log('=== 2. 分类 ===')
  r = await req('GET', '/categories')
  check('公共分类列表非空', Array.isArray(r.body) && r.body.length > 0, r.body)
  const expenseCat = r.body.find((c) => c.type === 'expense')
  const incomeCat = r.body.find((c) => c.type === 'income')
  check('含支出公共分类', !!expenseCat, r.body)
  check('含收入公共分类', !!incomeCat, r.body)
  check('公共分类 userId 为 null', expenseCat?.userId == null, expenseCat)

  r = await req('POST', '/categories', { name: '宠物', type: 'expense', icon: 'paw' })
  check('创建私有分类成功', r.status === 201, r)
  const privateCat = r.body
  check('私有分类归属当前用户', privateCat?.userId === userId, { userId, cat: r.body })

  r = await req('PATCH', `/categories/${expenseCat.id}`, { name: '改公共分类' })
  check('公共分类禁改(403)', r.status === 403, r)

  console.log('=== 3. 账单 CRUD ===')
  r = await req('POST', '/transactions', {
    accountId: defaultAccount.id,
    categoryId: expenseCat.id,
    type: 'expense',
    amountCents: 3500,
    note: '午餐',
    occurredAt: '2026-12-13T04:00:00.000Z',
  })
  check('创建支出账单成功', r.status === 201, r)
  const tx1 = r.body

  r = await req('POST', '/transactions', {
    accountId: bankAccount.id,
    categoryId: incomeCat.id,
    type: 'income',
    amountCents: 1000000,
    note: '工资',
    occurredAt: '2026-12-13T01:00:00.000Z',
  })
  check('创建收入账单成功', r.status === 201, r)
  const tx2 = r.body

  r = await req('POST', '/transactions', {
    accountId: defaultAccount.id,
    categoryId: incomeCat.id,
    type: 'expense',
    amountCents: 100,
    occurredAt: '2026-12-13T04:00:00.000Z',
  })
  check('分类类型不匹配被拒(400)', r.status === 400, r)

  r = await req('POST', '/transactions', {
    accountId: defaultAccount.id,
    categoryId: expenseCat.id,
    type: 'expense',
    amountCents: 1000000000, // 超上限（999999999 分）
    occurredAt: '2026-12-13T04:00:00.000Z',
  })
  check('金额超上限被拒(400)', r.status === 400, r)

  r = await req('GET', '/transactions')
  check('列表结构中 items 为数组', Array.isArray(r.body?.items), r.body)
  check('列表返回 2 条', r.body?.total === 2, r.body)
  check('账单金额是字符串(BigInt 转)', typeof r.body?.items?.[0]?.amountCents === 'string', r.body?.items?.[0])

  r = await req('GET', '/transactions?type=expense')
  check('按类型筛选：1 条支出', r.body?.total === 1, r.body)

  r = await req('GET', '/transactions?month=2026-12')
  check('按月份筛选：2 条', r.body?.total === 2, r.body)

  r = await req('GET', '/transactions?month=2026-11')
  check('按月份筛选(空月)：0 条', r.body?.total === 0, r.body)

  r = await req('GET', `/transactions/${tx1.id}`)
  check('详情查询成功', r.status === 200 && r.body?.note === '午餐', r)

  r = await req('PATCH', `/transactions/${tx1.id}`, { amountCents: 4800, note: '午餐改' })
  check('编辑账单成功', r.status === 200 && r.body?.amountCents === '4800' && r.body?.note === '午餐改', r)

  console.log('=== 4. 余额实时计算 ===')
  r = await req('GET', '/accounts')
  const acc1 = r.body.find((a) => a.id === defaultAccount.id)
  const acc2 = r.body.find((a) => a.id === bankAccount.id)
  check('默认账户余额 = -48.00 元', acc1?.balanceCents === '-4800', acc1)
  check('招商账户余额 = 10000.00 元', acc2?.balanceCents === '1000000', acc2)

  console.log('=== 5. 软删除 ===')
  r = await req('DELETE', `/transactions/${tx1.id}`)
  check('软删除成功', r.status === 200, r)

  r = await req('GET', `/transactions/${tx1.id}`)
  check('已删账单详情不可见(404)', r.status === 404, r)

  r = await req('GET', '/transactions')
  check('列表排除软删记录：剩 1 条', r.body?.total === 1, r.body)

  r = await req('GET', '/accounts')
  const accAfter = r.body.find((a) => a.id === defaultAccount.id)
  check('软删后余额回 0', accAfter?.balanceCents === '0', accAfter)

  console.log('=== 6. 行隔离（换用户）===')
  const oldToken = token
  token = ''
  r = await req('POST', '/auth/register', { phone: OTHER_PHONE, password: PASSWORD, nickname: '其他用户' }, false)
  token = r.body.accessToken
  check('第二用户注册成功', token.length > 50, r.body)
  r = await req('GET', `/transactions/${tx1.id}`)
  check('他人账单不可见(404)', r.status === 404, r)
  r = await req('GET', '/transactions')
  check('他人列表为空', r.body?.total === 0, r.body)
  token = oldToken

  console.log(`\n=== 结果: PASS ${pass} / FAIL ${fail} ===`)
  if (fail > 0) process.exitCode = 1
}

main().catch((e) => { console.error(e); process.exitCode = 1 })
