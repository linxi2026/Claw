// 移植自 FitPlan 的 src/services/planGenerator.ts（纯规则引擎，本地运行）
// 在原算法基础上增加：BMI / 年龄 / 伤病限制 的修正

const FOCUS_TO_BODY_PARTS = {
  chest: ['chest'],
  back: ['back'],
  legs: ['upper legs', 'lower legs'],
  shoulders: ['shoulders'],
  arms: ['upper arms', 'lower arms'],
  core: ['waist']
}

const EQUIPMENT_MAP = {
  gym: ['barbell', 'dumbbell', 'cable', 'leverage machine', 'smith machine', 'kettlebell', 'band', 'ez barbell', 'body weight', 'weighted', 'stability ball', 'other'],
  dumbbell: ['dumbbell', 'body weight'],
  bodyweight: ['body weight'],
  home: ['body weight', 'dumbbell', 'band', 'kettlebell', 'stability ball']
}

const LEVEL_CONFIG = {
  beginner: { sets: 3, reps: 12, restSeconds: 90 },
  intermediate: { sets: 4, reps: 10, restSeconds: 75 },
  advanced: { sets: 5, reps: 8, restSeconds: 60 }
}

const GOAL_MODIFIERS = {
  muscle_gain: { setsMul: 1.2, repsMul: 1.0, restMul: 1.0 },
  fat_loss: { setsMul: 0.8, repsMul: 1.3, restMul: 0.6 },
  toning: { setsMul: 1.0, repsMul: 1.2, restMul: 0.8 },
  strength: { setsMul: 1.0, repsMul: 0.6, restMul: 1.5 },
  endurance: { setsMul: 0.7, repsMul: 1.5, restMul: 0.5 }
}

// 分化模板：覆盖 1~7 天，用户指定星期几时按选择顺序套用
const SPLIT_TEMPLATES = {
  1: [['chest', 'back', 'legs', 'shoulders', 'arms', 'core']],
  2: [['chest', 'legs'], ['back', 'shoulders', 'core']],
  3: [['chest', 'back', 'legs'], ['chest', 'shoulders', 'arms'], ['back', 'legs', 'core']],
  4: [['chest', 'triceps'], ['back', 'biceps'], ['legs', 'core'], ['shoulders', 'arms']],
  5: [['chest'], ['back'], ['legs'], ['shoulders'], ['arms', 'core']],
  6: [['chest', 'core'], ['back'], ['legs'], ['shoulders', 'arms'], ['chest', 'core'], ['back', 'legs']],
  7: [['chest', 'triceps'], ['back', 'biceps'], ['legs'], ['shoulders', 'core'], ['chest', 'back'], ['legs', 'core'], ['arms', 'cardio']]
}

// 未指定星期几时的默认排布
const TRAINING_DAYS = {
  1: [0],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6]
}

const DAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

// 单个动作的实际耗时（分钟）= 动作执行 + 组间休息 + 换动作/调器械的固定开销。
// 之前用「5~7 分钟一个动作」的固定预算算数量，但组数会随等级与训练目标变化，
// 于是出现「高阶选 45 分钟却拿到约 67 分钟训练量」的错配。这里改成按处方反推。
const SEC_PER_REP = 3
const SETUP_SECONDS = 60

// 等级越高，可容纳的动作越多；但新手一节课的动作数必须受控，
// 否则「时间够」会直接变成「一天 9 个动作」，对新手既不现实也练不完。
const MAX_EXERCISES_BY_LEVEL = { beginner: 8, intermediate: 9, advanced: 10 }
const MIN_EXERCISES_BY_LEVEL = { beginner: 3, intermediate: 4, advanced: 4 }

function perExerciseMinutes(prescription) {
  const work = prescription.sets * prescription.reps * SEC_PER_REP
  const rest = (prescription.sets - 1) * prescription.restSeconds
  return (work + rest + SETUP_SECONDS) / 60
}

