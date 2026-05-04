const { getScopedStorage, setScopedStorage, getCurrentUser, ensureUserProfile } = require('../../utils/userScope')

Page({
  data: {
    id: null,
    name: '',
    phone: '',
    relation: ''
  },

  async onShow() {
    await ensureUserProfile()
  },

  onLoad(options) {
    if (!options.id) {
      return
    }

    const contacts = getScopedStorage('emergencyContacts', [])
    const contact = contacts.find((item) => item.id === Number(options.id))
    if (contact) {
      this.setData({
        id: contact.id,
        name: contact.name,
        phone: contact.phone,
        relation: contact.relation || ''
      })
    }
  },

  handleInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [field]: e.detail.value })
  },

  saveContact() {
    if (!this.data.name || !this.data.phone) {
      wx.showToast({ title: '请填写姓名和电话', icon: 'none' })
      return
    }

    const contacts = getScopedStorage('emergencyContacts', [])
    const { userId, username } = getCurrentUser()

    if (this.data.id) {
      const index = contacts.findIndex((item) => item.id === this.data.id)
      if (index !== -1) {
        contacts[index] = { ...contacts[index], ...this.data, userId, userName: username }
      }
    } else {
      contacts.unshift({
        id: Date.now(),
        name: this.data.name,
        phone: this.data.phone,
        relation: this.data.relation,
        userId,
        userName: username
      })
    }

    setScopedStorage('emergencyContacts', contacts)
    wx.showToast({ title: '已保存', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 600)
  }
})
