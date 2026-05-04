const { request } = require('../../utils/api')
const { ensureUserProfile } = require('../../utils/userScope')

Page({
  data: {
    content: '',
    sending: false,
    loading: false,
    messages: [],
    currentUser: 'zeef'
  },

  async onShow() {
    await ensureUserProfile()
    this.loadThread()
  },

  getUserContext() {
    const userInfo = wx.getStorageSync('userInfo') || {}
    return {
      username: String(userInfo.nickName || '').trim() || 'zeef',
      userId: Number(userInfo.id || 0) || 0
    }
  },

  formatTime(value) {
    if (!value) return ''
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''
    const mm = String(date.getMonth() + 1).padStart(2, '0')
    const dd = String(date.getDate()).padStart(2, '0')
    const hh = String(date.getHours()).padStart(2, '0')
    const mi = String(date.getMinutes()).padStart(2, '0')
    return `${mm}-${dd} ${hh}:${mi}`
  },

  normalizeMessages(list) {
    return (Array.isArray(list) ? list : []).map((item) => ({
      ...item,
      isUser: item.sender !== 'admin',
      timeText: this.formatTime(item.createdAt)
    }))
  },

  async loadThread() {
    if (this.data.loading) return
    const { username, userId } = this.getUserContext()
    this.setData({ loading: true, currentUser: username })
    try {
      const res = await request({
        url: `/api/user/feedback/thread?username=${encodeURIComponent(username)}${userId ? `&userId=${userId}` : ''}`
      })
      const messages = this.normalizeMessages(res?.thread?.messages || [])
      this.setData({ messages })
    } catch (error) {
      wx.showToast({ title: '加载消息失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  onInput(e) {
    this.setData({ content: e.detail.value })
  },

  async submit() {
    const text = String(this.data.content || '').trim()
    if (!text) {
      wx.showToast({ title: '请先输入反馈内容', icon: 'none' })
      return
    }
    if (this.data.sending) return

    const { username, userId } = this.getUserContext()
    this.setData({ sending: true })
    try {
      await request({
        url: '/api/user/feedback/send',
        method: 'POST',
        data: { username, userId: userId || null, text }
      })
      this.setData({ content: '' })
      await this.loadThread()
      wx.showToast({ title: '已提交', icon: 'success' })
    } catch (error) {
      wx.showToast({ title: '提交失败', icon: 'none' })
    } finally {
      this.setData({ sending: false })
    }
  }
})
