import { PropsWithChildren, useEffect, useState } from 'react'
import { useLaunch } from '@tarojs/taro'
import './app.scss'

function App({ children }: PropsWithChildren) {
  useLaunch(() => {
    console.log('流水账小程序启动')
  })
  return children
}

export default App
