// 由真实 WXSS/WXML 生成静态预览页（rpx → px 按 1rpx = 0.5px 换算）。
// 目的：在微信开发者工具之外，用同一份样式检查布局与输入框高度是否正确。
// 用法：node tools/build_preview.js  → 输出 design/ui-preview.html
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..', 'miniprogram')
const OUT = path.join(__dirname, '..', 'design', 'ui-preview.html')

// rpx 换算 + page 选择器映射到 body
function convert(wxss) {
  return wxss
    .replace(/(-?\d*\.?\d+)rpx/g, (_, n) => (Number(n) / 2) + 'px')
    .replace(/(^|[\s,{}])page\s*\{/g, '$1body {')
}

const appWxss = convert(fs.readFileSync(path.join(ROOT, 'app.wxss'), 'utf8'))

function pageCss(name) {
  return convert(fs.readFileSync(path.join(ROOT, 'pages', name, name + '.wxss'), 'utf8'))
}

const LOGIN_BODY = `
<div class="login-page">
  <div class="blob blob-a"></div>
  <div class="blob blob-b"></div>
  <div class="brand">
    <div class="logo">
      <div class="logo-plate"></div>
      <div class="logo-bar"></div>
      <div class="logo-plate"></div>
    </div>
    <div class="brand-name">练档手册</div>
    <div class="brand-slogan">定制你的专属训练计划</div>
  </div>
  <div class="login-card">
    <div class="btn-wechat">微信一键登录</div>
    <div class="or-row">或</div>
    <div class="btn-email">邮箱验证码登录</div>
    <div class="form-hint">未注册的邮箱将自动创建账号，无需设置密码</div>
  </div>
  <div class="agreement">
    <div class="agreement-text">登录即表示同意《用户协议》和《隐私政策》</div>
    <div class="trust-row"><text>训练数据云端同步</text><text class="trust-sep">·</text><text>换设备可恢复</text></div>
  </div>
</div>`

const ONBOARDING_BODY = `
<div class="form-page">
  <div class="form-body">
    <div class="form-head">
      <div class="form-head-title">填写你的信息</div>
      <div class="form-head-sub">用于生成适合你的训练计划，登录后自动云端同步</div>
    </div>

    <div class="section">
      <div class="section-head">
        <div class="step-dot">1</div>
        <div class="section-title">基本信息</div>
      </div>
      <div class="field-label">性别</div>
      <div class="segmented">
        <div class="seg-item on">男</div>
        <div class="seg-item">女</div>
      </div>
      <div class="field-label">年龄</div>
      <div class="input-shell">
        <input class="input" placeholder="例如 28" />
        <div class="unit">岁</div>
      </div>
      <div class="two-col">
        <div class="col">
          <div class="field-label">身高</div>
          <div class="input-shell">
            <input class="input" value="175" />
            <div class="unit">cm</div>
          </div>
        </div>
        <div class="col">
          <div class="field-label">体重</div>
          <div class="input-shell focus">
            <input class="input" value="70" />
            <div class="unit">kg</div>
          </div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-head">
        <div class="step-dot">2</div>
        <div class="section-title">训练目标</div>
        <div class="section-note">可多选</div>
      </div>
      <div class="chips">
        <div class="chip on">减脂</div><div class="chip">增肌</div><div class="chip">塑形</div><div class="chip">力量</div><div class="chip">耐力</div>
      </div>
      <div class="field-label">可用器械</div>
      <div class="chips">
        <div class="chip on">徒手</div><div class="chip">哑铃</div><div class="chip">家庭器械</div><div class="chip">健身房</div>
      </div>
    </div>

    <div class="section">
      <div class="section-head">
        <div class="step-dot">3</div>
        <div class="section-title">训练安排</div>
      </div>
      <div class="field-label">每周训练天数</div>
      <div class="chips">
        <div class="chip">1 天</div><div class="chip">2 天</div><div class="chip on">3 天</div><div class="chip">4 天</div><div class="chip">5 天</div><div class="chip">6 天</div><div class="chip">7 天</div>
      </div>
      <div class="field-label">指定训练日 <text class="field-note">可多选，不选按天数自动排布</text></div>
      <div class="chips">
        <div class="chip on">周一</div><div class="chip">周二</div><div class="chip on">周三</div><div class="chip">周四</div><div class="chip on">周五</div><div class="chip">周六</div><div class="chip">周日</div>
      </div>
      <div class="tip-box">已选 3 天，将严格按所选日期排布</div>
      <div class="field-label">单次时长</div>
      <div class="chips">
        <div class="chip">30 分钟</div><div class="chip on">45 分钟</div><div class="chip">60 分钟</div><div class="chip">90 分钟</div>
      </div>
    </div>

    <div class="section">
      <div class="section-head">
        <div class="step-dot">4</div>
        <div class="section-title">训练偏好</div>
      </div>
      <div class="field-label">重点部位 <text class="field-note">可多选，不选则全身均衡</text></div>
      <div class="chips">
        <div class="chip on">胸</div><div class="chip">背</div><div class="chip on">腿</div><div class="chip">肩</div><div class="chip">手臂</div><div class="chip on">核心</div>
      </div>
      <div class="field-label">体能等级</div>
      <div class="chips">
        <div class="chip on">新手</div><div class="chip">进阶</div><div class="chip">高阶</div>
      </div>
      <div class="field-label">伤病限制 <text class="field-note">可多选</text></div>
      <div class="chips">
        <div class="chip">膝盖</div><div class="chip">腰背</div><div class="chip">肩部</div>
      </div>
    </div>
  </div>

  <div class="bottom-bar">
    <button class="btn-primary">生成我的训练计划</button>
  </div>
</div>`

const PROFILE_BODY = `
<div class="me-page">
  <div class="me-hero">
    <div class="hero-glow"></div>
    <div class="me-user">
      <div class="me-avatar">A</div>
      <div class="me-user-body">
        <div class="me-name">a***@qq.com</div>
        <div class="me-sync"><div class="sync-dot"></div><text>数据已云端同步</text></div>
      </div>
    </div>
    <div class="stat-card">
      <div class="stat"><div class="stat-num">3</div><div class="stat-label">训练计划</div></div>
      <div class="stat-sep"></div>
      <div class="stat"><div class="stat-num">24</div><div class="stat-label">打卡次数</div></div>
      <div class="stat-sep"></div>
      <div class="stat"><div class="stat-num">120</div><div class="stat-label">动作库</div></div>
    </div>
  </div>

  <div class="me-cards">
    <div class="card">
      <div class="card-head">
        <div class="card-title">身体数据</div>
        <div class="edit-link">编辑</div>
      </div>
      <div class="bmi-row">
        <div class="bmi-value">23.5</div>
        <div class="bmi-meta">
          <div class="bmi-tag">正常</div>
          <div class="bmi-hint">BMI 处于健康区间，保持当前节奏</div>
        </div>
      </div>
      <div class="info-row"><text class="info-label">性别 / 年龄</text><text>男 · 28 岁</text></div>
      <div class="info-row"><text class="info-label">身高 / 体重</text><text>175 cm · 70 kg</text></div>
      <div class="info-row"><text class="info-label">训练目标</text><text>减脂</text></div>
      <div class="info-row"><text class="info-label">器械条件</text><text>徒手</text></div>
      <div class="info-row"><text class="info-label">体能等级</text><text>新手</text></div>
    </div>

    <div class="card">
      <div class="card-head"><div class="card-title">账号与设置</div></div>
      <div class="menu-row"><text>重新定制计划</text><text class="chev">›</text></div>
      <div class="menu-row"><text>退出登录</text><text class="chev">›</text></div>
    </div>

    <div class="danger-zone">
      <div class="danger-link">清空所有数据</div>
      <div class="danger-hint">清空后无法恢复，请谨慎操作</div>
    </div>
  </div>
</div>`

function singleDoc(name, body, extraCss) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:#fff;}
${appWxss}
${pageCss(name)}
${extraCss || ''}
input{border:none;outline:none;font-family:inherit;}
button{border:none;font-family:inherit;}
</style></head><body>${body}</body></html>`
}

const COMPONENT_WXSS = convert(fs.readFileSync(path.join(ROOT, 'components', 'login-panel', 'login-panel.wxss'), 'utf8'))

// 邮箱验证码入口（登录页切换到邮箱态）
const LOGIN_EMAIL_BODY = `
<div class="login-page">
  <div class="blob blob-a"></div>
  <div class="blob blob-b"></div>
  <div class="brand">
    <div class="logo">
      <div class="logo-plate"></div>
      <div class="logo-bar"></div>
      <div class="logo-plate"></div>
    </div>
    <div class="brand-name">练档手册</div>
    <div class="brand-slogan">定制你的专属训练计划</div>
  </div>
  <div class="login-card">
    <div class="login">
      <text class="login-title">登录</text>
      <text class="login-desc">使用邮箱验证码登录或注册。</text>
      <input class="login-input" placeholder="邮箱" />
      <div class="login-row">
        <input class="login-input login-code" placeholder="验证码" />
        <div class="login-send">获取验证码</div>
      </div>
      <button class="login-button">登录 / 注册</button>
    </div>
    <div class="back-row">← 返回微信登录</div>
  </div>
  <div class="agreement">
    <div class="agreement-text">登录即表示同意《用户协议》和《隐私政策》</div>
    <div class="trust-row"><text>训练数据云端同步</text><text class="trust-sep">·</text><text>换设备可恢复</text></div>
  </div>
</div>`

function screen(title, name, body, extraCss) {
  const doc = singleDoc(name, body, extraCss)
  return `
  <div class="device">
    <div class="device-label">${title}</div>
    <iframe width="375" height="812" srcdoc="${doc.replace(/"/g, '&quot;')}"></iframe>
  </div>`
}

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>练档手册 · 界面落地预览（真实 WXSS）</title>
<style>
  body{margin:0;padding:40px 28px 60px;background:#eef1f0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:#1c2b26;}
  h1{font-size:20px;margin:0 0 8px;}
  p{font-size:13px;color:#6c7a74;line-height:1.7;margin:0 0 6px;}
  .stage{display:flex;gap:56px;flex-wrap:wrap;justify-content:center;margin-top:36px;}
  .device{display:flex;flex-direction:column;align-items:center;gap:14px;}
  .device-label{font-size:13px;font-weight:600;color:#45534d;}
  iframe{border:none;border-radius:36px;box-shadow:0 24px 60px rgba(21,45,35,0.20),0 0 0 10px #17191a,0 0 0 11px #33383a;background:#fff;}
</style>
</head>
<body>
  <h1>练档手册 · 界面落地预览</h1>
  <p>这份预览直接由工程里的 WXSS 生成（rpx 按 1rpx = 0.5px 换算），不是另画的设计稿——看到的就是小程序里的真实布局。</p>
  <p>重点看：个人信息页的年龄/身高/体重输入框，文字是否完整居中、单位是否贴右。</p>
  <div class="stage">
    ${screen('登录界面 · 微信默认', 'login', LOGIN_BODY)}
    ${screen('登录界面 · 邮箱登录', 'login', LOGIN_EMAIL_BODY, COMPONENT_WXSS)}
    ${screen('个人信息界面', 'onboarding', ONBOARDING_BODY)}
    ${screen('我的界面', 'profile', PROFILE_BODY)}
  </div>
</body>
</html>`

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, html, 'utf8')

// 单屏预览：便于逐屏截图核对/分享
const singles = [
  ['login', LOGIN_BODY],
  ['login-email', LOGIN_EMAIL_BODY],
  ['onboarding', ONBOARDING_BODY],
  ['profile', PROFILE_BODY]
]
const singleCss = { 'login-email': COMPONENT_WXSS }
singles.forEach(([name, body]) => {
  const file = path.join(path.dirname(OUT), 'preview-' + name + '.html')
  const cssName = name === 'login-email' ? 'login' : name
  fs.writeFileSync(file, singleDoc(cssName, body, singleCss[name]), 'utf8')
})

console.log('已生成 ' + OUT)
console.log('大小 ' + (fs.statSync(OUT).size / 1024).toFixed(1) + ' KB')
