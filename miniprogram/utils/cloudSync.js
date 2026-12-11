// 云端数据同步：把 store.exportData() 的整包快照保存到 WorkBuddy 云数据库。
// 业务写入仍然只写本地 storage，写完后由 store 的 afterWrite 钩子触发本模块的 push（防抖）。
// 每张表用 owner_id = auth.uid() 做行级隔离：一个用户一行，读出后由 store.applyRemote 覆盖本地。
const { cloud } = require('./cloud')
const { createTableAccess } = require('./workbuddy-data-access')

const TABLE = 'fitplan_user_data'
const COLUMNS = ['id', 'owner_id', 'owner_name', 'profile', 'plans', 'checkins', 'active_id', 'updated_at']

// 行 -> 业务快照；列 -> 可写字段（owner_id 不下发，由数据库 DEFAULT auth.uid() 生成）
const access = createTableAccess(cloud, {
  table: TABLE,
  columns: COLUMNS,
  fromRow(row) {
    return {
      id: row.id,
      profile: row.profile || null,
      plans: Array.isArray(row.plans) ? row.plans : [],
      checkins: Array.isArray(row.checkins) ? row.checkins : [],
      activeId: row.active_id || '',
      updatedAt: row.updated_at || null
    }
  },
  toRow(snapshot) {
    const data = snapshot || {}
    const row = {
      profile: data.profile || null,
      plans: Array.isArray(data.plans) ? data.plans : [],
      checkins: Array.isArray(data.checkins) ? data.checkins : [],
      active_id: data.activeId || ''
    }
    if (data.owner_name) row.owner_name = data.owner_name
    return row
  },
  orderBy: { column: 'updated_at', ascending: false }
})

let getData = null
let timer = null
let pending = false
// 串行化写请求，避免并发 push 互相覆盖；末尾失败不吞掉，暴露到状态里供“我的”页展示。
let chain = Promise.resolve()
let lastError = null
let lastSyncedAt = 0

function init(getter) {
  getData = getter
}

function enabled() {
  return true
}

function getStatus() {
  return { lastError: lastError, lastSyncedAt: lastSyncedAt }
}

async function currentSession() {
  try {
    const result = await cloud.auth.getSession()
    if (result && result.error) return null
    return (result && result.data) || null
  } catch (err) {
    return null
  }
}

// 每次写入把整个快照 upsert 到当前用户那一行；RLS 保证只能读到自己的数据。
async function runPush() {
  if (typeof getData !== 'function') return
  const session = await currentSession()
  if (!session) {
    lastError = '未登录，数据仅保存在本机'
    return
  }
  const snapshot = getData()
  if (!snapshot) return

  try {
    const listed = await access.list()
    if (listed.error) throw listed.error
    const rows = Array.isArray(listed.data) ? listed.data : []
    if (rows.length) {
      const res = await access.update(rows[0].id, snapshot)
      if (res.error) throw res.error
    } else {
      const name = session.user && session.user.name ? session.user.name : null
      const payload = Object.assign({}, snapshot, name ? { owner_name: name } : {})
      const res = await access.create(payload)
      if (res.error) throw res.error
    }
    lastError = null
    lastSyncedAt = Date.now()
  } catch (err) {
    lastError = (err && err.message) || '云端同步失败'
  }
}

function enqueue() {
  chain = chain.then(runPush).catch(function () { /* runPush 内部已记录错误 */ })
  return chain
}

// 本地写入后的自动同步：600ms 防抖，避免连续写入多次请求。
function push(immediate) {
  if (immediate) {
    if (timer) { clearTimeout(timer); timer = null }
    pending = false
    enqueue()
    return
  }
  if (pending) return
  pending = true
  timer = setTimeout(function () {
    pending = false
    timer = null
    enqueue()
  }, 600)
}

// 登录后拉取当前用户的云端快照；未登录或云端暂无数据时返回 data=null。
function pull(callback) {
  currentSession().then(function (session) {
    if (!session) { callback && callback(false, null); return }
    return access.list().then(function (listed) {
      if (listed.error) { callback && callback(false, null); return }
      const rows = Array.isArray(listed.data) ? listed.data : []
      callback && callback(true, rows.length ? rows[0] : null)
    })
  }).catch(function () {
    callback && callback(false, null)
  })
}

// 清空云端快照（“我的”页清空数据时调用，业务侧已有二次确认）。
function clearRemote(callback) {
  currentSession().then(function (session) {
    if (!session) { callback && callback(false); return }
    return access.list().then(function (listed) {
      if (listed.error || !listed.data || !listed.data.length) {
        callback && callback(true)
        return
      }
      return access.remove(listed.data[0].id).then(function (res) {
        callback && callback(!res.error)
      })
    })
  }).catch(function () {
    callback && callback(false)
  })
}

module.exports = {
  enabled: enabled,
  init: init,
  push: push,
  pull: pull,
  clearRemote: clearRemote,
  getStatus: getStatus
}