function calcExercisesPerDay(duration, level, prescription) {
  const minutes = Number(duration) || 45
  const per = perExerciseMinutes(prescription)
  const maxCount = MAX_EXERCISES_BY_LEVEL[level] || MAX_EXERCISES_BY_LEVEL.beginner
  const minCount = MIN_EXERCISES_BY_LEVEL[level] || MIN_EXERCISES_BY_LEVEL.beginner
  const fit = per > 0 ? Math.floor(minutes / per) : minCount
  return Math.max(minCount, Math.min(maxCount, fit))
}

// 徒手 / 哑铃 / 家庭器械三档都不具备单杠、双杠、吊带(TRX)、跳箱、平衡板这类固定器材，
// 需要同一套二次过滤；健身房档什么都有，不过滤。
const NO_FIXED_EQUIPMENT = ['bodyweight', 'dumbbell', 'home']

// 数据里 325 条 body weight 动作混进了单杠 / 双杠 / 吊带(TRX) / 凳子 / 跳箱 / 平衡板等
// 「伪自重」动作，个别名字里直接带「器械」。不做二次过滤，用户就会拿到做不了的动作。
const UNFIT_PATTERN = new RegExp([
  // 中文：需要固定器材的动作（按数据里实际出现的词收，不用单字「绳/环」，否则会误伤
  // 腘绳肌、关节环绕这类术语）
  '单杠', '双杠', '吊环', '吊索', '吊带', '悬垂', '引体', '向上撑', '山羊挺身',
  '凳', '直杆', '竖杆', '毛巾辅助', '跳箱', '平衡板', '波苏球', '划船',
  '器械', '杠铃', '哑铃', '壶铃', '弹力带', '阻力带', '绳索', '滑轮', '健腹轮',
  '健身球', '药球', '雪橇', '拉力器', '史密斯', '龙门架', '蝴蝶机',
  // 英文：上面这批动作的英文名。用 \b 边界，避免 hamstring 里的 ring、barbell 里的 bar 误命中
  // dips? / bars? 必须带可选 s：原先写成 \bdip\b，漏掉了 korean dips / impossible dips / scapula dips
  '\\bpull ?ups?\\b', '\\bchin ?ups?\\b', '\\bhangs?\\b', '\\bdips?\\b', '\\bbench', '\\bbars?\\b',
  '\\brings?\\b', '\\btrx\\b', 'suspension', 'box jump', 'jump rope', '\\btowel',
  '\\bstrap\\b', 'machine', 'dumbbell', 'barbell', 'kettlebell', '\\bcable\\b',
  '\\bband\\b', '\\bsled\\b', 'roller', 'weighted', 'stability ball', 'medicine ball', 'bosu',
  // 体操类：前/后水平（front lever / back lever）、双力臂都需单杠，而 equipment 仍标 body weight
  '\\blever\\b', 'muscle.?up'
].join('|'), 'i')

// 伤病 / 高 BMI 过滤：返回 true 表示应排除
function shouldExclude(exercise, input, bmi) {
  const name = (exercise.name || '').toLowerCase()
  const injuries = input.injuries || []

  if (bmi >= 28 && /jump|burpee|hop|plyometric|running/.test(name)) return true
  if (injuries.indexOf('knee') >= 0 && /jump|squat|lunge|burpee|running|step/.test(name)) return true
  if (injuries.indexOf('waist') >= 0 && /deadlift|sit-up|crunch|twist|bend/.test(name)) return true
  if (injuries.indexOf('shoulder') >= 0 && /overhead|shoulder press|arnold|upright row/.test(name)) return true
  return false
}

// 拉伸判定改用统一的动作定位层（data/exerciseProfile.js）。
// 之前在这里靠名字正则猜，猜不准：「肱三头肌伸展」是力量动作、
// 「辅助俯卧釉绳肌拉伸」其实是腿弯举，每加一条规则都要担心误伤。
// 现在类型在 profile 里一次性定好（规则 + 逐条人工核对），这边只负责调用。
const profile = require('../data/exerciseProfile.js')

