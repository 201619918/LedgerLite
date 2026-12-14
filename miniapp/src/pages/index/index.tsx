import { useCallback, useMemo, useState } from 'react'
import { View, Text, Input, Button, Picker } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { centsToYuan, yuanToCents, sanitizeAmountInput, todayKey, dateToOccurredAt } from '../../shared/money'
import type { TxType } from '../../shared/types'
import * as store from '../../lib/store'

export default function Index() {
  const [type, setType] = useState<TxType>('expense')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(todayKey())
  const [categoryId, setCategoryId] = useState('')
  const { categories } = store.getSnapshot()

  const visible = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type],
  )
  const currentCat = categoryId || visible[0]?.id || ''

  const switchType = (t: TxType) => {
    setType(t)
    setCategoryId('')
  }

  const submit = useCallback(async () => {
    if (date > todayKey()) {
      Taro.showToast({ title: '记账日期不能晚于今天', icon: 'none' })
      return
    }
    const cents = yuanToCents(amount)
    if (cents === null) {
      Taro.showToast({ title: '请输入有效金额', icon: 'none' })
      return
    }
    const tx = {
      id: store.newId(),
      type,
      amountCents: cents,
      categoryId: currentCat,
      note: note.trim(),
      occurredAt: dateToOccurredAt(date),
      createdAt: new Date().toISOString(),
    }
    store.addTransaction(tx)
    Taro.showToast({ title: '已记录', icon: 'success' })
    setAmount('')
    setNote('')
    setDate(todayKey())
    Taro.switchTab({ url: '/pages/list/list' })
  }, [amount, type, currentCat, note, date])

  return (
    <View className='page'>
      <View className='card'>
        <View className='seg'>
          <View className={`seg-item ${type === 'expense' ? 'active' : ''}`} onClick={() => switchType('expense')}>支出</View>
          <View className={`seg-item ${type === 'income' ? 'active' : ''}`} onClick={() => switchType('income')}>收入</View>
        </View>
        <View className='form-label' style='margin-top:24rpx'>金额（元）</View>
        <View className='amount-row'>
          <Text className='currency'>¥</Text>
          <Input
            className='amount-input'
            type='digit'
            placeholder='0.00'
            placeholderStyle='font-size:44rpx;color:#c9cdd6;font-weight:600'
            style='font-size:44rpx;color:#1f2430'
            value={amount}
            onInput={(e) => setAmount(sanitizeAmountInput(e.detail.value))}
          />
        </View>
      </View>

      <View className='card'>
        <Text className='title'>选择分类</Text>
        <View className='chip-grid' style='margin-top:16rpx'>
          {visible.map((c) => (
            <View
              key={c.id}
              className={`chip ${currentCat === c.id ? 'selected' : ''}`}
              onClick={() => setCategoryId(c.id)}
            >
              <Text className='chip-icon'>{c.icon}</Text>
              <Text className='chip-name'>{c.name}</Text>
            </View>
          ))}
        </View>
      </View>

      <View className='card'>
        <View className='form-label'>备注</View>
        <View className='note-field'>
          {!note && <View className='note-placeholder'>可选</View>}
          <Input
            className='form-input note-input'
            value={note}
            onInput={(e) => setNote(e.detail.value)}
          />
        </View>
        <View className='form-label'>日期</View>
        <Picker
          mode='date'
          start='2000-01-01'
          end={todayKey()}
          value={date}
          onChange={(e) => {
            const next = e.detail.value
            if (next > todayKey()) {
              Taro.showToast({ title: '不能选择未来日期', icon: 'none' })
              setDate(todayKey())
              return
            }
            setDate(next)
          }}
        >
          <View className='form-input'>{date}</View>
        </Picker>
      </View>

      <Button className='btn-primary' onClick={submit}>记一笔</Button>
    </View>
  )
}
