const store = require('../../utils/store.js')
const common = require('../../utils/common.js')
const authGuard = require('../../utils/authGuard.js')

Page({
  data: {
    planId: '',
    planName: '',
    dayName: '',
    items: [],
    stretches: [],
    stretchesDone: 0,
    stretchTotalSeconds: 0,
    stretchTotalMinutes: 0,
    doneCount: 0,
    percent: 0,
    note: '',
    restDayTip: false,
    noPlan: false
  },

  async onShow() {
    await authGuard.requireSession()
  },

  onLoad(options) {
    // 优先用入口传来的计划 id，其次用启用计划；两条路都走 store 的 globalData 兜底
    const plans = store.getPlans()
    let plan = options && options.id
      ? plans.find((item) => item.id === options.id) || null
      : null
    if (!plan) plan = store.getActivePlan()
    if (plan) store.setActivePlan(plan.id)

    const now = new Date()
    const dayKey = common.dayKeyOf(now)
    let raw = plan && plan.weeklySchedule ? (plan.weeklySchedule[dayKey] || []) : []
    // 训练后拉伸：跟训练日同一个 key 取；旧计划没有这个字段就当空
    const stretchMap = (plan && plan.weeklyStretches) || {}
    let rawStretches = stretchMap[dayKey] || []
    let restDayTip = false

    if (plan && !raw.length) {
      // 今天不是训练日时，展示计划里第一个训练日，避免点进来一片空白
      const firstKey = common.DAY_KEYS.find((key) => (plan.weeklySchedule[key] || []).length)
      if (firstKey) {
        raw = plan.weeklySchedule[firstKey]
        rawStretches = stretchMap[firstKey] || []
        restDayTip = true
      }
    }

    const items = raw.map((item) => {
      const ex = common.getExercise(item.exerciseId)
      return {
        exerciseId: item.exerciseId,
        name: common.displayName(ex),
        equipment: ex ? ex.equipmentZh : '--',
        instructions: ex ? ex.instructions : '',
        sets: item.sets,
        reps: item.reps,
        restSeconds: item.restSeconds,
        done: false
      }
    })
    const stretches = rawStretches.map((item) => {
      const ex = common.getExercise(item.exerciseId)
      return {
        exerciseId: item.exerciseId,
        name: common.displayName(ex),
        instructions: ex ? ex.instructions : '',
        seconds: item.seconds || 30,
        done: false
      }
    })
    const stretchTotalSeconds = stretches.reduce((sum, item) => sum + item.seconds, 0)
    // 分钟数向上取整，30 秒也显示 1 分钟，避免出现「0 分钟」
    const stretchTotalMinutes = Math.max(1, Math.ceil(stretchTotalSeconds / 60))
    wx.setNavigationBarTitle({
      title: (restDayTip ? '计划预览 · ' : '') + common.dayNameOf(dayKey) + '训练'
    })
    this.setData({
      planId: plan ? plan.id : '',
      planName: plan ? plan.name : '',
      dayName: common.dayNameOf(dayKey),
      restDayTip: restDayTip,
      noPlan: !plan,
      items: items,
      stretches: stretches,
      stretchesDone: 0,
      stretchTotalSeconds: stretchTotalSeconds,
      stretchTotalMinutes: stretchTotalMinutes,
      doneCount: 0,
      percent: 0
    })
  },

  toggleItem(e) {
    const index = Number(e.currentTarget.dataset.index)
    const items = this.data.items.slice()
    items[index].done = !items[index].done
    const doneCount = items.filter((item) => item.done).length
    this.setData({
      items: items,
      doneCount: doneCount,
      percent: items.length ? Math.round(doneCount / items.length * 100) : 0
    })
  },

  // 拉伸项的勾选与训练动作分开计数，完成度只统计力量动作，拉伸单独显示进度
  toggleStretch(e) {
    const index = Number(e.currentTarget.dataset.index)
    const stretches = this.data.stretches.slice()
    if (!stretches[index]) return
    stretches[index].done = !stretches[index].done
    this.setData({
      stretches: stretches,
      stretchesDone: stretches.filter((item) => item.done).length
    })
  },

  onNote(e) {
    this.setData({ note: e.detail.value })
  },

  onFinish() {
    const doneCount = this.data.doneCount
    if (!doneCount) {
      wx.showToast({ title: '请至少完成一个动作', icon: 'none' })
      return
    }
    const plans = store.getPlans()
    const plan = plans.find((item) => item.id === this.data.planId) || store.getActivePlan()
    const date = store.formatDate(new Date())
    const record = {
      date: date,
      planId: plan ? plan.id : '',
      planName: plan ? plan.name : '',
      exercisesDone: doneCount,
      exercisesTotal: this.data.items.length,
      // 拉伸环节不是强制项，单独记一列，不影响打卡判定
      stretchesDone: this.data.stretchesDone,
      stretchesTotal: this.data.stretches.length,
      note: this.data.note,
      createdAt: Date.now()
    }
    store.addCheckIn(record)
    wx.showModal({
      title: '打卡成功',
      content: '完成 ' + doneCount + ' 个动作，连续打卡 ' + store.getCurrentStreak() + ' 天',
      showCancel: false,
      success: () => wx.switchTab({ url: '/pages/checkin/checkin' })
    })
  },

  goOnboarding() {
    wx.navigateTo({ url: '/pages/onboarding/onboarding' })
  },

  goBack() {
    wx.navigateBack()
  }
})
