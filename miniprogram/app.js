// 全局初始化：会话缓存 + 本地存储 + 云端写入钩子。
// 强制登录由各页面 onShow 的 auth 守卫完成；这里只维护一份可复用的会话 Promise，避免每个页面重复请求。
const { cloud } = require('./utils/cloud')
const store = require('./utils/store.js')
const cloudSync = require('./utils/cloudSync.js')

App({
  globalData: {
    version: '2.0.0',
    // 跨页面缓存当前计划：避免预览环境里 storage 读取时序导致「开始训练」读不到计划
    activePlan: null
  },

  onLaunch() {
    store.initStorage()
    // 任何本地业务写入后，自动把整包快照推到云端（未登录时 cloudSync 内部会跳过）
    cloudSync.init(function () { return store.exportData() })
    store.setAfterWrite(cloudSync.push)
  },

  // 复用同一份会话请求；登录/退出后由 resetSession 清空，下次调用会重新获取
  ensureSession() {
    if (!this.sessionPromise) {
      this.sessionPromise = cloud.auth.getSession()
    }
    return this.sessionPromise
  },

  resetSession() {
    this.sessionPromise = null
  }
})
