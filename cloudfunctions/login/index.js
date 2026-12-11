// 微信一键登录：在云函数里直接拿 openid，前端不接触 AppSecret
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  return {
    openid: wxContext.OPENID || '',
    unionid: wxContext.UNIONID || '',
    from: wxContext.FROM_OPENID || ''
  }
}
