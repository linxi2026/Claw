// 动作定位层：在原始数据（名称 / 部位 / 器材 / 目标肌群）之上补一层「训练类型」定位
// ------------------------------------------------------------------
// 背景：原始数据只有 bodyPart / target / equipment，没有「这是拉伸还是力量还是有氧」。
// 之前计划生成器靠名字正则猜拉伸，猜不准（「肱三头肌伸展」是力量动作、
// 「辅助俯卧腘绳肌拉伸」其实是腿弯举），每加一层规则都要担心误伤。
//
// 这里把类型判定收敛到一个地方：
//   1. 规则自动判定（名字强信号 + bodyPart）
//   2. 逐条人工核对过的高置信 override（说明文本为准）
// 数据侧不改（chunk 保持不动），消费方统一调 typeOf() / isStretch()。
//
// 三分类口径：
//   stretch  拉伸 / 活动度 / 柔韧 / 筋膜放松 —— 不配组次，按「保持 N 秒」执行
//   cardio   有氧 / 心肺 —— 按时间执行
//   strength 力量 / 核心 / 爆发力 —— 按组 × 次执行
// ------------------------------------------------------------------

const TYPE = {
  STRENGTH: 'strength',
  STRETCH: 'stretch',
  CARDIO: 'cardio'
}

// 名字里的拉伸信号（中文名 + 英文名一起看）
const STRETCH_NAME = /拉伸|环绕|活动度|瑜伽|柔韧|放松|stretch|mobility|flexibility|yoga|foam roll/i

// 名字沾了拉伸词、但实际是带负荷力量动作的例外。
// 这份例外表由说明文本逐条核对得出，不是拍脑袋：每一条的说明都是
// 「收紧 / 抬起 / 重复所需次数」，没有静力保持。
const STRETCH_NAME_EXCEPT = new RegExp([
  '肱三头肌伸展', '肱二头肌伸展', 'triceps extension', 'biceps extension',
  '超人伸展', '背伸展', 'superman',
  '扩胸上拉', 'pullover', '环绕平举', '环绕摆动', 'figure 8',
  'outstretched'   // single leg bridge with outstretched leg（臀桥，不是拉伸）
].join('|'), 'i')

// 逐条核对后的人工判定（覆盖规则结果）。
// 判定依据都是说明文本：说明写「收紧肌肉 / 抬起 / 重复所需次数」= 力量；
// 说明写「保持 N 秒 / 保持这个姿势 / 感受拉伸」= 拉伸。
const TYPE_OVERRIDES = {
  // ---- 名字带「拉伸 / 环绕」但说明是力量训练 ----
  '0016': { type: TYPE.STRENGTH, why: 'assisted prone hamstring：说明是「收紧腿筋，将双腿抬向臀肌」= 俯卧腿弯举' },
  '0339': { type: TYPE.STRENGTH, why: 'dumbbell lying femoral：说明是「弯曲膝盖，将哑铃拉向臀部」= 负重腿弯举' },
  '0777': { type: TYPE.STRENGTH, why: 'spell caster：哑铃负重转体' },
  '1427': { type: TYPE.STRENGTH, why: 'straight leg outer hip abductor：说明是「尽可能高地抬起上腿」= 侧卧抬腿' },
  '1707': { type: TYPE.STRENGTH, why: 'prone twist on stability ball：主动转体训练，髋腿保持稳定' },
  '2203': { type: TYPE.STRENGTH, why: 'roller seated shoulder flexor：滚轮推拉，按次数做' },
  '2209': { type: TYPE.STRENGTH, why: 'roller seated single leg shoulder flexor：同上' },
  '2329': { type: TYPE.STRENGTH, why: 'spine twist：说明是「收紧腹肌，向左右扭转」= 核心转体' },
  '3533': { type: TYPE.STRENGTH, why: 'quads：说明是「弯曲膝盖降低身体，直到大腿与地面平行」= 自重深蹲，名字与内容完全不符' },
  '3642': { type: TYPE.STRENGTH, why: 'weighted stretch lunge：负重弓步蹲' },
  '3645': { type: TYPE.STRENGTH, why: 'single leg bridge with outstretched leg：单腿臀桥' },
  '3667': { type: TYPE.STRENGTH, why: 'side lying hip adduction：侧卧抬腿内收，按次数做' },

  // ---- 名字看不出拉伸、但说明是拉伸的（规则漏网，此处兜住）----
  '1604': { type: TYPE.STRETCH, why: 'world greatest stretch：说明是「保持这个姿势几秒钟」的静态拉伸' },
  '2571': { type: TYPE.STRETCH, why: 'rocking frog stretch：说明是「保持这个姿势几秒钟，感受臀部的拉伸」' },

  // ---- 名字像有氧、实际不是 ----
  '1374': { type: TYPE.STRENGTH, why: 'box jump down：跳箱落地稳定训练，不是有氧；规则被说明里的「保持平衡」误命中' }
}

