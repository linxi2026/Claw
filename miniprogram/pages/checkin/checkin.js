const store = require('../../utils/store.js')
const authGuard = require('../../utils/authGuard.js')

Page({
  data: {
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
    weekHead: ['一', '二', '三', '四', '五', '六', '日'],
    blanks: [],
    cells: [],
    streak: 0,
    longest: 0,
    total: 0,
    records: []
  },

  async onShow() {
    const session = await authGuard.requireSession()
    if (!session) return
    this.refresh()
  },

  refresh() {
    const now = new Date()
    const checkins = store.getCheckins()
    const done = {}
    checkins.forEach((item) => { done[item.date] = true })

    const year = this.data.year
    const month = this.data.month
    const firstWeekday = new Date(year, month - 1, 1).getDay()
    const blanksCount = (firstWeekday + 6) % 7
    const blanks = []
    for (let i = 0; i < blanksCount; i++) blanks.push(i)

    const daysInMonth = new Date(year, month, 0).getDate()
    const today = store.formatDate(now)
    const cells = []
    for (let day = 1; day <= daysInMonth; day++) {
      const date = year + '-' + (month < 10 ? '0' + month : month) + '-' + (day < 10 ? '0' + day : day)
      cells.push({ date: date, day: day, done: !!done[date], today: date === today })
    }

    this.setData({
      blanks: blanks,
      cells: cells,
      streak: store.getCurrentStreak(),
      longest: store.getLongestStreak(),
      total: checkins.length,
      records: checkins
    })
  },

  onMonth(e) {
    const step = Number(e.currentTarget.dataset.step)
    let year = this.data.year
    let month = this.data.month + step
    if (month < 1) { month = 12; year -= 1 }
    if (month > 12) { month = 1; year += 1 }
    this.setData({ year: year, month: month }, () => this.refresh())
  },

  onDelete(e) {
    const date = e.currentTarget.dataset.date
    wx.showModal({
      title: '删除打卡',
      content: '确认删除 ' + date + ' 的打卡记录吗？',
      confirmColor: '#d9534f',
      success: (res) => {
        if (res.confirm) {
          store.deleteCheckIn(date)
          wx.showToast({ title: '已删除', icon: 'success' })
          this.refresh()
        }
      }
    })
  }
})