function isStretch(exercise) {
  return profile.isStretch(exercise)
}

// ---------- 训练后拉伸环节 ----------
// 拉伸不占训练位（上面已从训练动作池里排除），而是作为一个独立的「训练后放松」环节：
// 每次训练结束按当天练的部位配 3~5 个对应拉伸，避免练完直接走人。

// 当天练的部位 -> 该做的拉伸部位（按肌肉相邻关系扩展：练胸也要拉肩前束和上背）
const STRETCH_BODY_PARTS = {
  chest: ['chest', 'shoulders', 'back'],
  back: ['back', 'waist', 'upper arms'],
  legs: ['upper legs', 'lower legs'],
  shoulders: ['shoulders', 'back', 'neck', 'upper arms'],
  arms: ['upper arms', 'lower arms'],
  triceps: ['upper arms', 'shoulders'],
  biceps: ['upper arms', 'lower arms'],
  core: ['waist', 'back'],
  cardio: ['upper legs', 'lower legs', 'waist']
}

// 通用兜底部位：保证任何训练日都能凑够拉伸数
const FALLBACK_STRETCH_PARTS = ['waist', 'back', 'neck', 'upper legs', 'lower legs']

function isRealStretch(exercise) {
  return isStretch(exercise)
}

// 活动度 / 环绕类属于动态准备，时间短；静态拉伸每侧 30 秒
function stretchSeconds(exercise) {
  return profile.stretchSeconds(exercise)
}

// 拉伸数量按时长走：30 分钟 3 个，45 分钟 4 个，60 分钟以上 5 个
function stretchCountOf(duration) {
  return Math.max(3, Math.min(5, Math.round((Number(duration) || 40) / 12)))
}

function buildDayStretches(allExercises, dayFocus, allowedEquipment, input) {
  const count = stretchCountOf(input.duration)
  const tightenFixed = NO_FIXED_EQUIPMENT.indexOf(input.equipment) >= 0
  // 候选：真正是拉伸 + 器材做得到（徒手档会把「凳上伸腿腘绳肌拉伸」这类排除掉）
  const pool = allExercises.filter(function (ex) {
    return matchesGear(ex, allowedEquipment, tightenFixed) && isRealStretch(ex)
  })
  const shuffled = pool.slice().sort(function () { return Math.random() - 0.5 })

  const wantedParts = []
  ;(dayFocus || []).forEach(function (area) {
    ;(STRETCH_BODY_PARTS[area] || []).forEach(function (part) {
      if (wantedParts.indexOf(part) < 0) wantedParts.push(part)
    })
  })

  const chosen = []
  const seenId = {}

  function push(ex) {
    if (!ex || seenId[ex.id]) return false
    seenId[ex.id] = true
    chosen.push({ exerciseId: ex.id, seconds: stretchSeconds(ex) })
    return true
  }

  // 每个部位最多取 perPart 个，按部位顺序来；不够再由后续轮次补
  function takeFromParts(parts, perPart) {
    parts.forEach(function (part) {
      let quota = perPart
      for (let i = 0; i < shuffled.length && quota > 0 && chosen.length < count; i++) {
        const ex = shuffled[i]
        if (ex.bodyPart === part && !seenId[ex.id] && push(ex)) quota--
      }
    })
  }

  takeFromParts(wantedParts, 1)             // 第一轮：对应训练部位各 1 个
  takeFromParts(FALLBACK_STRETCH_PARTS, 1)  // 第二轮：通用部位补齐
  for (let i = 0; i < shuffled.length && chosen.length < count; i++) push(shuffled[i]) // 第三轮：任意补

  return chosen
}