// 拉伸类动作统一按「保持 N 秒」执行，动态活动度类时间短一些
const DYNAMIC_PATTERN = /环绕|活动度|摆动|dynamic|circles|mobility/i

// ------------------------------------------------------------------
// 额外支撑需求
// equipment 只记录「主器材」，但很多动作还要撑在别的东西上：
//   dumbbell fly on exercise ball  →  主器材哑铃 + 支撑健身球
//   哑铃反向牧师凳弯举             →  主器材哑铃 + 支撑牧师凳
// 只按主器材筛选，用户选了哑铃却拿到需要健身球的动作，照样做不了。
// 这里把支撑物单独识别出来，由生成器按装备档位决定是否放行。
// ------------------------------------------------------------------
const SUPPORT_RULES = [
  { key: 'stability ball', re: /健身球|瑜伽球|stability ball|exercise ball/i },
  { key: 'bosu ball', re: /波苏|波速|bosu/i },
  { key: 'balance board', re: /平衡板|balance board/i },
  { key: 'box', re: /跳箱|plyo box|box jump/i },
  { key: 'preacher bench', re: /牧师凳|preacher/i },
  { key: 'bench', re: /凳|长凳|\bbench/i },
  { key: 'wall', re: /墙面|靠墙|扶墙|\bwall\b/i }
]

function supportOf(exercise) {
  if (!exercise) return []
  const text = (exercise.name || '') + ' ' + (exercise.nameZh || '')
  // 健身球本身就是主器材时，不算「额外支撑」
  const mainIsBall = exercise.equipment === 'stability ball' || exercise.equipment === 'bosu ball'
  return SUPPORT_RULES.filter(function (rule) {
    if (!rule.re.test(text)) return false
    if (mainIsBall && (rule.key === 'stability ball' || rule.key === 'bosu ball')) return false
    return true
  }).map(function (rule) { return rule.key })
}

// 装备档位能提供的支撑物。凳子类默认算有（可以用椅子/床沿替代），
// 健身球只有 home / gym 档才有，牧师凳、跳箱、波苏球只当健身房有。
const SUPPORT_BY_EQUIPMENT = {
  bodyweight: ['bench', 'wall'],
  dumbbell: ['bench', 'wall'],
  home: ['bench', 'wall', 'stability ball'],
  gym: ['bench', 'wall', 'stability ball', 'bosu ball', 'balance board', 'box', 'preacher bench']
}

// 该动作在当前装备档位是否具备支撑条件
function supportAvailable(exercise, equipmentKey) {
  const allowed = SUPPORT_BY_EQUIPMENT[equipmentKey]
  if (!allowed) return true   // 未知档位不限制
  const need = supportOf(exercise)
  for (let i = 0; i < need.length; i++) {
    if (allowed.indexOf(need[i]) < 0) return false
  }
  return true
}

function typeOf(exercise) {
  if (!exercise) return TYPE.STRENGTH
  const override = TYPE_OVERRIDES[exercise.id]
  if (override) return override.type
  if (exercise.bodyPart === 'cardio') return TYPE.CARDIO
  const text = (exercise.nameZh || '') + ' ' + (exercise.name || '')
  if (STRETCH_NAME.test(text) && !STRETCH_NAME_EXCEPT.test(text)) return TYPE.STRETCH
  return TYPE.STRENGTH
}

function isStretch(exercise) {
  return typeOf(exercise) === TYPE.STRETCH
}

// ------------------------------------------------------------------
// 动作难度定位
// ------------------------------------------------------------------
// 背景：原始数据没有难度字段，之前「新手 / 进阶 / 高阶」只调动作数量与组次，
// 选动作这一步完全不看等级，结果新手第一次训练就会拿到单臂俯卧撑、
// 手枪式单腿深蹲、击掌爆发力俯卧撑这类需要专门技巧的动作，存在受伤风险。
//
// 三档口径（只看力量动作；拉伸 / 有氧不参与难度判断）：
//   1 档 = 基础：固定轨迹器械、绳索、常规哑铃与自重动作，新手直接能做
//   2 档 = 进阶：单侧 / 单腿变式、杠铃自由重量、负重、引体悬垂、双杠、过头动作
//   3 档 = 高阶：爆发力 / 增强式、跳跃落地、奥举（高翻抓举挺举）、手枪式、
//                倒立、前后水平、双力臂、爬绳、摆浪类
// ------------------------------------------------------------------
const LEVEL = {
  BASIC: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3
}

// 3 档：高门槛 / 高受伤风险，新手一律不放行
const LEVEL3_PATTERN = new RegExp([
  '增强式', '爆发', 'plyometric', 'explosive',
  '击掌', 'clap push',
  '手枪', 'pistol',
  '倒立', 'handstand',
  '前水平', '后水平', 'front lever', 'back lever',
  '双力臂', '肌肉向上撑', 'muscle.?up',
  '高翻', '抓举', '挺举', 'snatch', 'clean and', 'power clean', '\\bjerk\\b',
  '爬绳', 'rope climb',
  '摆浪', 'kipping',
  '进阶', '\\badvanced\\b',
  // 跳跃 / 落地类：对膝踝冲击大，且需要落地缓冲技术
  '跳跃', '纵跳', '深度跳', '跳箱', '落地稳定', '落地缓冲',
  'jump squat', 'depth jump', 'box jump', 'jumping', '\\bjumps?\\b', '\\bhops?\\b', '\\bleap\\b'
].join('|'), 'i')

