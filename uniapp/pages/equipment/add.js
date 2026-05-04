const { getScopedStorage, setScopedStorage } = require('../../utils/userScope')

const CATEGORIES = [
  '服装类',
  '背负系统',
  '露营睡眠系统',
  '炊具与饮食',
  '徒步与行进器材',
  '照明与电子设备',
  '工具与应急',
  '个人护理与配件'
]

const LOAD_TYPES = ['基础背负', '穿戴', '消耗品']

function toNumber(value, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

Page({
  data: {
    mode: 'create',
    editId: 0,
    name: '',
    category: '',
    brand: '',
    weight: '',
    weightUnit: 'g',
    value: '',
    quantity: 1,
    date: '',
    loadType: '基础背负',
    note: '',
    packed: true,
    selectedCategory: '',
    selectedDate: '',
    selectedCategoryIndex: 0,
    selectedLoadTypeIndex: 0,
    categories: CATEGORIES,
    loadTypes: LOAD_TYPES
  },

  onLoad(options) {
    const today = new Date().toISOString().split('T')[0]
    const editId = Number(options?.id || 0)
    if (editId) {
      this.setData({ mode: 'edit', editId })
      wx.setNavigationBarTitle({ title: '编辑装备' })
      this.fillFormById(editId, today)
      return
    }
    wx.setNavigationBarTitle({ title: '添加装备' })
    this.setData({ selectedDate: today, date: today })
  },

  fillFormById(id, fallbackDate) {
    const equipments = getScopedStorage('equipments', []) || []
    const item = equipments.find((x) => Number(x.id) === id)
    if (!item) {
      wx.showToast({ title: '未找到装备', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 500)
      return
    }
    this.setData({
      name: item.name || '',
      category: item.category || '',
      brand: item.brand || '',
      weight: String(item.weight || ''),
      value: String(item.value || ''),
      quantity: Number(item.quantity || 1),
      date: item.date || fallbackDate,
      loadType: item.loadType || '基础背负',
      note: item.note || '',
      packed: item.packed !== false,
      selectedCategory: item.category || '',
      selectedDate: item.date || fallbackDate,
      selectedCategoryIndex: Math.max(0, CATEGORIES.indexOf(item.category || '')),
      selectedLoadTypeIndex: Math.max(0, LOAD_TYPES.indexOf(item.loadType || '基础背负'))
    })
  },

  onNameChange(e) {
    this.setData({ name: e.detail.value })
  },

  onBrandChange(e) {
    this.setData({ brand: e.detail.value || '' })
  },

  onWeightChange(e) {
    this.setData({ weight: e.detail.value || '' })
  },

  onValueChange(e) {
    this.setData({ value: e.detail.value || '' })
  },

  onNoteChange(e) {
    this.setData({ note: e.detail.value || '' })
  },

  setWeightUnit(e) {
    this.setData({ weightUnit: e.currentTarget.dataset.unit })
  },

  togglePacked(e) {
    this.setData({ packed: !!e.detail.value })
  },

  decreaseQuantity() {
    if (this.data.quantity > 1) this.setData({ quantity: this.data.quantity - 1 })
  },

  increaseQuantity() {
    this.setData({ quantity: this.data.quantity + 1 })
  },

  onCategoryPickerChange(e) {
    const index = Number(e.detail.value)
    const category = this.data.categories[index] || ''
    this.setData({ selectedCategoryIndex: index, selectedCategory: category, category })
  },

  onLoadTypePickerChange(e) {
    const index = Number(e.detail.value)
    const loadType = this.data.loadTypes[index] || '基础背负'
    this.setData({ selectedLoadTypeIndex: index, loadType })
  },

  onDateChange(e) {
    this.setData({ selectedDate: e.detail.value, date: e.detail.value })
  },

  buildPayload() {
    let weightInGrams = toNumber(this.data.weight, 0)
    if (this.data.weightUnit === 'kg') weightInGrams *= 1000
    if (this.data.weightUnit === '斤') weightInGrams *= 500

    return {
      id: this.data.mode === 'edit' ? this.data.editId : Date.now(),
      name: String(this.data.name || '').trim(),
      category: this.data.category,
      brand: String(this.data.brand || '').trim() || '未填写',
      weight: Math.round(weightInGrams),
      value: toNumber(this.data.value, 0),
      quantity: Math.max(1, Number(this.data.quantity || 1)),
      date: this.data.date,
      loadType: this.data.loadType,
      packed: this.data.packed,
      note: String(this.data.note || '').trim()
    }
  },

  save() {
    if (!this.data.name) return wx.showToast({ title: '请输入装备名称', icon: 'none' })
    if (!this.data.category) return wx.showToast({ title: '请选择装备类别', icon: 'none' })
    if (!this.data.weight) return wx.showToast({ title: '请输入单件重量', icon: 'none' })

    const payload = this.buildPayload()
    if (!payload.weight || payload.weight <= 0) {
      return wx.showToast({ title: '请填写正确重量', icon: 'none' })
    }

    const equipments = getScopedStorage('equipments', []) || []
    const next =
      this.data.mode === 'edit'
        ? equipments.map((item) => (Number(item.id) === payload.id ? payload : item))
        : [payload, ...equipments]
    setScopedStorage('equipments', next)

    wx.showToast({
      title: this.data.mode === 'edit' ? '装备已更新' : '装备添加成功',
      icon: 'success'
    })
    setTimeout(() => wx.navigateBack(), 500)
  },

  cancel() {
    wx.navigateBack()
  }
})