// 器材硬约束：装备白名单 + 「伪自重」二次过滤。
// 「伪自重」过滤只针对标记为 body weight、但实际需要固定器材的动作；
// 哑铃 / 弹力带 / 壶铃这类本档位允许的器材动作照常放行。
// 训练动作和拉伸动作都要过这一层，所以单独抽出来。
function matchesGear(exercise, allowedEquipment, tightenFixed) {
  if (allowedEquipment.indexOf(exercise.equipment) < 0) return false
  if (!tightenFixed || exercise.equipment !== 'body weight') return true
  const text = (exercise.name || '') + ' ' + (exercise.nameZh || '')
  return !UNFIT_PATTERN.test(text)
}

// 训练位动作 = 器材过关 + 支撑物具备 + 难度匹配等级 + 不是拉伸 + 不是纯有氧。
// 拉伸去「训练后放松」环节，有氧按时间执行，都不该配「N 组 × N 次」。
// 「支撑物」指 equipment 之外还要撑的东西（健身球、牧师凳、跳箱）：
// 只在哑铃档却拿到「健身球支撑哑铃飞鸟」，用户照样做不了。
// 难度：新手只放行基础动作，否则会拿到单臂俯卧撑、手枪式深蹲这类需要专门技巧的动作。
// 这一层是硬约束，后面放宽伤病限制时也不能放宽它。
function isSelectable(exercise, allowedEquipment, tightenFixed, equipmentKey, userLevel) {
  if (!matchesGear(exercise, allowedEquipment, tightenFixed)) return false
  if (!profile.supportAvailable(exercise, equipmentKey)) return false
  if (!profile.levelAllowed(exercise, userLevel)) return false
  if (isStretch(exercise)) return false
  if (profile.isCardio(exercise)) return false
  return true
}

function selectExercises(allExercises, focusAreas, allowedEquipment, count, input, bmi) {
  const tightenFixed = NO_FIXED_EQUIPMENT.indexOf(input.equipment) >= 0
  const equipmentKey = input.equipment
  const userLevel = input.level
  let pool = allExercises.filter(function (ex) {
    return isSelectable(ex, allowedEquipment, tightenFixed, equipmentKey, userLevel) && !shouldExclude(ex, input, bmi)
  })
  // 过滤过猛时只放宽伤病限制，保证计划能生成；
  // 器械 / 支撑物 / 难度 / 拉伸约束是硬的，不放宽
  if (pool.length < count) {
    pool = allExercises.filter(function (ex) {
      return isSelectable(ex, allowedEquipment, tightenFixed, equipmentKey, userLevel)
    })
  }

  const focusBodyParts = []
  focusAreas.forEach(function (area) {
    const parts = FOCUS_TO_BODY_PARTS[area] || []
    parts.forEach(function (part) { focusBodyParts.push(part) })
  })

  // 等级越高越优先安排技术含量高的动作：进阶偏向 2 档，高阶偏向 3 档、其次 2 档。
  // 权重刻意压得比 base 分（0~1）小一个量级，保证「部位匹配 + 随机」仍能打乱，
  // 否则高阶会变成清一色手枪深蹲 / 前水平，连一个常规卧推都排不进去。
  function levelBonusOf(ex) {
    const lv = profile.levelOf(ex)
    if (userLevel === 'intermediate') return lv >= 2 ? 0.18 : 0
    if (userLevel === 'advanced') return lv === 3 ? 0.24 : (lv === 2 ? 0.18 : 0)
    return 0
  }

  if (focusBodyParts.length > 0) {
    const scored = pool.map(function (ex) {
      const isFocus = focusBodyParts.indexOf(ex.bodyPart) >= 0
      const base = isFocus ? Math.random() * 0.3 + 0.7 : Math.random() * 0.5
      return { exercise: ex, score: base + levelBonusOf(ex) }
    })
    scored.sort(function (a, b) { return b.score - a.score })
    pool = scored.map(function (item) { return item.exercise })
  } else {
    pool.sort(function (a, b) {
      const d = levelBonusOf(b) - levelBonusOf(a)
      if (Math.abs(d) > 0.1) return d
      return Math.random() - 0.5
    })
  }

  const seen = {}
  const result = []
  // 高阶技术动作单日限量：跳跃、高翻、手枪深蹲这类动作神经负荷高，
  // 一天堆四五个不现实也没必要，控制在 2 个以内，其余位置留给常规动作。
  const deferred = []
  const ADVANCED_PER_DAY_CAP = 2
  let advancedCount = 0

  for (let i = 0; i < pool.length && result.length < count; i++) {
    const ex = pool[i]
    if (seen[ex.id]) continue
    const isAdvanced = profile.levelOf(ex) === profile.LEVEL.ADVANCED
    if (isAdvanced && advancedCount >= ADVANCED_PER_DAY_CAP) {
      deferred.push(ex)
      continue
    }
    if (isAdvanced) advancedCount++
    seen[ex.id] = true
    result.push(ex)
  }

  // 候选池被过滤得太小时（例如只练一个细分部位），再回填被推迟的高级动作，
  // 保证「动作数不少于预期」优先于「配额」
  for (let i = 0; i < deferred.length && result.length < count; i++) {
    if (seen[deferred[i].id]) continue
    seen[deferred[i].id] = true
    result.push(deferred[i])
  }
  return result
}