// 2 档：需要一定技术或器械门槛，有基础后再做
const LEVEL2_PATTERN = new RegExp([
  '单臂', '单手', 'one.?arm', 'single.?arm',
  '单腿', '单脚', 'single.?leg', 'one.?leg',
  '杠铃', 'barbell',
  '负重', 'weighted',
  '引体', 'pull.?up', 'chin.?up', '悬垂', '\\bhangs?\\b',
  '吊环', '\\brings?\\b',
  '双杠', '单杠', 'parallel bars',
  '硬拉', 'deadlift',
  '过头', '过顶', 'overhead',
  '下斜', 'decline'
].join('|'), 'i')

// 人工订正（按 id 覆盖规则结果）。留空表示规则已足够准确，
// 后续若发现某一类动作分错，在这里按 id 单条修正，不动规则本身。
const LEVEL_OVERRIDES = {
  // 辅助类双杠臂屈伸有器械辅助，比标准双杠简单，但对新手仍偏难 → 保持 2 档
  // 'xxxx': { level: 1, why: '...' }
}

function levelOf(exercise) {
  if (!exercise) return LEVEL.BASIC
  const fix = LEVEL_OVERRIDES[exercise.id]
  if (fix) return fix.level
  // 拉伸与有氧不参与难度分级：它们要么不占训练位，要么按时间执行
  const type = typeOf(exercise)
  if (type !== TYPE.STRENGTH) return LEVEL.BASIC
  const text = (exercise.nameZh || '') + ' ' + (exercise.name || '')
  if (LEVEL3_PATTERN.test(text)) return LEVEL.ADVANCED
  if (LEVEL2_PATTERN.test(text)) return LEVEL.INTERMEDIATE
  return LEVEL.BASIC
}

// 用户在定制页选择的三档等级 → 允许出现的最高动作难度
const MAX_LEVEL_BY_USER_LEVEL = {
  beginner: LEVEL.BASIC,
  intermediate: LEVEL.INTERMEDIATE,
  advanced: LEVEL.ADVANCED
}

// 该动作在这个用户等级下是否可用
function levelAllowed(exercise, userLevel) {
  const max = MAX_LEVEL_BY_USER_LEVEL[userLevel]
  if (!max) return true          // 未知等级不限制
  return levelOf(exercise) <= max
}

function levelStats(allExercises) {
  const out = { 1: 0, 2: 0, 3: 0 }
  ;(allExercises || []).forEach(function (e) {
    if (typeOf(e) !== TYPE.STRENGTH) return
    out[levelOf(e)]++
  })
  return out
}

function isCardio(exercise) {
  return typeOf(exercise) === TYPE.CARDIO
}

// 拉伸保持秒数：动态活动度 20 秒，静力拉伸每侧 30 秒
function stretchSeconds(exercise) {
  const text = (exercise.nameZh || '') + ' ' + (exercise.name || '')
  return DYNAMIC_PATTERN.test(text) ? 20 : 30
}

// 带定位信息的完整视图，方便调试和页面展示
function describe(exercise) {
  if (!exercise) return null
  return {
    id: exercise.id,
    name: exercise.name,
    nameZh: exercise.nameZh,
    type: typeOf(exercise),
    typeSource: TYPE_OVERRIDES[exercise.id] ? 'override' : 'rule',
    bodyPart: exercise.bodyPart,
    target: exercise.target,
    equipment: exercise.equipment
  }
}

// 全库类型统计，用于自检
function stats(allExercises) {
  const out = { strength: 0, stretch: 0, cardio: 0, overridden: 0 }
  ;(allExercises || []).forEach(function (e) {
    out[typeOf(e)] = (out[typeOf(e)] || 0) + 1
    if (TYPE_OVERRIDES[e.id]) out.overridden++
  })
  return out
}

module.exports = {
  TYPE: TYPE,
  TYPE_OVERRIDES: TYPE_OVERRIDES,
  typeOf: typeOf,
  isStretch: isStretch,
  isCardio: isCardio,
  stretchSeconds: stretchSeconds,
  supportOf: supportOf,
  supportAvailable: supportAvailable,
  SUPPORT_BY_EQUIPMENT: SUPPORT_BY_EQUIPMENT,
  describe: describe,
  stats: stats,
  // 难度定位
  LEVEL: LEVEL,
  LEVEL_OVERRIDES: LEVEL_OVERRIDES,
  MAX_LEVEL_BY_USER_LEVEL: MAX_LEVEL_BY_USER_LEVEL,
  levelOf: levelOf,
  levelAllowed: levelAllowed,
  levelStats: levelStats
}
