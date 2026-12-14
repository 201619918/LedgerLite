import { centsToYuan } from '../lib/money'
import {
  ACCOUNT_TYPE_LABEL,
  type InsightsData,
} from '../lib/insights'

interface Props {
  insights: InsightsData | null
  cloudMode: boolean
}

/** 账户洞察：净资产 + 各账户实时余额。本地模式无账户概念，给出引导提示。 */
export function AccountInsights({ insights, cloudMode }: Props) {
  if (!cloudMode) {
    return (
      <section className="card insights-card">
        <h3>账户洞察</h3>
        <div className="insights-hint">点击右上角「登录」后，可查看各账户的实时余额与净资产。</div>
      </section>
    )
  }

  if (!insights) {
    return (
      <section className="card insights-card">
        <h3>账户洞察</h3>
        <div className="insights-hint">加载中…</div>
      </section>
    )
  }

  const net = insights.totalBalanceCents
  return (
    <section className="card insights-card">
      <h3>账户洞察</h3>
      <div className="net-worth">
        <span>净资产（收入 − 支出）</span>
        <strong className={net < 0 ? 'negative' : ''}>¥{centsToYuan(net)}</strong>
      </div>
      <div className="account-list">
        {insights.accounts.map((a) => {
          const pct = net === 0 ? 0 : Math.abs(a.balanceCents) / Math.abs(net) * 100
          return (
            <div key={a.id} className="account-row">
              <div className="account-row-head">
                <span className="account-name">
                  {a.name}
                  {a.isDefault && <span className="default-tag">默认</span>}
                </span>
                <span className="account-type">{ACCOUNT_TYPE_LABEL[a.type] ?? a.type}</span>
                <strong className={a.balanceCents < 0 ? 'negative' : ''}>
                  ¥{centsToYuan(a.balanceCents)}
                </strong>
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${Math.min(pct, 100)}%` }} />
              </div>
            </div>
          )
        })}
        {insights.accounts.length === 0 && <div className="insights-hint">暂无账户</div>}
      </div>
    </section>
  )
}
