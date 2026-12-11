// 强制登录守卫：业务页面 onShow 调用，未登录一律跳转登录页。
// 登录页自身不能调用，否则会自跳转死循环。
const LOGIN_PAGE = '/pages/login/login'

function toLogin(replace) {
  const url = LOGIN_PAGE
  // tabBar 页面不能用 navigateTo，统一用 reLaunch 清栈，避免“返回”绕回业务页
  try {
    wx.reLaunch({ url: url })
  } catch (err) {
    wx.redirectTo({ url: url })
  }
}

// 返回 Promise<session|null>：已登录返回会话，未登录跳登录页并返回 null。
async function requireSession(options) {
  const config = options || {}
  let app
  try {
    app = getApp()
  } catch (err) {
    toLogin()
    return null
  }
  let result
  try {
    result = await app.ensureSession()
  } catch (err) {
    result = null
  }
  const session = result && !result.error ? result.data : null
  if (!session) {
    if (config.loginPage !== true) toLogin()
    return null
  }
  // 登录态有效，但本地 user 命名空间丢失（例如清过缓存）时补写，保证按用户隔离
  const store = require('./store.js')
  if (!store.getUser() && session.user) {
    const id = session.user.id || session.user.email || ''
    if (id) store.saveUser({ openid: id, email: session.user.email || '', name: session.user.name || '', loginAt: Date.now() })
  }
  return session
}

module.exports = {
  requireSession: requireSession,
  toLogin: toLogin
}
