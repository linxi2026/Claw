// 本地存储层：业务数据按用户 openid 隔离；未登录时用 guest 命名空间
// 支持登录后与云端同步，写入完成后触发 afterWrite 钩子

const KEYS = {
  USER: 'fitplan_user',
  PROFILE: 'profile',
  PLANS: 'plans',
  CHECKINS: 'checkins',
  ACTIVE: 'active_plan'
}

let afterWrite = null

function read(key, fallback) {
  try {
    const value = wx.getStorageSync(key)
    return value === '' || value === null || value === undefined ? fallback : value
  } catch (err) {
    return fallback
  }
}

function write(key, value) {
  try {
    wx.setStorageSync(key, value)
  } catch (err) {
    wx.showToast({ title: '本地存储失败', icon: 'none' })
  }
}

// 应用内缓存：预览环境跨页跳转时 storage 可能不同步，用 globalData 兜底
function getGlobal() {
  try {
    return getApp().globalData || {}
  } catch (err) {
    return {}
  }
}

function getUser() {
  return read(KEYS.USER, null)
}

function saveUser(user) {
  write(KEYS.USER, user)
  // 切换用户后，清掉上一账号在 globalData 里的计划缓存
  getGlobal().activePlan = null
}

function clearUser() {
  try { wx.removeStorageSync(KEYS.USER) } catch (err) { /* 忽略 */ }
  getGlobal().activePlan = null
}

function namespace() {
  const user = getUser()
  return user && user.openid ? user.openid : 'guest'
}

function fullKey(name) {
  return name === KEYS.USER ? name : 'fitplan_' + name + '_' + namespace()
}

function readName(name, fallback) {
  return read(fullKey(name), fallback)
}

function writeName(name, value) {
  write(fullKey(name), value)
}

function notifyWrite() {
  if (typeof afterWrite === 'function') afterWrite()
}

function setAfterWrite(fn) {
  afterWrite = fn
}

// 兼容旧版固定 key 的数据，第一次启动时迁移到 guest 命名空间
function migrateLegacy() {
  const map = [
    [KEYS.PROFILE, 'fitplan_profile'],
    [KEYS.PLANS, 'fitplan_plans'],
    [KEYS.CHECKINS, 'fitplan_checkins'],
    [KEYS.ACTIVE, 'fitplan_active_plan']
  ]
  map.forEach((pair) => {
    try {
      const oldValue = wx.getStorageSync(pair[1])
      const newKey = fullKey(pair[0])
      const newValue = wx.getStorageSync(newKey)
      if (oldValue !== '' && oldValue !== null && oldValue !== undefined &&
          (newValue === '' || newValue === null || newValue === undefined)) {
        wx.setStorageSync(newKey, oldValue)
      }
    } catch (err) { /* 忽略 */ }
  })
}

function initStorage() {
  migrateLegacy()
  readName(KEYS.PLANS, [])
  readName(KEYS.CHECKINS, [])
}

function getProfile() {
  return readName(KEYS.PROFILE, null)
}

function saveProfile(profile) {
  writeName(KEYS.PROFILE, profile)
  notifyWrite()
}

function getPlans() {
  return readName(KEYS.PLANS, [])
}

function savePlan(plan) {
  const plans = getPlans()
  const index = plans.findIndex(function (item) { return item.id === plan.id })
  if (index >= 0) {
    plans[index] = plan
  } else {
    plans.unshift(plan)
  }
  writeName(KEYS.PLANS, plans)
  if (!readName(KEYS.ACTIVE, '')) {
    setActivePlan(plan.id)
  }
  notifyWrite()
}

function deletePlan(id) {
  const plans = getPlans().filter(function (item) { return item.id !== id })
  writeName(KEYS.PLANS, plans)
  if (readName(KEYS.ACTIVE, '') === id) {
    const next = plans[0] || null
    writeName(KEYS.ACTIVE, next ? next.id : '')
    getGlobal().activePlan = next
  } else if (getGlobal().activePlan && getGlobal().activePlan.id === id) {
    getGlobal().activePlan = plans[0] || null
  }
  notifyWrite()
}

function getActivePlan() {
  // 1) 优先应用内缓存（同一小程序实例最可靠）
  const cached = getGlobal().activePlan
  if (cached && cached.weeklySchedule) return cached
  // 2) 退回本地存储
  const plans = getPlans()
  const id = readName(KEYS.ACTIVE, '')
  const found = plans.find(function (item) { return item.id === id })
  const result = found || plans[0] || null
  if (result) getGlobal().activePlan = result
  return result
}