// 组次处方：完全由等级 / 目标 / 年龄 / BMI 决定，与动作数量无关。
// 先算出处方，才能按「单个动作实际耗时」反推当天能做几个动作。
function prescribe(input, bmi) {
  const base = LEVEL_CONFIG[input.level] || LEVEL_CONFIG.beginner

  let setsMul = 1, repsMul = 1, restMul = 1
  input.goals.forEach(function (goal) {
    const mod = GOAL_MODIFIERS[goal]
    if (mod) {
      setsMul *= mod.setsMul
      repsMul *= mod.repsMul
      restMul *= mod.restMul
    }
  })

  // 新手不追求训练容量：训练目标对组数的放大 / 缩小效果减半。
  // 否则「增肌」会把新手从 3 组直接推到 4 组，超出新手处方的合理范围。
  if (input.level === 'beginner') setsMul = 1 + (setsMul - 1) * 0.5

  // 年龄与 BMI 修正：降低组数、延长休息
  let ageAdjust = 0
  let restAdjust = 0
  if (input.age && Number(input.age) >= 55) { ageAdjust -= 1; restAdjust += 15 }
  if (bmi >= 28) { ageAdjust -= 1; restAdjust += 10 }

  return {
    sets: Math.max(2, Math.round(base.sets * setsMul) + ageAdjust),
    reps: Math.max(5, Math.round(base.reps * repsMul)),
    restSeconds: Math.max(30, Math.round(base.restSeconds * restMul) + restAdjust)
  }
}

// 时长富余时（动作数已经到等级上限）把剩余时间转成组数，而不是硬塞更多动作。
// 新手选 90 分钟只拿到 38 分钟的量显然不合理，但也不能靠堆动作凑数——新手一天
// 做十几个动作只会练成一团乱。加组数是更接近真实教练的处理方式。
const MAX_SETS_CAP = 6

function fitSetsToDuration(prescription, count, duration, level) {
  const target = Number(duration) || 45
  const baseSets = (LEVEL_CONFIG[level] || LEVEL_CONFIG.beginner).sets
  const cap = Math.min(MAX_SETS_CAP, baseSets + 2)
  let result = prescription
  // 逐组递增，直到总耗时接近目标或触到上限
  while (result.sets < cap &&
         count * perExerciseMinutes(result) < target * 0.75) {
    result = {
      sets: result.sets + 1,
      reps: result.reps,
      restSeconds: result.restSeconds
    }
  }
  return result
}

function buildDayExercises(allExercises, dayFocus, allowedEquipment, input, bmi) {
  let prescription = prescribe(input, bmi)
  const count = calcExercisesPerDay(input.duration, input.level, prescription)
  prescription = fitSetsToDuration(prescription, count, input.duration, input.level)
  const selected = selectExercises(allExercises, dayFocus, allowedEquipment, count, input, bmi)

  return selected.map(function (ex) {
    return {
      exerciseId: ex.id,
      sets: prescription.sets,
      reps: prescription.reps,
      restSeconds: prescription.restSeconds
    }
  })
}

