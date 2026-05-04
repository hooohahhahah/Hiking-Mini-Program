const DEFAULT_API_BASE_URL = 'http://127.0.0.1:3000'

function getApiBaseUrl() {
  const customBaseUrl = wx.getStorageSync('apiBaseUrl')
  return customBaseUrl || DEFAULT_API_BASE_URL
}

function request({ url, method = 'GET', data = {}, header = {} }) {
  const baseUrl = getApiBaseUrl()
  const fullUrl = `${baseUrl}${url}`

  return new Promise((resolve, reject) => {
    wx.request({
      url: fullUrl,
      method,
      data,
      header,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        reject(new Error(`HTTP_${res.statusCode}`))
      },
      fail: (error) => {
        reject(error)
      }
    })
  })
}

module.exports = {
  request,
  getApiBaseUrl
}
