// WorkBuddy 云服务单例：Auth + Database 共用同一个客户端。
// 配置写在此处（唯一实例），业务页面统一 require 导出的 { cloud }。
//
// ⚠️ 仓库内的 publishableKey 已脱敏（用 * 占位），开箱不能直接登录。
//    publishableKey 是随小程序下发的公开标识（与 AppID 绑定），不属于服务端密钥，
//    但仍然泄漏了你账号与环境的绑定关系，因此不入库。
//    启动前请替换成你自己的值，来源：WorkBuddy 云服务控制台的客户端配置。
//    注意：真正的 secret key 必须放在服务端，绝对不要写进小程序包。
const { createMiniProgramWorkBuddyCloud } = require('@tencent-ai/workbuddy-cloud-sdk/miniprogram')
const { createDiagnosticWx } = require('./workbuddy-cloud-diagnostics')

const cloud = createMiniProgramWorkBuddyCloud({
  endpoint: 'https://mp-api.app.workbuddy.host',   // 云服务地址，按需替换
  publishableKey: 'wbpk_****************************************',  // ← 替换为你的 publishableKey
  wx: createDiagnosticWx(wx)
})

module.exports = { cloud }
