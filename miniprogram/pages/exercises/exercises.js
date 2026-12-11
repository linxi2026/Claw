const common = require('../../utils/common.js')
const authGuard = require('../../utils/authGuard.js')

const PAGE_SIZE = 40

Page({
  data: {
    keyword: '',
    part: 'all',
    bodyParts: [],
    matchedCount: 0,
    visibleItems: []
  },

  async onShow() {
    await authGuard.requireSession()
  },

  onLoad() {
    const parts = {}
    common.exercises.forEach((item) => { parts[item.bodyPart] = item.bodyPartZh })
    const bodyParts = [{ value: 'all', label: '全部' }]
    Object.keys(parts).sort().forEach((key) => bodyParts.push({ value: key, label: parts[key] }))
    this.setData({ bodyParts: bodyParts })
    this.applyFilter()
  },

  onSearch(e) {
    this.setData({ keyword: e.detail.value }, () => this.applyFilter())
  },

  onPart(e) {
    this.setData({ part: e.currentTarget.dataset.value }, () => this.applyFilter())
  },

  applyFilter() {
    const keyword = this.data.keyword.trim().toLowerCase()
    const part = this.data.part
    const matched = common.exercises.filter((item) => {
      if (part !== 'all' && item.bodyPart !== part) return false
      if (!keyword) return true
      return (item.name + item.nameZh + item.target + item.instructions).toLowerCase().indexOf(keyword) >= 0
    })
    const visible = matched.slice(0, PAGE_SIZE).map((item) => Object.assign({}, item, { expanded: false }))
    this.setData({ matchedCount: matched.length, visibleItems: visible })
    this.allMatched = matched
  },

  onMore() {
    const visible = this.data.visibleItems
    const next = this.allMatched.slice(visible.length, visible.length + PAGE_SIZE)
      .map((item) => Object.assign({}, item, { expanded: false }))
    this.setData({ visibleItems: visible.concat(next) })
  },

  onToggle(e) {
    const id = e.currentTarget.dataset.id
    const visible = this.data.visibleItems.map((item) => {
      if (item.id !== id) return item
      return Object.assign({}, item, { expanded: !item.expanded })
    })
    this.setData({ visibleItems: visible })
  }
})
