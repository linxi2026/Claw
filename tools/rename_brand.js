#!/usr/bin/env node
/**
 * 品牌名批量替换工具（安全版）
 *
 * 用途：把界面上「用户能看见」的品牌名从旧名换成新名。
 *
 * 设计原则：只改展示文案，绝不碰技术标识。
 * 技术标识一旦改动会直接导致数据丢失：
 *   - utils/store.js 里的 fitplan_* 本地存储 key → 用户本机数据全部读不到（等于清空）
 *   - utils/cloudSync.js 里的 fitplan_user_data 表名 → 云端历史数据全部读不到
 *   - package.json 的 name / 目录名 / appId     → 云端应用绑定关系断裂
 * 这些全部在 PROTECTED 里显式列出，命中即中止。
 *
 * 用法：
 *   node tools/rename_brand.js --to 练刻            # 预演（默认），只打印将要改动的位置
 *   node tools/rename_brand.js --to 练刻 --apply     # 真正写入，写入前自动备份到 .backup/
 */

const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const OLD_NAME = '练档'

// ---- 允许替换的文件（相对于工程根目录）----
const TARGETS = [
  'miniprogram/app.json',
  'miniprogram/pages/home/home.json',
  'miniprogram/pages/login/login.wxml',
  'miniprogram/pages/profile/profile.wxml',
  'miniprogram/package.json',
  'project.config.json',
  'tools/build_preview.js',
  'design/login-profile-design.html',
  '改造交付说明.md'
]

// ---- 禁止替换的文件：含技术标识或自动生成产物，命中即中止 ----
const PROTECTED = [
  'miniprogram/utils/store.js',          // 本地存储 key 前缀 fitplan_
  'miniprogram/utils/cloudSync.js',      // 云端表名 fitplan_user_data
  'miniprogram/utils/cloud.js',
  'cloudfunctions/syncData/index.js',    // 云函数集合名
  'miniprogram/config/cloud.js',
  'miniprogram/package-lock.json',       // 自动生成
  'miniprogram/data/exercises.js',       // 自动生成
  'tools/smoke_test.js',                 // 测试用固定 key，不能跟着变
  'design/ui-preview.html',              // 自动生成，改 build_preview.js 后重跑
  'design/preview-login.html',
  'design/preview-login-email.html',
  'design/preview-onboarding.html',
  'design/preview-profile.html'
]

function parseArgs(argv) {
  const out = { to: '', apply: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--to') out.to = argv[++i] || ''
    else if (a === '--apply') out.apply = true
    else if (a === '--help' || a === '-h') out.help = true
  }
  return out
}

function fail(msg) {
  console.error('✗ ' + msg)
  process.exit(1)
}

const args = parseArgs(process.argv.slice(2))

if (args.help || !args.to) {
  console.log('用法: node tools/rename_brand.js --to <新品牌名> [--apply]')
  console.log('  --to     新品牌名，2~30 个字符，不含空格')
  console.log('  --apply  真正写入文件（默认只预演）')
  process.exit(args.help ? 0 : 1)
}

const NEW_NAME = args.to.trim()

// ---- 新名校验 ----
if (!NEW_NAME) fail('新品牌名为空')
if (/\s/.test(NEW_NAME)) fail('新品牌名不能包含空格：' + NEW_NAME)
if (NEW_NAME.length < 2 || NEW_NAME.length > 30) fail('新品牌名长度需在 2~30 个字符之间，当前 ' + NEW_NAME.length)
if (NEW_NAME === OLD_NAME) fail('新旧品牌名相同，无需替换')
if (/[<>{}"'`\\/]/.test(NEW_NAME)) fail('新品牌名包含不适合做品牌名的字符')

// ---- 安全检查：技术标识必须在替换前后完好无损 ----
// 注意 OLD_NAME 是中文「练档」，与小写技术标识 'fitplan-*' 完全不重叠，不会互相干扰。
// 这里校验的是「替换后这些标识的出现次数不变」，而不是「文件里不能出现」——
// 因为 project.config.json / package.json 里合法地同时含有品牌名和包名。
const forbiddenTokens = [
  'fitplan_user',
  'fitplan_plans',
  'fitplan_profile',
  'fitplan_checkins',
  'fitplan_active_plan',
  'fitplan-miniprogram',
  "fitplan_user_data"
]

function countToken(text, token) {
  return text.split(token).length - 1
}

for (const f of TARGETS) {
  if (PROTECTED.includes(f)) fail('目标列表里混入了受保护文件：' + f)
}

// ---- 计算改动 ----
const changes = []
for (const f of TARGETS) {
  const abs = path.join(ROOT, f)
  if (!fs.existsSync(abs)) continue
  const before = fs.readFileSync(abs, 'utf8')
  if (!before.includes(OLD_NAME)) continue
  const after = before.split(OLD_NAME).join(NEW_NAME)

  // 技术标识必须原样保留，否则中止（防止误伤存储 key / 表名 / 包名）
  for (const token of forbiddenTokens) {
    const c1 = countToken(before, token)
    const c2 = countToken(after, token)
    if (c1 !== c2) {
      fail('替换会使 ' + f + ' 中的技术标识 "' + token + '" 数量从 ' + c1 + ' 变为 ' + c2 + '，已中止。')
    }
  }

  const beforeLines = before.split('\n')
  const afterLines = after.split('\n')
  const hits = []
  for (let i = 0; i < beforeLines.length; i++) {
    if (beforeLines[i] !== afterLines[i]) {
      hits.push({ line: i + 1, before: beforeLines[i].trim(), after: afterLines[i].trim() })
    }
  }
  changes.push({ file: f, abs, after, hits, count: hits.length })
}

if (!changes.length) {
  console.log('没有找到需要替换的 "' + OLD_NAME + '"，无需改动。')
  process.exit(0)
}

// ---- 输出预演 ----
const totalHits = changes.reduce((s, c) => s + c.count, 0)
console.log('品牌名替换：' + OLD_NAME + ' → ' + NEW_NAME)
console.log('命中 ' + changes.length + ' 个文件，共 ' + totalHits + ' 处\n')

for (const c of changes) {
  console.log('● ' + c.file + '  (' + c.count + ' 处)')
  for (const h of c.hits) {
    console.log('    L' + h.line)
    console.log('      - ' + h.before)
    console.log('      + ' + h.after)
  }
  console.log('')
}

console.log('受保护（不会改动）：本地存储 key、云端表名 fitplan_user_data、包名、目录名、appId\n')

if (!args.apply) {
  console.log('当前为预演模式，未写入任何文件。')
  console.log('确认无误后执行：node tools/rename_brand.js --to ' + NEW_NAME + ' --apply')
  process.exit(0)
}

// ---- 备份后写入 ----
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const backupDir = path.join(ROOT, '.backup', 'brand-' + stamp)
fs.mkdirSync(backupDir, { recursive: true })

for (const c of changes) {
  const rel = c.file.replace(/[\\/]/g, '__')
  fs.writeFileSync(path.join(backupDir, rel), fs.readFileSync(c.abs, 'utf8'), 'utf8')
}
console.log('已备份原文件到 .backup/brand-' + stamp + '/')

for (const c of changes) {
  fs.writeFileSync(c.abs, c.after, 'utf8')
  console.log('已写入 ' + c.file)
}

console.log('\n完成。下一步：')
console.log('  1) node tools/build_preview.js    # 重新生成预览页，品牌名同步更新')
console.log('  2) node tools/verify_ui.js        # 静态校验')
console.log('  3) 用微信开发者工具重新编译查看真机效果')
