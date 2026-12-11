// 通用工具：动作查询、星期换算
const exercises = require('../data/exercises.js')
const DAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

const exerciseMap = {}
exercises.forEach(function (item) { exerciseMap[item.id] = item })

function getExercise(id) {
  return exerciseMap[id] || null
}

function dayKeyOf(date) {
  const day = (date || new Date()).getDay()
  return DAY_KEYS[day === 0 ? 6 : day - 1]
}

function dayNameOf(key) {
  const index = DAY_KEYS.indexOf(key)
  return index >= 0 ? DAY_NAMES[index] : key
}

function displayName(exercise) {
  if (!exercise) return '未知动作'
  return exercise.nameZh || exercise.name
}

module.exports = {
  exercises: exercises,
  getExercise: getExercise,
  dayKeyOf: dayKeyOf,
  dayNameOf: dayNameOf,
  displayName: displayName,
  DAY_KEYS: DAY_KEYS,
  DAY_NAMES: DAY_NAMES
}
