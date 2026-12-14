export default defineAppConfig({
  pages: [
    'pages/index/index',
    'pages/list/list',
    'pages/stats/stats',
    'pages/mine/mine',
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#4f46e5',
    navigationBarTitleText: '流水账',
    navigationBarTextStyle: 'white',
  },
  tabBar: {
    color: '#9ca3af',
    selectedColor: '#4f46e5',
    backgroundColor: '#ffffff',
    list: [
      {
        pagePath: 'pages/index/index',
        text: '记一笔',
        iconPath: 'assets/tab/add.png',
        selectedIconPath: 'assets/tab/add-active.png',
      },
      {
        pagePath: 'pages/list/list',
        text: '账单',
        iconPath: 'assets/tab/list.png',
        selectedIconPath: 'assets/tab/list-active.png',
      },
      {
        pagePath: 'pages/stats/stats',
        text: '统计',
        iconPath: 'assets/tab/stats.png',
        selectedIconPath: 'assets/tab/stats-active.png',
      },
      {
        pagePath: 'pages/mine/mine',
        text: '我的',
        iconPath: 'assets/tab/mine.png',
        selectedIconPath: 'assets/tab/mine-active.png',
      },
    ],
  },
})
