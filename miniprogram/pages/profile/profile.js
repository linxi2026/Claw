const store = require('../../utils/store.js')
const common = require('../../utils/common.js')
const authGuard = require('../../utils/authGuard.js')
const cloudSync = require('../../utils/cloudSync.js')
const { cloud } = require('../../utils/cloud.js')

const GOAL_LABELS = {
  muscle_gain: '增肌', fat_loss: '减脂', toning: '塑形', strength: '力量', endurance: '耐力'
}
const EQUIP_LABELS = {
  bodyweight: '徒手', dumbbell: '哑铃', home: '家庭器械', gym: '健身房'
}
const LEVEL_LABELS = { beginner: '新手', intermediate: '进阶', advanced: '高阶' }

// BMI 分级（中国成人标准）：<18.5 偏瘦 / 18.5-24 正常 / 24-28 偏胖 / >=28 肥胖
const BMI_LEVELS = [
  { max: 18.5, level: '偏瘦', hint: 'BMI 低于健康区间，建议增加营养与力量训练', warn: true },
  { max: 24, level: '正常', hint: 'BMI 处于健康区间，保持当前节奏', warn: false },
  { max: 28, level: '偏胖', hint: 'BMI 高于健康区间，建议增加有氧训练', warn: true }
]
const BMI_OVERWEIGHT = { level: '肥胖', hint: 'BMI 明显偏高，建议循序渐进控制体重', warn: true }

function bmiMeta(value) {
  const num = Number(value)
  if (!num || isNaN(num)) {
    return { level: '', hint: '填写身高体重后自动计算', warn: false }
  }
  for (let i = 0; i < BMI_LEVELS.length; i += 1) {
    if (num < BMI_LEVELS[i].max) return BMI_LEVELS[i]
  }
  return BMI_OVERWEIGHT
}

Page({
  data: {
    profile: null,
    genderText: '男',
    // bmi 统一为 number|null（与 planGenerator 保持一致），展示用 bmiText
    bmi: null,
    bmiText: '--',
    bmiLevel: '',
    bmiHint: '填写身高体重后自动计算',
    bmiWarn: false,
    goalText: '',
    equipText: '',
    levelText: '',
    planCount: 0,
    checkinCount: 0,
    exerciseCount: common.exercises.length,
    avatarText: 'F',
    logged: false,
    userName: '',
    syncOk: true,
    syncText: '数据自动云端同步'
  },

  async onShow() {
    const session = await authGuard.requireSession()
    if (!session) return
    this.refresh(session)
  },

  refresh(session) {
    const profile = store.getProfile()
    // 数值源：0 表示身高体重未填全，此时不计算、不展示分级
    let bmiValue = 0
    let goalText = ''
    if (profile) {
      const height = Number(profile.height) || 0
      const weight = Number(profile.weight) || 0
      if (height && weight) bmiValue = weight / Math.pow(height / 100, 2)
      goalText = (profile.goals || []).map((g) => GOAL_LABELS[g] || g).join('、')
    }
    const user = session && session.user ? session.user : null
    const userText = (user && (user.name || user.email)) || ''
    const status = cloudSync.getStatus()
    const meta = bmiMeta(bmiValue)
    this.setData({
      profile: profile,
      genderText: profile && profile.gender === 'female' ? '女' : '男',
      bmi: bmiValue ? Number(bmiValue.toFixed(1)) : null,
      bmiText: bmiValue ? bmiValue.toFixed(1) : '--',
      bmiLevel: meta.level,
      bmiHint: meta.hint,
      bmiWarn: meta.warn,
      goalText: goalText,
      equipText: profile ? (EQUIP_LABELS[profile.equipment] || profile.equipment) : '',
      levelText: profile ? (LEVEL_LABELS[profile.level] || '新手') : '',
      planCount: store.getPlans().length,
      checkinCount: store.getCheckins().length,
      logged: !!user,
      userName: userText,
      avatarText: userText ? userText.charAt(0).toUpperCase() : 'F',
      syncOk: !status.lastError,
      syncText: status.lastError
        ? '云端同步异常：' + status.lastError
        : (status.lastSyncedAt ? '数据已云端同步' : '数据将自动云端同步')
    })
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  // 退出登录：清会话 + 清本地账号数据，回到登录页（数据已存云端，下次登录恢复）
  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '退出后需重新登录才能使用。训练和打卡数据已保存在云端，下次登录会自动恢复。',
      success: async (res) => {
        if (!res.confirm) return
        try { await cloud.auth.signOut() } catch (err) { /* 本地会话照常清理 */ }
        getApp().resetSession()
        store.clearUser()
        wx.reLaunch({ url: '/pages/login/login' })
      }
    })
  },

  goOnboarding() {
    wx.navigateTo({ url: '/pages/onboarding/onboarding' })
  },

  onClear() {
    wx.showModal({
      title: '清空所有数据',
      content: '将删除个人信息、全部训练计划和打卡记录，云端数据也会一并清空，且无法恢复。确认继续吗？',
      confirmText: '确认清空',
      confirmColor: '#d9534f',
      success: (res) => {
        if (!res.confirm) return
        store.clearAll()
        // store.clearAll 触发写入钩子，把空快照同步到云端；再显式清一次兜底
        cloudSync.clearRemote(function () {})
        wx.showToast({ title: '已清空', icon: 'success' })
        wx.reLaunch({ url: '/pages/home/home' })
      }
    })
  }
})
