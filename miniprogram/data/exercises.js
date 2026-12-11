// 动作库数据（数组行 + 字典索引，运行时展开为对象）
// 行格式：[id, name, nameZh, 部位索引, 器械索引, 器械中文索引, 目标索引, 目标中文索引, 说明]
const BP = [["waist","腰部"],["back","背部"],["chest","胸部"],["upper legs","大腿"],["upper arms","上臂"],["shoulders","肩部"],["lower arms","下臂"],["lower legs","小腿"],["cardio","有氧"],["neck","颈部"]]
const EQ = ["body weight","cable","leverage machine","assisted","medicine ball","barbell","rope","stability ball","dumbbell","ez barbell","kettlebell","olympic barbell","weighted","bosu ball","sled machine","smith machine","wheel roller","trap bar","band","hammer","stationary bike","upper body ergometer","elliptical machine","skierg machine","roller","stepmill machine","tire","resistance band"]
const EQZ = ["自重","绳索","杠杆器械","辅助器械","药球","杠铃","健身球","哑铃","EZ杠铃","壶铃","奥杠","负重","波苏球","雪橇机","史密斯机","健腹轮","六角杠","弹力带","锤子","动感单车","上肢测力计","椭圆机","滑雪机","滚轮","楼梯机","轮胎","阻力带"]
const TG = ["abs","lats","pectorals","hamstrings","triceps","quads","biceps","upper back","glutes","delts","serratus anterior","forearms","calves","traps","adductors","spine","cardiovascular system","abductors","levator scapulae"]
const TGZ = ["腹肌","背阔肌","胸肌","腘绳肌","肱三头肌","股四头肌","肱二头肌","上背部","臀肌","三角肌","前锯肌","前臂","小腿肌","斜方肌","内收肌群","脊柱","心血管系统","外展肌群","肩胛提肌"]

const rows = [].concat(
  require('./exercises-chunk-0.js'),
  require('./exercises-chunk-1.js'),
  require('./exercises-chunk-2.js'),
  require('./exercises-chunk-3.js'),
  require('./exercises-chunk-4.js'),
  require('./exercises-chunk-5.js'),
  require('./exercises-chunk-6.js')
)

// 定位修正表：极少数条目的部位 / 器材标注与名称、说明矛盾，在展开时覆盖
const FIXES = require('./exerciseFixes.js')

// 按句号拆分说明文本生成步骤（保留句号，跳过空段）
function splitSteps(text) {
  const parts = String(text || '').split('。')
  const out = []
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i].trim()
    if (t) out.push(t + '。')
  }
  return out
}

const list = []
for (let i = 0; i < rows.length; i++) {
  const r = rows[i]
  const bp = BP[r[3]] || ['', '']
  // 修正表按 id 覆盖；没收录的条目走原始数据
  const fix = FIXES[r[0]] || {}
  list.push({
    id: r[0],
    name: r[1],
    // 中文名也能被修正表覆盖：部分条目把力量动作译成了「…拉伸」，会误导用户
    nameZh: fix.nameZh || r[2],
    bodyPart: fix.bodyPart || bp[0],
    bodyPartZh: fix.bodyPartZh || bp[1],
    equipment: fix.equipment || EQ[r[4]] || '',
    equipmentZh: fix.equipmentZh || EQZ[r[5]] || '',
    target: fix.target || TG[r[6]] || '',
    targetZh: fix.targetZh || TGZ[r[7]] || '',
    instructions: r[8],
    steps: splitSteps(r[8])
  })
}

module.exports = list
