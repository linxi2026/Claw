// 云端数据同步：用 openid 作为文档 _id，天然做到用户间隔离
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const COLLECTION = 'fitplan_user_data'

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { ok: false, error: '无法获取 openid' }

  const action = event.action || 'pull'
  const collection = db.collection(COLLECTION)

  try {
    if (action === 'pull') {
      const res = await collection.doc(OPENID).get()
      return { ok: true, data: res.data || null }
    }

    if (action === 'push') {
      const payload = Object.assign({}, event.data || {}, { updatedAt: Date.now() })
      // set 在文档不存在时会自动创建，无需先 add
      await collection.doc(OPENID).set({ data: payload })
      return { ok: true, updatedAt: payload.updatedAt }
    }

    if (action === 'clear') {
      await collection.doc(OPENID).remove()
      return { ok: true }
    }

    return { ok: false, error: '未知操作' }
  } catch (err) {
    // pull 时文档不存在会走这里，视为「云端暂无数据」
    if (action === 'pull' && (err.errCode === -502005 || /not exist/i.test(err.message || ''))) {
      return { ok: true, data: null }
    }
    return { ok: false, error: (err && err.message) || String(err) }
  }
}
