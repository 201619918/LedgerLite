import { useEffect, useMemo, useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { centsToYuan, dayKey, formatDayLabel } from '../../shared/money'
import { groupByDay } from '../../shared/stats'
import * as store from '../../lib/store'

type Filter = 'all' | 'expense' | 'income'

export default function List() {
  const [filter, setFilter] = useState<Filter>('all')
  const [version, setVersion] = useState(0)

  useEffect(() => store.subscribe(() => setVersion((v) => v + 1)), [])

  const items = useMemo(() => {
    const { transactions } = store.getSnapshot()
    return transactions.filter((t) => filter === 'all' || t.type === filter)
  }, [filter, version])

  const groups = useMemo(() => groupByDay(items), [items])
  const days = useMemo(
    () => [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0])),
    [groups],
  )

  const remove = (id: string) => {
    Taro.showModal({
      title: '删除账单',
      content: '确认删除这笔账单？',
      success: (res) => {
        if (res.confirm) {
          store.removeTransaction(id)
          Taro.showToast({ title: '已删除', icon: 'success' })
        }
      },
    })
  }

  // 长按账单弹出删除确认（小程序端不做侧滑，操作更稳）
  const onLongPress = (id: string) => {
    Taro.showActionSheet({ itemList: ['删除这笔账单'], success: (res) => {
      if (res.tapIndex === 0) remove(id)
    } })
  }

  return (
    <View className='page'>
      <View className='seg'>
        {(['all', 'expense', 'income'] as Filter[]).map((f) => (
          <View
            key={f}
            className={`seg-item ${filter === f ? 'active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f === 'all' ? '全部' : f === 'expense' ? '支出' : '收入'}
          </View>
        ))}
      </View>

      {days.length === 0 && <View className='empty'>还没有账单，去记一笔吧</View>}

      {days.map(([day, list]) => {
        const dayExpense = list.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amountCents, 0)
        return (
          <View key={day} className='card'>
            <View className='row between'>
              <Text className='day-group'>{formatDayLabel(list[0].occurredAt)}</Text>
              <Text className='muted'>支出 ¥{centsToYuan(dayExpense)}</Text>
            </View>
            {list.map((tx) => (
              <View key={tx.id} className='bill-item row between' onLongPress={() => onLongPress(tx.id)}>
                <View>
                  <Text className='bill-cat'>{store.categoryOf(tx.categoryId).icon} {store.categoryOf(tx.categoryId).name}</Text>
                  {tx.note ? <View className='bill-note'>{tx.note}</View> : null}
                </View>
                <Text className={`bill-amount ${tx.type === 'expense' ? 'expense' : 'income'}`}>
                  {tx.type === 'expense' ? '-' : '+'}¥{centsToYuan(tx.amountCents)}
                </Text>
              </View>
            ))}
          </View>
        )
      })}
    </View>
  )
}
