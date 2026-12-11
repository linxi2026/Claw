// 动作库定位修正表
// ------------------------------------------------------------------
// 原始动作数据在 exercises-chunk-*.js（压缩行，按索引取部位/器材/目标）。
// 审计发现极少数条目的定位与名字/说明明显矛盾，这里按 id 覆盖标错的字段，
// 由 exercises.js 在展开时自动应用，chunk 原始数据保持不动（便于回滚和重新生成）。
//
// 只收录「有明确证据」的项，每条附一句判定依据；拿不准的不改，进复核清单。
// ------------------------------------------------------------------

module.exports = {
  // ===== 器材标错：中文名或英文名已明确写出器械，但 equipment 标成了别的 =====
  '0574': {
    equipment: 'leverage machine', equipmentZh: '杠杆器械',
    reason: 'lever bent over row：lever 是杠杆器械，原标 barbell'
  },
  '0589': {
    equipment: 'leverage machine', equipmentZh: '杠杆器械',
    reason: 'lever one arm bent over row：同上，lever = 杠杆器械'
  },
  '0795': {
    equipment: 'leverage machine', equipmentZh: '杠杆器械',
    reason: 'standing single leg curl：中文名为「站姿单腿弯举器械训练」，器械动作却标自重'
  },
  '0816': {
    equipment: 'leverage machine', equipmentZh: '杠杆器械',
    reason: 'triceps press：中文名为「肱三头肌推举器械训练」，且 triceps press 是器械位训练'
  },
  '2963': {
    equipment: 'leverage machine', equipmentZh: '杠杆器械',
    reason: 'captains chair straight leg raise：captains chair（罗马椅）是器械，标自重会让徒手档拿到做不了的动作'
  },
  '0628': {
    equipment: 'band', equipmentZh: '弹力带',
    reason: 'monster walk：标准做法需弹力带，中文名直接是「弹力带怪物横向行走」，原标自重'
  },
  '0138': {
    equipment: 'kettlebell', equipmentZh: '壶铃',
    reason: 'bottoms-up：壶铃底朝上稳定训练，无法用自重完成，原标自重'
  },
  '1382': {
    equipment: 'stability ball', equipmentZh: '健身球',
    reason: 'exercise ball on the wall calf raise：靠墙健身球提踵，原标 dumbbell 没有任何哑铃参与'
  },
  '1746': {
    equipment: 'stability ball', equipmentZh: '健身球',
    reason: 'exercise ball supine triceps extension：仰卧在健身球上做，原标 dumbbell'
  },
  '1378': {
    equipment: 'band', equipmentZh: '弹力带',
    reason: 'calf stretch with rope：中文名叫「弹力带辅助小腿拉伸」，rope 指拉伸带；原标 rope 不在任何装备白名单，属死数据'
  },
  '1582': {
    equipment: 'band', equipmentZh: '弹力带',
    reason: 'reclining big toe pose with rope：中文名「弹力带辅助」，同上'
  },

  // ===== 器材同义/错标：导致整条动作永远进不了任何装备档位 =====
  // 「resistance band」和「band」是同一种器材，原数据拆成两个值，
  // 而装备白名单只认 band，这 7 条弹力带动作等于死数据。
  '3006': { equipment: 'band', equipmentZh: '弹力带', reason: 'resistance band seated hip abduction：resistance band 即弹力带' },
  '3007': { equipment: 'band', equipmentZh: '弹力带', reason: 'resistance band leg extension：同上' },
  '3122': { equipment: 'band', equipmentZh: '弹力带', reason: 'resistance band seated shoulder press：同上' },
  '3123': { equipment: 'band', equipmentZh: '弹力带', reason: 'resistance band seated biceps curl：同上' },
  '3124': { equipment: 'band', equipmentZh: '弹力带', reason: 'resistance band seated chest press：同上' },
  '3144': { equipment: 'band', equipmentZh: '弹力带', reason: 'resistance band seated straight back row：同上' },
  '3236': { equipment: 'band', equipmentZh: '弹力带', reason: 'resistance band hip thrusts on knees：同上' },

  // 用拉伸带 / 带子做的拉伸，原标 rope（绳索），同样不在白名单
  '1388': { equipment: 'band', equipmentZh: '弹力带', reason: 'peroneals stretch：说明是「将绳子绕在脚掌上」，即拉伸带' },
  '1389': { equipment: 'band', equipmentZh: '弹力带', reason: 'posterior tibialis stretch：同上，拉伸带' },
  '1564': { equipment: 'band', equipmentZh: '弹力带', reason: 'intermediate hip flexor and quad stretch：用带子辅助的拉伸' },
  '1599': { equipment: 'band', equipmentZh: '弹力带', reason: 'standing hamstring and calf stretch with strap：strap 即带子' },

  // ===== 被标成「辅助器械」的纯自重动作 =====
  // assisted 不在任何装备白名单里，这些动作等于被藏起来了；
  // 它们本身是自重拉伸（伙伴辅助或自己用毛巾替代），应归自重。
  '1259': { equipment: 'body weight', equipmentZh: '自重', reason: 'behind head chest stretch：头后抱臂胸部拉伸，纯自重' },
  '1708': { equipment: 'body weight', equipmentZh: '自重', reason: 'assisted lying calves stretch：仰卧拉伸，可自作' },
  '1709': { equipment: 'body weight', equipmentZh: '自重', reason: 'assisted lying glutes stretch：同上' },
  '1710': { equipment: 'body weight', equipmentZh: '自重', reason: 'assisted lying gluteus and piriformis stretch：同上' },
  '1712': { equipment: 'body weight', equipmentZh: '自重', reason: 'assisted side lying adductor stretch：同上' },
  '1713': { equipment: 'body weight', equipmentZh: '自重', reason: 'assisted prone lying quads stretch：同上' },
  '1714': { equipment: 'body weight', equipmentZh: '自重', reason: 'assisted prone rectus femoris stretch：同上' },
  '0018': { equipment: 'body weight', equipmentZh: '自重', reason: 'assisted standing triceps extension (with towel)：毛巾辅助，家中可用毛巾替代' },
  '1716': { equipment: 'stability ball', equipmentZh: '健身球', reason: 'assisted seated pectoralis major stretch with stability ball：主器材就是健身球' },

  // ===== 部位标错 =====
  '0858': {
    bodyPart: 'cardio', bodyPartZh: '有氧', target: 'cardiovascular system', targetZh: '心血管系统',
    reason: 'wind sprints（间歇冲刺跑）：说明是全力冲刺跑，原标 waist/abs'
  },

  // ===== 中文名译错：把力量动作译成了「拉伸」，会让用户在训练区看到拉伸动作 =====
  // 这几条英文名和说明都是「收紧肌肉 + 重复所需次数」的主动收缩训练，
  // 类型判定正确（strength），只是中文译名误导。
  '3667': {
    nameZh: '侧卧髋内收',
    reason: 'side lying hip adduction：说明是「启动内收肌并尽可能高地抬起上面的腿…重复所需次数」= 侧卧抬腿内收，不是拉伸'
  },
  '1427': {
    nameZh: '侧卧直腿髋外展',
    reason: 'straight leg outer hip abductor：说明同上是「尽可能高地抬起上腿，重复所需次数」= 侧卧外展抬腿'
  },
  '0016': {
    nameZh: '辅助俯卧腿弯举',
    reason: 'assisted prone hamstring：说明是「收紧腿筋，将双腿抬向臀肌」= 俯卧腿弯举'
  },
  '0339': {
    nameZh: '仰卧哑铃腿弯举',
    reason: 'dumbbell lying femoral：说明是「弯曲膝盖，将哑铃拉向臀部」= 负重腿弯举'
  },
  '2329': {
    nameZh: '脊柱转体',
    reason: 'spine twist：说明是「收紧腹肌，向左右扭转」= 核心转体训练'
  },
  '3533': {
    nameZh: '自重深蹲',
    reason: 'quads：说明是「弯曲膝盖降低身体，直到大腿与地面平行」= 自重深蹲，原名与内容完全不符'
  },
  '3642': {
    nameZh: '负重弓步蹲',
    reason: 'weighted stretch lunge：负重弓步蹲，原文 stretch 指弓步拉伸姿态，不是拉伸训练'
  },
  '0184': {
    nameZh: '绳索仰卧扩胸上拉',
    reason: 'cable lying extension pullover：pullover 上肢上拉，是背/胸力量动作'
  },
  '1707': {
    nameZh: '健身球俯卧转体',
    reason: 'prone twist on stability ball：主动转体训练，按次数做'
  }
}
