const store = require('../../utils/store.js')
const authGuard = require('../../utils/authGuard.js')

Page({
  data: { plans: [] },

  async onShow() {
    const session = await authGuard.requireSession()
    if (!session) return
    this.refresh()
  },

  refresh() {
    const active = store.getActivePlan()
    const activeId = active ? active.id : ''
    const plans = store.getPlans().map((item) => Object.assign({}, item, {
      active: item.id === activeId,
      dayCount: item.dayNames ? item.dayNames.length : 0
    }))
    this.setData({ plans: plans })
  },

  goOnboarding() {
    wx.navigateTo({ url: '/pages/onboarding/onboarding' })
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: '/pages/plan-detail/plan-detail?id=' + id })
  },

  onActivate(e) {
    const id = e.currentTarget.dataset.id
    store.setActivePlan(id)
    wx.showToast({ title: '已启用', icon: 'success' })
    this.refresh()
  },

  onDelete(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除计划',
      content: '删除后无法恢复，确认删除这份计划吗？',
      confirmColor: '#d9534f',
      success: (res) => {
        if (res.confirm) {
          store.deletePlan(id)
          wx.showToast({ title: '已删除', icon: 'success' })
          this.refresh()
        }
      }
    })
  }
})
