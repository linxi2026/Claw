const store = require('../../utils/store.js')
const common = require('../../utils/common.js')
const authGuard = require('../../utils/authGuard.js')

Page({
  data: {
    greeting: '你好，开始今天的训练吧',
    todayText: '',
    todayName: '',
    plan: null,
    todayItems: [],
    isTrainingDay: false,
    streak: 0,
    longestStreak: 0,
    totalCheckins: 0,
    weekDays: []
  },

  async onShow() {
    // 强制登录：未登录直接跳登录页，不渲染任何业务数据
    const session = await authGuard.requireSession()
    if (!session) return
    this.refresh()
  },

  refresh() {
    const plan = store.getActivePlan()
    const now = new Date()
    const today = store.formatDate(now)
    const dayKey = common.dayKeyOf(now)
    const checkins = store.getCheckins()
    const doneMap = {}
    checkins.forEach((item) => { doneMap[item.date] = true })

    const weekDays = []
    const labels = ['日', '一', '二', '三', '四', '五', '六']
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      const date = store.formatDate(d)
      weekDays.push({
        date: date,
        day: d.getDate(),
        label: '周' + labels[d.getDay()],
        done: !!doneMap[date]
      })
    }

    // 今日训练后的拉伸环节（旧计划没有 weeklyStretches 字段，取不到就是 0 个）
    const todayStretches = (plan && plan.weeklyStretches && plan.weeklyStretches[dayKey]) || []
    const todayStretchCount = todayStretches.length
    const todayStretchSeconds = todayStretches.reduce((sum, item) => sum + (item.seconds || 30), 0)

    this.setData({
      plan: plan,
      streak: store.getCurrentStreak(),
      longestStreak: store.getLongestStreak(),
      totalCheckins: checkins.length,
      weekDays: weekDays,
      todayText: today,
      isTrainingDay: !!(plan && plan.weeklySchedule[dayKey] && plan.weeklySchedule[dayKey].length),
      todayName: common.dayNameOf(dayKey),
      todayStretchCount: todayStretchCount,
      todayStretchMinutes: Math.max(1, Math.round(todayStretchSeconds / 60)),
      todayItems: plan && plan.weeklySchedule[dayKey]
        ? plan.weeklySchedule[dayKey].map((item) => {
            const ex = common.getExercise(item.exerciseId)
            return {
              name: common.displayName(ex),
              sets: item.sets,
              reps: item.reps,
              restSeconds: item.restSeconds
            }
          })
        : []
    })
  },

  goOnboarding() {
    wx.navigateTo({ url: '/pages/onboarding/onboarding' })
  },

  goWorkout() {
    const plan = store.getActivePlan()
    const query = plan ? '?id=' + plan.id : ''
    wx.navigateTo({ url: '/pages/workout/workout' + query })
  },

  goPlanDetail() {
    const plan = store.getActivePlan()
    if (plan) wx.navigateTo({ url: '/pages/plan-detail/plan-detail?id=' + plan.id })
  }
})
