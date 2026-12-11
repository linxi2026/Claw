// 端到端验证：store 写入 -> afterWrite -> cloudSync.push -> 云端 upsert
// 用 mock 云客户端验证三种人为操作确实进入云端快照，不依赖真机。
const assert = require('assert')

const mem = {}
const appGlobalData = {}
global.getApp = () => ({
  globalData: appGlobalData,
  ensureSession: async () => ({ data: { user: { id: 'u_123', name: 'tester', email: 'a@b.com' } } })
})
global.wx = {
  getStorageSync: (k) => (k in mem ? mem[k] : ''),
  setStorageSync: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)) },
  removeStorageSync: (k) => { delete mem[k] },
  showToast: () => {},
  getAccountInfoSync: () => ({ miniProgram: { appId: 'wx_test' } }),
  request: () => ({}),
  reLaunch: () => {}
}

const session = { data: { user: { id: 'u_123', name: 'tester', email: 'a@b.com' } } }
const calls = []
const fakeCloud = {
  auth: { getSession: async () => session },
  database: {
    from(table) {
      // select 返回可 order 的 thenable，模拟 supabase 风格链式查询
      const selectResult = { data: [], error: null }
      selectResult.order = function () { return Promise.resolve(selectResult) }
      return {
        select() { return selectResult },
        insert(row) {
          calls.push({ op: 'insert', table, row })
          return { select: async () => ({ data: [{ id: 1 }], error: null }) }
        }
      }
    }
  }
}

// 注入 mock cloud，绕过真实 SDK 初始化
const cloudPath = require.resolve('../miniprogram/utils/cloud.js')
require.cache[cloudPath] = { id: cloudPath, filename: cloudPath, loaded: true, exports: { cloud: fakeCloud } }

const store = require('../miniprogram/utils/store.js')
const cloudSync = require('../miniprogram/utils/cloudSync.js')
cloudSync.init(() => store.exportData())
store.setAfterWrite(cloudSync.push)

// 模拟三种人为操作：个人信息、制定计划、打卡
store.saveProfile({ age: 30, height: 175, weight: 70 })
store.savePlan({ id: 'p1', name: 'test', weeklySchedule: {}, dayNames: [] })
store.addCheckIn({ date: '2026-12-05', exercisesDone: 5 })
cloudSync.push(true)

setTimeout(() => {
  const status = cloudSync.getStatus()
  console.log('同步状态:', JSON.stringify(status))
  assert(!status.lastError, '不应有同步错误: ' + status.lastError)
  assert(calls.length > 0, '应产生云端写入调用')
  console.log('云端写入次数:', calls.length, '| 表名:', calls[0].table)
  const payload = calls[calls.length - 1].row
  assert(payload.plans && payload.plans.length === 1, '计划应写入云端')
  assert(payload.checkins && payload.checkins.length === 1, '打卡应写入云端')
  assert(payload.profile && payload.profile.age === 30, '个人信息应写入云端')
  console.log('端到端验证通过：个人信息 / 计划 / 打卡均已进入云端快照')
}, 200)