function setActivePlan(id) {
  writeName(KEYS.ACTIVE, id)
  const plan = getPlans().find(function (item) { return item.id === id })
  if (plan) getGlobal().activePlan = plan
  notifyWrite()
}

function getCheckins() {
  return readName(KEYS.CHECKINS, [])
}

function addCheckIn(record) {
  const records = getCheckins()
  const index = records.findIndex(function (item) { return item.date === record.date })
  if (index >= 0) {
    records[index] = record
  } else {
    records.push(record)
  }
  records.sort(function (a, b) { return a.date < b.date ? 1 : -1 })
  writeName(KEYS.CHECKINS, records)
  notifyWrite()
}

function deleteCheckIn(date) {
  writeName(KEYS.CHECKINS, getCheckins().filter(function (item) { return item.date !== date }))
  notifyWrite()
}

function getCheckinByDate(date) {
  return getCheckins().find(function (item) { return item.date === date }) || null
}

function formatDate(date) {
  const d = date || new Date()
  const month = d.getMonth() + 1 < 10 ? '0' + (d.getMonth() + 1) : String(d.getMonth() + 1)
  const day = d.getDate() < 10 ? '0' + d.getDate() : String(d.getDate())
  return d.getFullYear() + '-' + month + '-' + day
}

function shiftDate(dateStr, days) {
  const parts = dateStr.split('-')
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
  d.setDate(d.getDate() + days)
  return formatDate(d)
}

function getCurrentStreak() {
  const dates = getCheckins().map(function (item) { return item.date })
  if (!dates.length) return 0
  const set = {}
  dates.forEach(function (date) { set[date] = true })
  let cursor = formatDate(new Date())
  if (!set[cursor]) cursor = shiftDate(cursor, -1)
  let streak = 0
  while (set[cursor]) {
    streak++
    cursor = shiftDate(cursor, -1)
  }
  return streak
}

function getLongestStreak() {
  const dates = getCheckins().map(function (item) { return item.date }).sort()
  if (!dates.length) return 0
  let longest = 1
  let current = 1
  for (let i = 1; i < dates.length; i++) {
    current = dates[i] === shiftDate(dates[i - 1], 1) ? current + 1 : 1
    longest = Math.max(longest, current)
  }
  return longest
}

// 导出当前用户的全部本地数据，供云同步上传
function exportData() {
  const active = getActivePlan()
  return {
    profile: getProfile(),
    plans: getPlans(),
    checkins: getCheckins(),
    activeId: active ? active.id : ''
  }
}

// 用云端数据覆盖当前用户命名空间下的本地数据
function applyRemote(data) {
  if (!data) return
  if (data.profile) writeName(KEYS.PROFILE, data.profile)
  if (Array.isArray(data.plans)) writeName(KEYS.PLANS, data.plans)
  if (Array.isArray(data.checkins)) writeName(KEYS.CHECKINS, data.checkins)

  const plans = getPlans()
  let activeId = data.activeId
  if (!activeId || !plans.some(function (item) { return item.id === activeId })) {
    activeId = plans.length ? plans[0].id : ''
  }
  writeName(KEYS.ACTIVE, activeId)
  getGlobal().activePlan = plans.find(function (item) { return item.id === activeId }) || null
}

function clearAll() {
  Object.keys(KEYS).forEach(function (key) {
    if (key === KEYS.USER) return
    try { wx.removeStorageSync(fullKey(key)) } catch (err) { /* 忽略 */ }
  })
  getGlobal().activePlan = null
  notifyWrite()
}

module.exports = {
  getUser: getUser,
  saveUser: saveUser,
  clearUser: clearUser,
  namespace: namespace,
  initStorage: initStorage,
  setAfterWrite: setAfterWrite,
  exportData: exportData,
  applyRemote: applyRemote,
  getProfile: getProfile,
  saveProfile: saveProfile,
  getPlans: getPlans,
  savePlan: savePlan,
  deletePlan: deletePlan,
  getActivePlan: getActivePlan,
  setActivePlan: setActivePlan,
  getCheckins: getCheckins,
  addCheckIn: addCheckIn,
  deleteCheckIn: deleteCheckIn,
  getCheckinByDate: getCheckinByDate,
  formatDate: formatDate,
  getCurrentStreak: getCurrentStreak,
  getLongestStreak: getLongestStreak,
  clearAll: clearAll
}
