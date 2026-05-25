import { ref, computed, watch } from 'vue'
import { getGroupsForCourse } from '../data/scheduleStructure'
import { DAYS, PAIR_TIMES, WEEKS } from '../data/scheduleStructure'

const STORAGE_KEY = 'schedule-data'

// Одна запись в ячейке (одна пара для одной подгруппы или совместная)
// subgroupIndex: 0,1 для раздельных пар в одной ячейке; undefined для совместной
export function createEmptyEntry() {
  return {
    lessonName: '',
    type: 'lecture', // lecture | practical | lab
    room: '',
    teacher: '',
    subgroupIndex: undefined,
    isJoint: false,
    span: 1,
  }
}

function cellKey(week, day, pair) {
  return `${week}-${day}-${pair}`
}

function defaultSchedule() {
  return {}
}

const rawSchedule = ref(defaultSchedule())

function migrateOldGroupIds(schedule) {
  const next = {}
  for (const key of Object.keys(schedule)) {
    const row = schedule[key]
    const merged = {}
    for (const gid of Object.keys(row)) {
      const cell = row[gid]
      if (!cell || !cell.entries) continue
      const match = gid.match(/^(.+)-([12])$/)
      const baseId = match ? match[1] : gid
      const subNum = match ? parseInt(match[2], 10) : null
      if (!merged[baseId]) merged[baseId] = { entries: [], span: cell.span ?? 1 }
      for (const e of cell.entries) {
        merged[baseId].entries.push({
          ...e,
          subgroupIndex: subNum != null ? subNum - 1 : (e.subgroupIndex ?? undefined),
        })
      }
    }
    if (Object.keys(merged).length) next[key] = merged
  }
  return next
}

function loadFromStorage() {
  try {
    const s = localStorage.getItem(STORAGE_KEY)
    if (s) {
      const parsed = JSON.parse(s)
      const data = typeof parsed === 'object' && parsed !== null ? parsed : defaultSchedule()
      rawSchedule.value = migrateOldGroupIds(data)
    }
  } catch (_) {
    rawSchedule.value = defaultSchedule()
  }
}

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rawSchedule.value))
  } catch (_) {}
}

loadFromStorage()

watch(rawSchedule, saveToStorage, { deep: true })

const courseFilter = ref(null) // 0,1,2,3 or null = all
const weekFilter = ref(null)   // 0, 1 or null = both
const dayFilter = ref(null)    // 0..5 or null = all days
const groupFilter = ref(null)  // groupId or null = all
const subgroupFilter = ref(null) // null = all, 0 or 1 = only that subgroup
const useShortLessonNames = ref(false) // false = full names, true = short (e.g. ТиМП)

