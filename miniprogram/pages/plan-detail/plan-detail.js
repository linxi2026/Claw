const store = require('../../utils/store.js')
const common = require('../../utils/common.js')
const authGuard = require('../../utils/authGuard.js')

const GOAL_LABELS = {
  muscle_gain: '增肌', fat_loss: '减脂', toning: '塑形', strength: '力量', endurance: '耐力'
}

Page({
  data: {
    plan: null,
    days: [],
    goalLabels: [],
    profileText: '',
    restText: '无',
    active: false
  },

  async onShow() {
    await authGuard.requireSession()
  },

  onLoad(options) {
    const id = options.id || ''
    const plans = store.getPlans()
    let plan = plans.find((item) => item.id === id)
    if (!plan) plan = store.getActivePlan()
    if (!plan) return

    const active = store.getActivePlan()
    const stretchMap = plan.weeklyStretches || {}
    const days = common.DAY_KEYS.map((key) => {
      const items = plan.weeklySchedule[key] || []
      // 训练后拉伸环节：旧计划没有 weeklyStretches 字段，空数组兼容
      const stretches = (stretchMap[key] || []).map((item) => {
        const ex = common.getExercise(item.exerciseId)
        return {
          name: common.displayName(ex),
          seconds: item.seconds || 30
        }
      })
      const stretchSeconds = stretches.reduce((sum, s) => sum + s.seconds, 0)
      return {
        key: key,
        name: common.dayNameOf(key),
        rest: items.length === 0,
        items: items.map((item) => {
          const ex = common.getExercise(item.exerciseId)
          return {
            name: common.displayName(ex),
            sets: item.sets,
            reps: item.reps,
            restSeconds: item.restSeconds
          }
        }),
        stretches: stretches,
        // 拉伸总时长向上取整到分钟，至少 1 分钟
        stretchTotal: Math.max(1, Math.round(stretchSeconds / 60))
      }
    })

    const snapshot = plan.profileSnapshot || {}
    const goals = (snapshot.goals || []).map((g) => GOAL_LABELS[g] || g)
    const genderText = snapshot.gender === 'female' ? '女' : '男'
    const profileText = [
      genderText, (snapshot.age || '--') + '岁',
      (snapshot.height || '--') + 'cm', (snapshot.weight || '--') + 'kg',
      snapshot.level === 'advanced' ? '高阶' : snapshot.level === 'intermediate' ? '进阶' : '新手'
    ].join(' · ')

    wx.setNavigationBarTitle({ title: plan.name })

    this.setData({
      plan: plan,
      days: days,
      goalLabels: goals,
      profileText: profileText,
      restText: plan.restDays && plan.restDays.length ? plan.restDays.join('、') : '无',
      active: !!(active && active.id === plan.id)
    })
  },

  goWorkout() {
    wx.navigateTo({ url: '/pages/workout/workout?id=' + this.data.plan.id })
  },

  goBack() {
    wx.navigateBack()
  }
})
