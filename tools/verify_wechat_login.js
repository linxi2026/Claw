// 验证微信登录链路：wx.login -> signInWithWechat -> 会话建立 -> 无邮箱身份兜底 -> 云端快照同步 -> 跳转首页
// 同时验证微信/邮箱两种入口的切换状态，以及失败时不会伪造登录态。
const assert = require('assert')

const mem = {}
let currentSession = null
let cachedPromise = null
let appResetCount = 0
let pullCount = 0
let pushCount = 0
let pushImmediate = null
let relaunchUrl = ''
const loginCalls = []
const toastTitles = []

let pageDef = null
global.Page = (def) => { pageDef = def }

global.getApp = () => ({
  ensureSession() {
    if (!cachedPromise) cachedPromise = fakeCloud.auth.getSession()
    return cachedPromise
  },
  resetSession() {
    cachedPromise = null
    appResetCount++
  }
})

global.wx = {
  getStorageSync: (k) => (k in mem ? mem[k] : ''),
  setStorageSync: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)) },
  removeStorageSync: (k) => { delete mem[k] },
  showToast: (opt) => { toastTitles.push(opt.title) },
  getAccountInfoSync: () => ({ miniProgram: { appId: 'wx_runtime_appid' } }),
  login: (opts) => opts.success({ code: 'code_from_wx_login' }),
  reLaunch: (opt) => { relaunchUrl = opt.url }
}

// 微信登录用户只有 id，没有 email / name —— 这是最容易漏掉兜底的场景
const wechatSession = { data: { user: { id: 'u_wx_only_123' } } }
const fakeCloud = {
  auth: {
    getSession: async () => currentSession
      ? { data: currentSession }
      : { data: null, error: { message: 'unauthenticated' } },
    signInWithWechat: async (code, appid) => {
      loginCalls.push({ code, appid })
      currentSession = wechatSession.data
      return { data: currentSession }
    }
  }
}

// 注入 mock：云客户端 + 同步层（同步层本身已由 verify_sync.js 覆盖）
const cloudPath = require.resolve('../miniprogram/utils/cloud.js')
require.cache[cloudPath] = { id: cloudPath, filename: cloudPath, loaded: true, exports: { cloud: fakeCloud } }
const syncPath = require.resolve('../miniprogram/utils/cloudSync.js')
require.cache[syncPath] = {
  id: syncPath,
  filename: syncPath,
  loaded: true,
  exports: {
    pull: (cb) => { pullCount++; cb(true, null) },
    push: (immediate) => { pushCount++; pushImmediate = immediate }
  }
}

const store = require('../miniprogram/utils/store.js')
require('../miniprogram/pages/login/login.js')
assert(pageDef, 'Page 定义应被加载')

// 构造页面实例：setData 合并到 data，方法直接挂在实例上
const page = Object.assign({}, pageDef, {
  data: Object.assign({}, pageDef.data),
  setData(patch) { Object.assign(this.data, patch) }
})

;(async () => {
  // 1. 未登录时展示默认微信入口
  await page.onShow()
  assert.strictEqual(page.data.logged, false, '初始应为未登录')
  assert.strictEqual(page.data.mode, 'wechat', '默认入口应为微信登录')

  // 2. 切换到邮箱再切回微信
  page.switchToEmail()
  assert.strictEqual(page.data.mode, 'email', '应能切换到邮箱登录')
  page.switchToWechat()
  assert.strictEqual(page.data.mode, 'wechat', '应能切回微信登录')

  // 3. 微信一键登录
  page.onWechatLogin()
  await new Promise((resolve) => setTimeout(resolve, 100))

  assert.strictEqual(loginCalls.length, 1, '应调用一次 signInWithWechat')
  assert.strictEqual(loginCalls[0].code, 'code_from_wx_login', '应传入 wx.login 返回的 code')
  assert.strictEqual(loginCalls[0].appid, 'wx_runtime_appid', '应传入运行时 appid 而非硬编码值')

  assert.strictEqual(appResetCount, 1, '登录成功后应重置会话缓存')
  assert.strictEqual(page.data.logged, true, '登录成功后应显示已登录')
  assert.strictEqual(pullCount, 1, '应拉取一次云端快照')
  assert.strictEqual(pushCount, 1, '云端无数据时应把本地数据推上去')
  assert.strictEqual(pushImmediate, true, '首次同步应为立即推送')

  // 4. 微信用户没有邮箱，本地命名空间必须用 user.id 兜底
  const localUser = store.getUser()
  assert(localUser, '本地用户记录应建立')
  assert.strictEqual(localUser.openid, 'u_wx_only_123', '无邮箱时应使用 user.id 作为身份')
  assert.strictEqual(localUser.email, '', '微信登录不应伪造邮箱')

  assert.strictEqual(relaunchUrl, '/pages/home/home', '应跳转到首页')
  console.log('微信登录链路验证通过：code/appid 正确、无邮箱身份兜底生效、云端拉取与上传各一次、跳转首页')

  // 5. 失败场景不应伪造登录态
  currentSession = null
  cachedPromise = null
  relaunchUrl = ''
  fakeCloud.auth.signInWithWechat = async () => ({ data: null, error: { message: '未打开微信登录' } })
  const page2 = Object.assign({}, pageDef, {
    data: Object.assign({}, pageDef.data),
    setData(patch) { Object.assign(this.data, patch) }
  })
  await page2.onShow()
  page2.onWechatLogin()
  await new Promise((resolve) => setTimeout(resolve, 50))
  assert.strictEqual(page2.data.logged, false, '登录失败不应显示已登录')
  assert(page2.data.error, '登录失败应展示错误信息')
  assert.strictEqual(relaunchUrl, '', '登录失败不应跳转首页')
  console.log('失败场景验证通过：报错展示且不会产生伪造会话')
})().catch((err) => {
  console.error(err)
  process.exit(1)
})
