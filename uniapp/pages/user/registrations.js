const { getScopedStorage, setScopedStorage } = require('../../utils/userScope')

const DEFAULT_REGISTRATIONS = [
  {
    id: 1,
    title: '周末山脊营地徒步',
    city: '丽江',
    date: '2026-04-12',
    status: '已报名'
  },
  {
    id: 2,
    title: '西湖春季轻徒步',
    city: '杭州',
    date: '2026-03-29',
    status: '待出发'
  }
]

Page({
  data: {
    title: '我的报名',
    items: []
  },

  onShow() {
    const stored = getScopedStorage('registrations', [])
    if (stored.length === 0) {
      setScopedStorage('registrations', DEFAULT_REGISTRATIONS)
    }
    this.setData({
      items: getScopedStorage('registrations', DEFAULT_REGISTRATIONS)
    })
  }
})
