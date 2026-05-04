const { request } = require('../../utils/api')
const {
  getCurrentUser,
  getCurrentUserName,
  getScopedStorage,
  setScopedStorage,
  hydrateUserScopeFromCloud,
  ensureUserProfile
} = require('../../utils/userScope')
const TRACK_SELECTED_LOCATION_KEY = 'trackSelectedLocation'

Page({
  data: {
    emergencyContacts: [],
    currentLocation: '获取中...',
    currentTrackName: '未选择路线',
    nearestMilepost: 'MP-123',
    sosRecords: [],
    isSending: false
  },

  async onLoad() {
    await ensureUserProfile()
    await hydrateUserScopeFromCloud()
    this.getCurrentLocation()
    this.loadTrackContext()
  },

  async onShow() {
    await hydrateUserScopeFromCloud()
    this.loadEmergencyContacts()
    this.loadSOSRecords()
    this.loadTrackContext()
    this.getCurrentLocation()
  },

  loadTrackContext() {
    const importedTracks = getScopedStorage('importedTracks', [])
    this.setData({
      currentTrackName: importedTracks.length > 0 ? importedTracks[0].name : '未选择路线'
    })
  },

  loadEmergencyContacts() {
    const contacts = getScopedStorage('emergencyContacts', [])
    this.setData({ emergencyContacts: contacts })
  },

  addContact() {
    wx.navigateTo({ url: '/pages/sos/contact-edit' })
  },

  editContact(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/sos/contact-edit?id=${id}` })
  },

  callContact(e) {
    const phone = e.currentTarget.dataset.phone
    if (!phone) {
      wx.showToast({ title: '手机号为空', icon: 'none' })
      return
    }
    wx.makePhoneCall({
      phoneNumber: String(phone),
      fail: () => wx.showToast({ title: '拨号失败', icon: 'none' })
    })
  },

  deleteContact(e) {
    const id = Number(e.currentTarget.dataset.id)
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这位紧急联系人吗？',
      success: (res) => {
        if (!res.confirm) return
        const contacts = this.data.emergencyContacts.filter((contact) => contact.id !== id)
        setScopedStorage('emergencyContacts', contacts)
        this.setData({ emergencyContacts: contacts })
        wx.showToast({ title: '已删除', icon: 'success' })
      }
    })
  },

  getCurrentLocation() {
    const selected = getScopedStorage(TRACK_SELECTED_LOCATION_KEY, null)
    const selectedLat = Number(selected?.latitude)
    const selectedLng = Number(selected?.longitude)
    if (Number.isFinite(selectedLat) && Number.isFinite(selectedLng)) {
      this.setData({
        currentLocation: `纬度 ${selectedLat.toFixed(4)} / 经度 ${selectedLng.toFixed(4)}`
      })
      return
    }

    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        this.setData({
          currentLocation: `纬度 ${res.latitude.toFixed(4)} / 经度 ${res.longitude.toFixed(4)}`
        })
      },
      fail: () => {
        this.setData({ currentLocation: '定位失败，请检查权限' })
      }
    })
  },

  async sendSOS() {
    if (this.data.emergencyContacts.length === 0) {
      wx.showToast({ title: '请先添加紧急联系人', icon: 'none' })
      return
    }
    if (this.data.isSending) return

    this.setData({ isSending: true })
    wx.showLoading({ title: '报警发送中', mask: true })

    const newRecord = {
      id: Date.now(),
      time: new Date().toLocaleString(),
      status: 'sent',
      location: this.data.currentLocation,
      milepost: this.data.nearestMilepost,
      trackName: this.data.currentTrackName
    }

    const { userId, username } = getCurrentUser()
    let modalTitle = '一键报警已发送'
    let modalContent = `已向 ${this.data.emergencyContacts.length} 位紧急联系人发送定位信息。`
    let notifiedCount = this.data.emergencyContacts.length

    let latitude = null
    let longitude = null
    const selected = getScopedStorage(TRACK_SELECTED_LOCATION_KEY, null)
    const selectedLat = Number(selected?.latitude)
    const selectedLng = Number(selected?.longitude)
    if (Number.isFinite(selectedLat) && Number.isFinite(selectedLng)) {
      latitude = selectedLat
      longitude = selectedLng
    } else {
      try {
        const locationRes = await new Promise((resolve, reject) => {
          wx.getLocation({
            type: 'gcj02',
            success: resolve,
            fail: reject
          })
        })
        latitude = Number(locationRes.latitude)
        longitude = Number(locationRes.longitude)
      } catch (error) {
        // 允许后端用 location 文本兜底
      }
    }

    try {
      const response = await request({
        url: '/api/sos/create',
        method: 'POST',
        data: {
          userId: Number(userId || 0),
          userName: username || getCurrentUserName(),
          latitude,
          longitude,
          message: `${this.data.currentTrackName} ${this.data.nearestMilepost} 求救`,
          contacts: (this.data.emergencyContacts || []).map((item) => ({
            name: item.name || '',
            phone: item.phone || '',
            relation: item.relation || '',
            isPrimary: !!item.primary
          }))
        }
      })

      if (response && response.code === 0) {
        notifiedCount = Number(response?.sms?.recipientCount || notifiedCount)
        newRecord.status = response?.sms?.success === false ? 'failed' : 'sent'
      } else {
        newRecord.status = 'failed'
      }
    } catch (error) {
      newRecord.status = 'local_only'
      modalTitle = '已本地记录报警'
      modalContent = '后端暂不可达，已本地保存报警记录。恢复网络后可在管理端重发。'
    }

    if (newRecord.status !== 'local_only') {
      modalContent = `已通知 ${notifiedCount} 位紧急联系人。`
    }

    const records = [newRecord, ...(this.data.sosRecords || [])]
    this.setData({
      sosRecords: records,
      isSending: false
    })

    setScopedStorage('sosRecords', records)
    wx.hideLoading()
    wx.showModal({
      title: modalTitle,
      content: modalContent,
      showCancel: false
    })
  },

  loadSOSRecords() {
    const records = getScopedStorage('sosRecords', [])
    this.setData({ sosRecords: records })
  }
})