/**
 * 生成周计划
 * @param {Array} allExercises 内置动作库
 * @param {Object} input 个人信息 + 训练偏好
 */
function generateWorkoutPlan(allExercises, input) {
  // 用户指定了星期几就严格按选择排布；没选才按频率默认排布
  const selectedDays = (input.trainingDays || []).filter(function (key) {
    return DAY_KEYS.indexOf(key) >= 0
  })
  const frequency = selectedDays.length ? selectedDays.length : (Number(input.frequency) || 3)
  const split = SPLIT_TEMPLATES[frequency] || SPLIT_TEMPLATES[3]
  const allowedEquipment = EQUIPMENT_MAP[input.equipment] || EQUIPMENT_MAP.gym
  // 只有身高体重都拿到了真实值才计算 BMI：缺任一项置 null，
  // 不用 170/65 之类的默认值伪造一个 BMI 去参与「高 BMI 排除跳跃类动作」和组数修正
  const heightCm = Number(input.height)
  const weightKg = Number(input.weight)
  const bmi = heightCm > 0 && weightKg > 0 ? weightKg / Math.pow(heightCm / 100, 2) : null

  const schedule = {}
  const stretchSchedule = {}
  DAY_KEYS.forEach(function (key) {
    schedule[key] = null
    stretchSchedule[key] = []
  })

  // 把星期 key 换成周一起算的序号 0~6
  const trainingIndices = selectedDays.length
    ? selectedDays.map(function (key) { return DAY_KEYS.indexOf(key) }).sort(function (a, b) { return a - b })
    : (TRAINING_DAYS[frequency] || TRAINING_DAYS[3])

  const dayNames = []
  const restDays = []

  for (let i = 0; i < 7; i++) {
    if (trainingIndices.indexOf(i) >= 0) {
      const dayIdx = trainingIndices.indexOf(i)
      const focus = split[dayIdx % split.length]
      schedule[DAY_KEYS[i]] = buildDayExercises(allExercises, focus, allowedEquipment, input, bmi)
      // 训练后拉伸：按当天练的部位配对应拉伸，独立于训练动作列表
      stretchSchedule[DAY_KEYS[i]] = buildDayStretches(allExercises, focus, allowedEquipment, input)
      dayNames.push(DAY_NAMES[i])
    } else {
      restDays.push(DAY_NAMES[i])
    }
  }

  const goalLabels = {
    muscle_gain: '增肌', fat_loss: '减脂', toning: '塑形', strength: '力量', endurance: '耐力'
  }
  const goalText = input.goals.map(function (g) { return goalLabels[g] || g }).join('+') || '综合'
  const levelLabels = { beginner: '新手', intermediate: '进阶', advanced: '高阶' }

  return {
    name: goalText + ' ' + frequency + '天计划（' + (levelLabels[input.level] || '新手') + '）',
    weeklySchedule: schedule,
    // 每日训练后的拉伸放松环节：{ dayKey: [{ exerciseId, seconds }] }
    // 旧计划没有这个字段，前端一律做空值兼容
    weeklyStretches: stretchSchedule,
    dayNames: dayNames,
    restDays: restDays,
    duration: input.duration,
    bmi: bmi === null ? null : Number(bmi.toFixed(1)),
    trainingDays: trainingIndices.map(function (index) { return DAY_KEYS[index] }),
    profileSnapshot: {
      gender: input.gender, age: input.age, height: input.height, weight: input.weight,
      goals: input.goals, equipment: input.equipment, level: input.level,
      focusAreas: input.focusAreas, injuries: input.injuries || [],
      trainingDays: selectedDays
    }
  }
}

module.exports = {
  generateWorkoutPlan: generateWorkoutPlan,
  DAY_KEYS: DAY_KEYS,
  DAY_NAMES: DAY_NAMES
}
