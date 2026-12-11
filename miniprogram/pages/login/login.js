// 登录页：默认微信一键登录，可切换到邮箱验证码登录。
// 本页是强制登录的唯一入口，不能调用 authGuard，否则会自跳转。
const store = require('../../utils/store.js')
const cloudSync = require('../../utils/cloudSync.js')
const { cloud } = require('../../utils/cloud.js')

function hasData(data) {
  return !!(data && (data.profile || (data.plans && data.plans.length) || (data.checkins && data.checkins.length)))
}

function maskText(text) {
  if (!text) return ''
  if (text.indexOf('@') >= 0) {
    const parts = text.split('@')
    const name = parts[0].slice(0, 2) + '***'
    return name + '@' + parts[1]
  }
  return text.slice(0, 4) + '***'
}

Page({
  data: {
    checking: true,
    logged: false,
    userText: '',
    syncing: false,
    // wechat 为默认入口，email 为切换后的邮箱验证码入口
    mode: 'wechat',
    wechatLoading: false,
    error: ''
  },

  async onShow() {
    await this.refresh()
  },

  async refresh() {
    this.setData({ checking: true })
    let session = null
    try {
      const app = getApp()
      const result = await app.ensureSession()
      if (result && !result.error) session = result.data
    } catch (err) {
      session = null
    }

    if (!session) {
      // 未登录：清掉可能残留的本地会话占位，展示登录表单
      store.clearUser()
      this.setData({ checking: false, logged: false, userText: '', error: '' })
      return
    }

    const user = session.user || {}
    // 微信登录用户没有 email / name，必须用 id 兜底，否则本地用户命名空间建立不起来
    const identity = user.email || user.name || user.id || ''
    // 已登录但本地命名空间未建立时补写，保证按用户隔离
    if (!store.getUser() && identity) {
      store.saveUser({ openid: user.id || identity, email: user.email || '', name: user.name || '', loginAt: Date.now() })
    }
    this.setData({
      checking: false,
      logged: true,
      userText: maskText(identity) || '已登录用户'
    })
  },

  switchToEmail() {
    this.setData({ mode: 'email', error: '' })
  },

  switchToWechat() {
    this.setData({ mode: 'wechat', error: '' })
  },

  // 微信一键登录：wx.login 拿 code，交给 SDK 换取 WorkBuddy 会话
  onWechatLogin() {
    if (this.data.wechatLoading) return
    this.setData({ wechatLoading: true, error: '' })
    wx.login({
      success: async (res) => {
        const code = res && res.code
        if (!code) {
          this.setData({ wechatLoading: false, error: '微信登录失败，请重试' })
          return
        }
        try {
          // 必须用运行时 appid：体验版和正式版是不同小程序，不能硬编码
          const appid = wx.getAccountInfoSync().miniProgram.appId
          const { data: session, error } = await cloud.auth.signInWithWechat(code, appid)
          if (error || !session) {
            this.setData({ wechatLoading: false, error: (error && error.message) || '微信登录失败，请重试' })
            return
          }
          this.setData({ wechatLoading: false })
          await this.onSignedIn()
        } catch (err) {
          console.error('[WorkBuddy Cloud] login failed', JSON.stringify({
            stage: 'wechat-login-handler',
            message: (err && err.message) || '微信登录失败，请重试'
          }))
          this.setData({ wechatLoading: false, error: '微信登录失败，请重试' })
        }
      },
      fail: (err) => {
        console.error('[WorkBuddy Cloud] login failed', JSON.stringify({
          stage: 'wx.login',
          message: (err && err.errMsg) || '微信登录失败'
        }))
        this.setData({ wechatLoading: false, error: (err && err.errMsg) || '微信登录失败，请重试' })
      }
    })
  },

  // login-panel 组件登录成功事件（邮箱验证码）
  async onSignedIn() {
    this.setData({ syncing: true, error: '' })
    // 重置会话缓存，让后续页面拿到刚登录的身份
    getApp().resetSession()
    await this.refresh()

    // 拉取云端快照：有云端数据以云端为准；没有则把本机数据带上去
    cloudSync.pull((ok, remote) => {
      if (ok && hasData(remote)) {
        store.applyRemote(remote)
        wx.showToast({ title: '已恢复云端数据' })
      } else {
        cloudSync.push(true)
        wx.showToast({ title: '登录成功，数据已开启同步' })
      }
      this.setData({ syncing: false })
      wx.reLaunch({ url: '/pages/home/home' })
    })
  },

  goHome() {
    wx.reLaunch({ url: '/pages/home/home' })
  }
})
