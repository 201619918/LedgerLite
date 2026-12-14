import { useEffect, useState } from 'react'
import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import * as store from '../../lib/store'
import { isLoggedIn } from '../../lib/api'

export default function Mine() {
  const [loggedIn, setLoggedIn] = useState(isLoggedIn())
  const [busy, setBusy] = useState(false)

  useEffect(() => store.subscribe(() => setLoggedIn(isLoggedIn())), [])

  const doLogin = async () => {
    if (busy) return
    setBusy(true)
    try {
      await store.wechatLogin()
      setLoggedIn(true)
      Taro.showToast({ title: '登录并同步成功', icon: 'success' })
    } catch (err) {
      Taro.showToast({
        title: err instanceof Error ? err.message : '登录失败',
        icon: 'none',
        duration: 3000,
      })
    } finally {
      setBusy(false)
    }
  }

  const doLogout = () => {
    Taro.showModal({
      title: '注销登录',
      content: '注销后账单保留在本机，下次登录会重新同步。确认注销？',
      success: (res) => {
        if (res.confirm) {
          store.logout()
          setLoggedIn(false)
        }
      },
    })
  }

  return (
    <View className='page'>
      <View className='card' style='text-align:center;padding:60rpx 28rpx'>
        <View style='font-size:96rpx'>📒</View>
        <View className='title' style='margin-top:20rpx'>流水账</View>
        <View className='muted' style='margin-top:10rpx'>随手记，清楚花</View>
      </View>

      <View className='card'>
        <View className='row between'>
          <Text>云端同步</Text>
          <Text className={loggedIn ? 'income' : 'muted'}>{loggedIn ? '已登录' : '未登录'}</Text>
        </View>
        <View className='muted' style='margin-top:16rpx;line-height:1.6'>
          登录后账单自动在设备与云端之间同步；未登录时数据只保存在本机。
        </View>
      </View>

      {loggedIn ? (
        <Button onClick={doLogout}>注销登录</Button>
      ) : (
        <Button className='btn-primary' loading={busy} onClick={doLogin}>
          微信登录并同步
        </Button>
      )}
    </View>
  )
}