export function useSchedule() {

  const groups = computed(() => {
    if (courseFilter.value === null) return getGroupsForCourse(0).concat(
      getGroupsForCourse(1),
      getGroupsForCourse(2),
      getGroupsForCourse(3)
    )
    return getGroupsForCourse(courseFilter.value)
  })

  const filteredGroups = computed(() => {
    if (!groupFilter.value) return groups.value
    return groups.value.filter(g => g.id === groupFilter.value)
  })

  function getCell(week, day, pair, groupId) {
    const key = cellKey(week, day, pair)
    const row = rawSchedule.value[key]
    if (!row) return null
    const cell = row[groupId]
    if (!cell || !cell.entries || !cell.entries.length) return null
    return cell
  }

  function getCellRaw(week, day, pair, groupId) {
    const key = cellKey(week, day, pair)
    const row = rawSchedule.value[key]
    return row ? row[groupId] : undefined
  }

  function setCell(week, day, pair, groupId, data) {
    const key = cellKey(week, day, pair)
    const next = { ...rawSchedule.value }
    if (!next[key]) next[key] = {}
    if (data === null || (data.entries && data.entries.length === 0)) {
      delete next[key][groupId]
      if (Object.keys(next[key]).length === 0) delete next[key]
    } else {
      next[key][groupId] = JSON.parse(JSON.stringify(data))
    }
    rawSchedule.value = next
  }

  // Для объединённой ячейки (span): данные хранятся в первой группе, остальные колонки помечаются как "skip"
  // subgroupFilter: при фильтре по подгруппе возвращаем ячейку с отфильтрованными entries (только выбранная подгруппа или совместные)
  function getCellDisplay(week, day, pair, groupIndex, groupsList) {
    const key = cellKey(week, day, pair)
    const row = rawSchedule.value[key]
    if (!row) return { type: 'empty', cell: null, skip: false, spanFrom: null }

    for (let i = 0; i < groupIndex; i++) {
      const g = groupsList[i]
      const cell = row[g.id]
      if (cell && cell.span && cell.span > 1) {
        const spanEnd = i + cell.span
        if (groupIndex < spanEnd) return { type: 'skip', cell: null, skip: true, spanFrom: i }
      }
    }

    const groupId = groupsList[groupIndex]?.id
    const cell = row[groupId]
    if (!cell || !cell.entries || !cell.entries.length) return { type: 'empty', cell: null, skip: false, spanFrom: null }

    const subFilter = subgroupFilter.value
    let displayCell = cell
    if (subFilter !== null && subFilter !== undefined) {
      const filtered = cell.entries.filter(
        e => e.isJoint || (e.subgroupIndex === subFilter)
      )
      if (!filtered.length) return { type: 'empty', cell: null, skip: false, spanFrom: null }
      displayCell = { ...cell, entries: filtered }
    }
    return { type: 'filled', cell: displayCell, skip: false, spanFrom: null, span: cell.span || 1 }
  }

  // Коллизии: преподаватель или кабинет в одно время в разных несовместных ячейках
  const collisions = computed(() => {
    const out = new Set() // 'week-day-pair-groupId' или 'week-day-pair-groupId-subgroupIndex'
    const slotEntries = {} // key -> [{ teacher, room, groupId, subgroupIndex, isJoint }]

    for (const week of [0, 1]) {
      for (let day = 0; day < 6; day++) {
        for (let pair = 0; pair < 6; pair++) {
          const key = cellKey(week, day, pair)
          const row = rawSchedule.value[key]
          if (!row) continue

          const entriesInSlot = []
          const groupIds = Object.keys(row)
          for (const gid of groupIds) {
            const cell = row[gid]
            if (!cell || !cell.entries) continue
            for (const e of cell.entries) {
              if (!e.teacher && !e.room) continue
              const entryKey = `${key}-${gid}-${e.isJoint ? 'j' : (e.subgroupIndex ?? 0)}`
              entriesInSlot.push({
                teacher: e.teacher,
                room: e.room,
                groupId: gid,
                subgroupIndex: e.subgroupIndex,
                isJoint: e.isJoint,
                entryKey,
              })
            }
          }

          // Проверка коллизий: один преподаватель или кабинет в разных несовместных ячейках
          for (let i = 0; i < entriesInSlot.length; i++) {
            for (let j = i + 1; j < entriesInSlot.length; j++) {
              const a = entriesInSlot[i]
              const b = entriesInSlot[j]
              const sameCell = a.groupId === b.groupId && (a.subgroupIndex === b.subgroupIndex || (a.isJoint && b.isJoint))
              if (sameCell) continue

              if (a.teacher && b.teacher && a.teacher === b.teacher) {
                out.add(a.entryKey)
                out.add(b.entryKey)
              }
              if (a.room && b.room && a.room === b.room) {
                out.add(a.entryKey)
                out.add(b.entryKey)
              }
            }
          }
        }
      }
    }
    return out
  })

  function isCollision(week, day, pair, groupId, subgroupIndex, isJoint) {
    const key = cellKey(week, day, pair)
    const entryKey = `${key}-${groupId}-${isJoint ? 'j' : (subgroupIndex ?? 0)}`
    return collisions.value.has(entryKey)
  }

  function isCellInCollision(week, day, pair, groupId, cell) {
    if (!cell || !cell.entries) return false
    for (const e of cell.entries) {
      if (isCollision(week, day, pair, groupId, e.subgroupIndex, e.isJoint)) return true
    }
    return false
  }

  return {
    rawSchedule,
    courseFilter,
    weekFilter,
    dayFilter,
    groupFilter,
    subgroupFilter,
    useShortLessonNames,
    groups,
    filteredGroups,
    getCell,
    getCellRaw,
    setCell,
    getCellDisplay,
    collisions,
    isCellInCollision,
    isCollision,
    DAYS,
    PAIR_TIMES,
    WEEKS,
  }
}
