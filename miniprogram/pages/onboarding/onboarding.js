const store = require('../../utils/store.js')
const generator = require('../../utils/planGenerator.js')
const exercises = require('../../data/exercises.js')
const authGuard = require('../../utils/authGuard.js')

const DEFAULT_DAY_HINTS = {
  1: '周一',
  2: '周一、周四',
  3: '周一、周三、周五',
  4: '周一、周二、周四、周五',
  5: '周一至周五',
  6: '周一至周六',
  7: '每天'
}

const MULTI_MAP = {
  goals: 'goalOptions',
  focusAreas: 'focusOptions',
  injuries: 'injuryOptions',
  trainingDays: 'dayOptions'
}

Page({
  data: {
    form: {
      gender: 'male',
      age: '',
      height: '',
      weight: '',
      goals: ['fat_loss'],
      equipment: 'bodyweight',
      frequency: 3,
      trainingDays: [],
      duration: 45,
      focusAreas: ['legs', 'core'],
      level: 'beginner',
      injuries: []
    },
    genders: [
      { value: 'male', label: '男' },
      { value: 'female', label: '女' }
    ],
    goalOptions: [
      { value: 'fat_loss', label: '减脂' },
      { value: 'muscle_gain', label: '增肌' },
      { value: 'toning', label: '塑形' },
      { value: 'strength', label: '力量' },
      { value: 'endurance', label: '耐力' }
    ],
    equipments: [
      { value: 'bodyweight', label: '徒手' },
      { value: 'dumbbell', label: '哑铃' },
      { value: 'home', label: '家庭器械' },
      { value: 'gym', label: '健身房' }
    ],
    frequencies: [
      { value: 1, label: '1 天' },
      { value: 2, label: '2 天' },
      { value: 3, label: '3 天' },
      { value: 4, label: '4 天' },
      { value: 5, label: '5 天' },
      { value: 6, label: '6 天' },
      { value: 7, label: '7 天' }
    ],
    dayOptions: [
      { value: 'monday', label: '周一' },
      { value: 'tuesday', label: '周二' },
      { value: 'wednesday', label: '周三' },
      { value: 'thursday', label: '周四' },
      { value: 'friday', label: '周五' },
      { value: 'saturday', label: '周六' },
      { value: 'sunday', label: '周日' }
    ],
    durations: [
      { value: 30, label: '30 分钟' },
      { value: 45, label: '45 分钟' },
      { value: 60, label: '60 分钟' },
      { value: 90, label: '90 分钟' }
    ],
    focusOptions: [
      { value: 'chest', label: '胸' },
      { value: 'back', label: '背' },
      { value: 'legs', label: '腿' },
      { value: 'shoulders', label: '肩' },
      { value: 'arms', label: '手臂' },
      { value: 'core', label: '核心' }
    ],
    levels: [
      { value: 'beginner', label: '新手' },
      { value: 'intermediate', label: '进阶' },
      { value: 'advanced', label: '高阶' }
    ],
    injuryOptions: [
      { value: 'knee', label: '膝盖' },
      { value: 'waist', label: '腰背' },
      { value: 'shoulder', label: '肩部' }
    ],
    frequencyHint: DEFAULT_DAY_HINTS[3],
    // 当前聚焦的输入框，用于切换聚焦态描边
    focusField: ''
  },

  async onShow() {
    await authGuard.requireSession()
  },

  onLoad() {
    const profile = store.getProfile()
    if (profile) {
      const form = Object.assign({}, this.data.form, profile)
      // 微信 input 的 value 必须是字符串；profile 里 age/height/weight 存的是数字，直接回填真机会显示异常
      ;['age', 'height', 'weight'].forEach((key) => {
        if (form[key] !== '' && form[key] !== null && form[key] !== undefined) {
          form[key] = String(form[key])
        }
      })
      // 上次指定了星期几，则训练天数以实际选择数量为准
      const days = form.trainingDays || []
      if (days.length) form.frequency = days.length
      this.setData({ form: form })
    }
    this.refreshOptions()
    this.updateFrequencyHint()
  },

  updateFrequencyHint() {
    this.setData({ frequencyHint: DEFAULT_DAY_HINTS[this.data.form.frequency] || DEFAULT_DAY_HINTS[3] })
  },

  refreshOptions() {
    const patch = {}
    Object.keys(MULTI_MAP).forEach((field) => {
      const key = MULTI_MAP[field]
      const selected = this.data.form[field] || []
      patch[key] = this.data[key].map((item) => Object.assign({}, item, {
        checked: selected.indexOf(item.value) >= 0
      }))
    })
    this.setData(patch)
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ ['form.' + field]: e.detail.value })
  },

  onFocus(e) {
    this.setData({ focusField: e.currentTarget.dataset.field || '' })
  },

  onBlur() {
    this.setData({ focusField: '' })
  },

  onSingle(e) {
    const field = e.currentTarget.dataset.field
    let value = e.currentTarget.dataset.value
    if (field === 'frequency' || field === 'duration') value = Number(value)
    // 点天数 = 使用默认日期排布，清掉之前手动指定的星期几
    if (field === 'frequency') {
      this.setData({ 'form.frequency': value, 'form.trainingDays': [] }, () => {
        this.refreshOptions()
        this.updateFrequencyHint()
      })
      return
    }
    this.setData({ ['form.' + field]: value })
  },

  onMulti(e) {
    const field = e.currentTarget.dataset.field
    const value = e.currentTarget.dataset.value
    const selected = (this.data.form[field] || []).slice()
    const index = selected.indexOf(value)
    if (index >= 0) selected.splice(index, 1)
    else selected.push(value)
    if (field === 'trainingDays') {
      // 指定了星期几，训练天数自动跟随选择数量；全部取消则保留原天数走默认排布
      this.setData({
        'form.trainingDays': selected,
        'form.frequency': selected.length || this.data.form.frequency
      }, () => {
        this.refreshOptions()
        this.updateFrequencyHint()
      })
      return
    }
    this.setData({ ['form.' + field]: selected }, () => this.refreshOptions())
  },

  onGenerate() {
    const form = this.data.form
    const age = Number(form.age)
    const height = Number(form.height)
    const weight = Number(form.weight)
    if (!age || age < 10 || age > 100) {
      wx.showToast({ title: '请填写正确年龄', icon: 'none' })
      return
    }
    if (!height || height < 120 || height > 230) {
      wx.showToast({ title: '请填写正确身高', icon: 'none' })
      return
    }
    if (!weight || weight < 30 || weight > 250) {
      wx.showToast({ title: '请填写正确体重', icon: 'none' })
      return
    }
    if (!form.goals.length) {
      wx.showToast({ title: '请至少选一个目标', icon: 'none' })
      return
    }

    const input = Object.assign({}, form, { age, height, weight })
    const plan = generator.generateWorkoutPlan(exercises, input)
    plan.id = 'plan_' + Date.now()
    plan.createdAt = store.formatDate(new Date())

    store.saveProfile(input)
    store.savePlan(plan)
    store.setActivePlan(plan.id)

    // 每个训练日都配了对应部位的拉伸，弹窗里说明一下，用户才知道练完还有放松环节
    const stretchPerDay = plan.trainingDays && plan.trainingDays.length
      ? (plan.weeklyStretches[plan.trainingDays[0]] || []).length
      : 0
    const stretchTip = stretchPerDay ? '\n每个训练日结束后配 ' + stretchPerDay + ' 个拉伸放松' : ''

    wx.showModal({
      title: '生成成功',
      content: plan.name + '，共 ' + plan.dayNames.length + ' 个训练日。\nBMI ' + (plan.bmi || '--') + stretchTip,
      showCancel: false,
      success: () => wx.switchTab({ url: '/pages/home/home' })
    })
  }
})
