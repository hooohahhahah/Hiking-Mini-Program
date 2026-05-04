const { getApiBaseUrl } = require('../../utils/api')

Page({
  data: {
    url: '',
    hint: ''
  },

  onLoad(options) {
    const routeId = Number(options.routeId || 0)
    const routeName = decodeURIComponent(options.routeName || '')
    const apiBaseRaw = getApiBaseUrl()
    const apiBase = String(apiBaseRaw || '').replace(/\/$/, '')
    const localKey = wx.getStorageSync('amapWebKey') || ''
    const viewerBase = (wx.getStorageSync('amapViewerBaseUrl') || apiBase).replace(/\/$/, '')

    if (!routeId) {
      this.setData({ hint: '缺少路线 ID，无法打开高德地图' })
      return
    }

    const setViewerUrl = (key) => {
      const url =
        `${viewerBase}/amap-viewer.html?routeId=${routeId}` +
        `&routeName=${encodeURIComponent(routeName)}` +
        `&apiBase=${encodeURIComponent(apiBase)}` +
        `&key=${encodeURIComponent(key || '')}`

      const isHttps = /^https:\/\//i.test(viewerBase)
      this.setData({
        url,
        hint: isHttps
          ? ''
          : '当前是 HTTP 地址，真机需 HTTPS 且加入业务域名白名单。开发者工具可先调试。'
      })
    }

    if (localKey) {
      setViewerUrl(localKey)
      return
    }

    wx.request({
      url: `${apiBase}/api/map/config`,
      method: 'GET',
      success: (res) => {
        const key = res?.data?.amapWebKey || ''
        if (key) wx.setStorageSync('amapWebKey', key)
        setViewerUrl(key)
      },
      fail: () => {
        setViewerUrl('')
      }
    })
  }
})
