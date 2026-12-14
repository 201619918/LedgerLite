import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Transaction, Category, TxType } from './types'
import * as store from './lib/store'
import * as api from './lib/api'
import { addTombstone } from './lib/merge'
import { previewSync, executeSync, pullBackToLocal } from './lib/sync'
import type { MergePlan } from './lib/merge'
import { QuickAdd } from './components/QuickAdd'
import { BillList } from './components/BillList'
import { MonthlyStats } from './components/MonthlyStats'
import { AccountInsights } from './components/AccountInsights'
import { CategoryManager } from './components/CategoryManager'
import {
  computeStats,
  loadInsights,
  type InsightsData,
} from './lib/insights'
import { currentPeriod, type Granularity, type Period } from './lib/period'

type Tab = 'add' | 'list' | 'stats' | 'categories'
type Dialog = 'none' | 'login' | 'preview' | 'logout'

export default function App() {
  const [items, setItems] = useState<Transaction[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [tab, setTab] = useState<Tab>('list')
  // 统计页：默认「当月 · 支出」，周/月/年粒度与收支大类可切换
  const [period, setPeriod] = useState<Period>(() => currentPeriod('month'))
  const [txType, setTxType] = useState<TxType>('expense')
  const [loading, setLoading] = useState(true)
  const [cloudMode, setCloudMode] = useState(store.getMode() === 'cloud')
  const [loggedIn, setLoggedIn] = useState(api.isLoggedIn())
  const [dialog, setDialog] = useState<Dialog>('none')
  const [plan, setPlan] = useState<MergePlan | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authError, setAuthError] = useState('')
  const [insights, setInsights] = useState<InsightsData | null>(null)
  const [online, setOnline] = useState(navigator.onLine)

  // 统计基于已同步到本地的全量账单同步计算，切换周期/大类即时生效
  const stats = useMemo(() => computeStats(items, period), [items, period])
  const statsLoading = loading

  const refresh = useCallback(async () => {
    try {
      const [data, cats] = await Promise.all([store.list(), store.listCategories()])
      setItems(data)
      setCategories(cats)
      setNotice('')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '加载失败')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // 网络状态：离线时提示用户仍在本地记账，恢复联网后可登录同步
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  // 账户洞察仅云端有，异步拉取；统计本身已由 useMemo 同步派生
  useEffect(() => {
    if (tab !== 'stats') return
    let cancelled = false
    void (async () => {
      try {
        const i = await loadInsights(cloudMode)
        if (!cancelled) setInsights(i)
      } catch (err) {
        if (!cancelled) setNotice(err instanceof Error ? err.message : '账户洞察加载失败')
      }
    })()
    return () => { cancelled = true }
  }, [tab, cloudMode])

  const handleAdd = async (tx: Transaction) => {
    await store.add(tx)
    await refresh()
    setTab('list')
  }

  const handleRemove = async (id: string) => {
    const tx = items.find((item) => item.id === id)
    if (tx && !cloudMode) addTombstone(tx)
    await store.remove(id)
    await refresh()
  }

  const handleUpdate = async (tx: Transaction) => {
    try {
      // 本地模式编辑相当于「旧内容删除 + 新内容写入」，需给旧指纹加墓碑，
      // 否则下次登录同步时云端旧账单不会被删，出现一条变两条。
      if (!cloudMode) {
        const old = items.find((item) => item.id === tx.id)
        if (old) addTombstone(old)
      }
      await store.update(tx)
      await refresh()
      setNotice('账单已更新')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '更新失败')
    }
  }

  // 清空本机数据（仅未登录时可用）：账单与墓碑一起清，刷新列表
  const handleClearLocal = async () => {
    store.clearLocalData()
    await refresh()
    setNotice('本机账单已清空')
  }

  // 分类管理：增删改后刷新分类（云端模式由 store 处理 API 调用）
  const handleCategoryAdd = async (input: store.CategoryInput): Promise<Category | null> => {
    try {
      const created = await store.addCategory(input)
      await refresh()
      return created
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '新增分类失败')
      return null
    }
  }

  const handleCategoryUpdate = async (
    id: string,
    patch: Partial<Pick<Category, 'name' | 'icon' | 'color'>>,
  ) => {
    try {
      await store.editCategory(id, patch)
      await refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '修改分类失败')
      throw err
    }
  }

  const handleCategoryRemove = async (id: string) => {
    try {
      await store.removeCategory(id)
      await refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '删除分类失败')
      throw err
    }
  }

  async function doAuth() {
    setBusy(true)
    setAuthError('')
    try {
      const result = authMode === 'login'
        ? await api.login(phone, password)
        : await api.register(phone, password)
      api.setToken(result.accessToken)
      setLoggedIn(true)
      setDialog('none')
      setPassword('')
      await openCloud()
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '登录失败')
    } finally {
      setBusy(false)
    }
  }

  async function openCloud() {
    setBusy(true)
    try {
      const result = await previewSync()
      setPlan(result)
      setDialog('preview')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '连接云端失败')
    } finally {
      setBusy(false)
    }
  }

  // 头部按钮：未登录弹登录框；已登录弹注销确认框
  function handleAuthClick() {
    if (busy) return
    setDialog(loggedIn ? 'logout' : 'login')
  }

  async function confirmEnableCloud() {
    if (!plan) return
    setBusy(true)
    try {
      await executeSync(plan)
      store.setMode('cloud')
      setCloudMode(true)
      setDialog('none')
      setPlan(null)
      await refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '同步失败')
    } finally {
      setBusy(false)
    }
  }

  // 注销：先尽力拉回云端账单，无论成功与否都清除登录态，避免退不出去
  async function doLogout() {
    setBusy(true)
    let pullError = false
    try {
      await pullBackToLocal()
    } catch {
      pullError = true
    }
    try {
      api.clearToken()
      setLoggedIn(false)
      store.setMode('local')
      setCloudMode(false)
      setDialog('none')
      setPlan(null)
      await refresh()
      setNotice(pullError ? '已退出登录，但云端账单拉回失败，本地数据可能不是最新' : '')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '退出登录失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-row">
          <div>
            <h1>流水账</h1>
            <span className="header-sub">随手记，清楚花</span>
          </div>
          <button
            className={`auth-btn ${loggedIn ? 'logged-in' : ''}`}
            onClick={handleAuthClick}
            disabled={busy}
            title={loggedIn ? '已登录云端，点击退出' : '登录以同步账单到云端'}
          >
            <span className="auth-dot" />
            {busy ? '…' : loggedIn ? '注销' : '登录'}
          </button>
        </div>
      </header>

      {!online && (
        <div className="offline-banner">当前离线，账单先存本机，联网后登录即可同步</div>
      )}
      {notice && <div className="notice">{notice}</div>}

      <main className="app-main">
        {loading ? (
          <div className="empty-state">加载中…</div>
        ) : tab === 'add' ? (
          <QuickAdd
            onAdd={handleAdd}
            categories={categories}
            onAddCategory={handleCategoryAdd}
          />
        ) : tab === 'list' ? (
          <BillList
            items={items}
            categories={categories}
            onRemove={handleRemove}
            onUpdate={(tx) => void handleUpdate(tx)}
            loggedIn={loggedIn}
            onClearLocal={() => void handleClearLocal()}
            onManageCategories={() => setTab('categories')}
          />
        ) : tab === 'categories' ? (
          <CategoryManager
            categories={categories}
            items={items}
            onAdd={handleCategoryAdd}
            onUpdate={handleCategoryUpdate}
            onRemove={handleCategoryRemove}
            onBack={() => setTab('list')}
            busy={busy}
            error={notice}
          />
        ) : (
          <>
            <MonthlyStats
              stats={stats}
              txType={txType}
              loading={statsLoading}
              onTypeChange={setTxType}
              onGranularityChange={(g: Granularity) => {
                setPeriod(currentPeriod(g))
              }}
              onPeriodChange={setPeriod}
            />
            <AccountInsights insights={insights} cloudMode={cloudMode} />
          </>
        )}
      </main>

      <nav className="bottom-nav">
        <button className={tab === 'list' ? 'active' : ''} onClick={() => setTab('list')}>
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="18" x2="20" y2="18" />
          </svg>
          账单
        </button>
        <button
          className={`nav-add ${tab === 'add' ? 'active' : ''}`}
          onClick={() => setTab('add')}
          aria-label="记一笔"
        >
          <span className="nav-add-circle">＋</span>
          <span className="nav-add-label">记一笔</span>
        </button>
        <button
          className={tab === 'stats' ? 'active' : ''}
          onClick={() => {
            setPeriod(currentPeriod('month'))
            setTxType('expense')
            setTab('stats')
          }}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
            <path d="M22 12A10 10 0 0 0 12 2v10z" />
          </svg>
          统计
        </button>
      </nav>

      {dialog === 'login' && (
        <div className="dialog-backdrop">
          <div className="dialog" role="dialog" aria-modal="true">
            <div className="dialog-title">{authMode === 'login' ? '登录云端' : '注册云端账号'}</div>
            <div className="dialog-form">
              <input
                className="note-input"
                placeholder="手机号"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                inputMode="tel"
              />
              <input
                className="note-input"
                placeholder="密码"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {authError && <p className="form-error">{authError}</p>}
              <button className="primary-btn" onClick={() => void doAuth()} disabled={busy}>
                {busy ? '请稍候…' : authMode === 'login' ? '登录并同步' : '注册并同步'}
              </button>
              <button
                className="dialog-link"
                onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError('') }}
              >
                {authMode === 'login' ? '没有账号？去注册' : '已有账号？去登录'}
              </button>
              <button className="dialog-link" onClick={() => setDialog('none')}>取消</button>
            </div>
          </div>
        </div>
      )}

      {dialog === 'preview' && plan && (
        <div className="dialog-backdrop">
          <div className="dialog" role="alertdialog" aria-modal="true">
            <div className="dialog-title">同步到云端</div>
            <div className="dialog-body">
              <p>上传本地新账单 <strong>{plan.toUpload.length}</strong> 条</p>
              <p>拉回云端账单 <strong>{plan.toPull.length}</strong> 条</p>
              <p>同步本地删除 <strong>{plan.toSoftDelete.length}</strong> 条</p>
              <p>重复跳过 <strong>{plan.duplicates}</strong> 条</p>
            </div>
            <div className="dialog-actions">
              <button className="dialog-btn ghost" onClick={() => setDialog('none')} disabled={busy}>取消</button>
              <button className="dialog-btn danger" onClick={() => void confirmEnableCloud()} disabled={busy}>
                {busy ? '同步中…' : '确认同步'}
              </button>
            </div>
          </div>
        </div>
      )}

      {dialog === 'logout' && (
        <div className="dialog-backdrop">
          <div className="dialog" role="alertdialog" aria-modal="true">
            <div className="dialog-title">退出登录</div>
            <div className="dialog-body">确定要退出登录吗？退出后账单将改为保存在本地，云端数据不会被删除。</div>
            <div className="dialog-actions">
              <button className="dialog-btn ghost" onClick={() => setDialog('none')} disabled={busy}>取消</button>
              <button className="dialog-btn danger" onClick={() => void doLogout()} disabled={busy}>
                {busy ? '处理中…' : '确认退出'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
