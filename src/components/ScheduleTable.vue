<script setup>
import { ref, computed } from 'vue'
import CellModal from './CellModal.vue'
import { useSchedule } from '../composables/useSchedule'
import { DAYS, PAIR_TIMES, WEEKS } from '../data/scheduleStructure'
import { getShortName } from '../data/subjectsByGroup'

const {
  weekFilter,
  dayFilter,
  filteredGroups,
  getCellDisplay,
  setCell,
  isCellInCollision,
  useShortLessonNames,
  DAYS: _DAYS,
  PAIR_TIMES: _PAIR_TIMES,
  WEEKS: _WEEKS,
} = useSchedule()

function lessonDisplayName(lessonName) {
  if (!lessonName) return ''
  return useShortLessonNames.value ? getShortName(lessonName) : lessonName
}

const typeShort = { lecture: 'Л', practical: 'П', lab: 'Лб' }

const modalOpen = ref(false)
const modalContext = ref(null)

const rows = computed(() => {
  const list = []
  const weeks = weekFilter.value !== null ? [weekFilter.value] : [0, 1]
  const days = dayFilter.value !== null ? [dayFilter.value] : [0, 1, 2, 3, 4, 5]
  for (const w of weeks) {
    for (const d of days) {
      for (let p = 0; p < 6; p++) {
        list.push({ week: w, day: d, pair: p })
      }
    }
  }
  return list
})

const dayRowSpan = computed(() => {
  if (dayFilter.value !== null) return 1
  return 6
})

// Шапка: 5 строк — курс, направление, профиль, группа (при наличии), подгруппа (при наличии)
// Каждая строка — массив { colspan, text } с объединением по одинаковым значениям
function runLengths(groups, keyFn) {
  const runs = []
  let i = 0
  while (i < groups.length) {
    const key = keyFn(groups[i])
    let span = 1
    while (i + span < groups.length && keyFn(groups[i + span]) === key) span++
    runs.push({ key, span, label: key })
    i += span
  }
  return runs
}

// Шапка: 4 строки — курс, направление, профиль, группа (при наличии). Пятой строки с подгруппами нет.
const headerRows = computed(() => {
  const groups = filteredGroups.value
  if (!groups.length) return [[], [], [], []]

  const row1 = runLengths(groups, g => g.course).map(r => ({
    colspan: r.span,
    text: groups.find(g => g.course === r.key)?.courseName ?? '',
  }))
  const row2 = runLengths(groups, g => `${g.course}-${g.directionShort}`).map(r => {
    const g = groups.find(x => `${x.course}-${x.directionShort}` === r.key)
    return { colspan: r.span, text: g?.directionShort ?? '' }
  })
  const row3 = runLengths(groups, g => `${g.course}-${g.directionShort}-${g.profileShort}`).map(r => {
    const g = groups.find(x => `${x.course}-${x.directionShort}-${x.profileShort}` === r.key)
    return { colspan: r.span, text: g?.profileShort ?? '' }
  })
  const row4 = groups.map(g => ({ colspan: 1, text: g.groupLabelRow4 ?? '' }))
  return [row1, row2, row3, row4]
})

function openModal(week, day, pair, group, groupIndex) {
  const groupsList = filteredGroups.value
  const display = getCellDisplay(week, day, pair, groupIndex, groupsList)
  if (display.skip) return
  const cell = display.cell || null
  let maxSpan = 1
  for (let i = groupIndex + 1; i < groupsList.length; i++) {
    maxSpan++
  }
  modalContext.value = {
    week,
    day,
    pair,
    group,
    groupId: group.id,
    cell,
    subgroupCount: group.subgroupCount || 1,
    canMergeRight: maxSpan > 1,
    maxSpan,
  }
  modalOpen.value = true
}

function onSave(payload) {
  if (!modalContext.value) return
  const { week, day, pair, groupId } = modalContext.value
  setCell(week, day, pair, groupId, { entries: payload.entries, span: payload.span })
  modalOpen.value = false
  modalContext.value = null
}

function dayLabel(dayIndex) {
  return DAYS[dayIndex] ?? ''
}

function isFirstPairInDay(rowIndex) {
  if (dayFilter.value !== null) return true
  return rowIndex % 6 === 0
}

function dayRowSpanForRow(rowIndex) {
  if (dayFilter.value !== null) return 1
  if (rowIndex % 6 !== 0) return 0
  return 6
}

// Группировка записей по подгруппам. Если занятие совместное (isJoint) — без деления и подписей.
function getSubgroupBlocks(cell, subgroupCount) {
  if (!cell?.entries?.length) return []
  if ((subgroupCount ?? 1) <= 1) return [{ label: null, entries: cell.entries }]
  // Совместное занятие (без разделения на подгруппы) — одна ячейка целиком, без подписей
  const hasJoint = cell.entries.some(e => e.isJoint) ||
    (cell.entries.length === 1 && cell.entries[0].subgroupIndex == null)
  if (hasJoint) return [{ label: null, entries: cell.entries }]
  const bySub = { 0: [], 1: [] }
  for (const e of cell.entries) {
    const idx = e.subgroupIndex
    if (idx === 0 || idx === 1) {
      bySub[idx] = bySub[idx] || []
      bySub[idx].push(e)
    }
  }
  return [
    { label: '\u041f\u0433.1', entries: bySub[0] || [] },
    { label: '\u041f\u0433.2', entries: bySub[1] || [] },
  ]
}
</script>

<template>
  <div class="rounded-xl border border-zinc-700 bg-zinc-900/50 overflow-auto max-h-[calc(100vh-11rem)] print:max-h-none print:overflow-visible">
    <table class="w-full border-collapse text-sm min-w-[800px] print:text-xs">
      <colgroup>
        <col class="schedule-col-day">
        <col class="schedule-col-pair">
        <col class="schedule-col-time">
      </colgroup>
      <thead class="sticky top-0 z-20">
        <tr
          v-for="(headerRow, rowIdx) in headerRows"
          :key="rowIdx"
          class="border-b border-zinc-700 bg-zinc-800 schedule-thead-row"
        >
          <th
            v-if="rowIdx === 0"
            rowspan="4"
            class="schedule-sticky-left-0 sticky left-0 z-30 bg-zinc-800 border-r border-zinc-700 px-3 py-2 text-left text-zinc-400 font-medium align-middle"
          >
            День
          </th>
          <th
            v-if="rowIdx === 0"
            rowspan="4"
            class="schedule-sticky-left-1 sticky z-30 bg-zinc-800 border-r border-zinc-700 px-2 py-2 text-center text-zinc-400 font-medium align-middle"
          >
            №
          </th>
          <th
            v-if="rowIdx === 0"
            rowspan="4"
            class="schedule-sticky-left-2 sticky z-30 bg-zinc-800 border-r border-zinc-700 px-2 py-2 text-left text-zinc-400 font-medium align-middle"
          >
            Время
          </th>
          <th
            v-for="(cell, cellIdx) in headerRow"
            :key="cellIdx"
            :colspan="cell.colspan"
            class="min-w-[100px] px-2 py-1.5 text-center text-zinc-400 border-r border-zinc-700 last:border-r-0 text-xs font-medium bg-zinc-800"
            :class="rowIdx === 0 ? 'py-2' : rowIdx === 3 ? 'text-zinc-500' : ''"
          >
            {{ cell.text }}
          </th>
        </tr>
      </thead>
      <tbody>
        <template v-for="(row, rowIndex) in rows" :key="`${row.week}-${row.day}-${row.pair}`">
          <tr class="border-b border-zinc-700/80 hover:bg-zinc-800/50">
            <td
              v-if="dayRowSpanForRow(rowIndex) > 0"
              :rowspan="dayRowSpanForRow(rowIndex)"
              class="schedule-sticky-day sticky left-0 z-20 bg-zinc-900 border-r border-zinc-700 px-3 py-2 text-zinc-300 align-top"
            >
              {{ weekFilter !== null ? WEEKS[row.week] + ', ' : '' }}{{ dayLabel(row.day) }}
            </td>
            <td class="schedule-sticky-pair sticky z-20 bg-zinc-900 px-2 py-2 text-center text-zinc-400 border-r border-zinc-700">
              {{ row.pair + 1 }}
            </td>
            <td class="schedule-sticky-time sticky z-20 bg-zinc-900 px-2 py-2 text-zinc-400 border-r border-zinc-700 whitespace-nowrap">
              {{ PAIR_TIMES[row.pair].start }}–{{ PAIR_TIMES[row.pair].end }}
            </td>
            <template v-for="(gr, colIndex) in filteredGroups" :key="gr.id">
              <td
                v-if="getCellDisplay(row.week, row.day, row.pair, colIndex, filteredGroups).skip !== true"
                :colspan="getCellDisplay(row.week, row.day, row.pair, colIndex, filteredGroups).span || 1"
                :class="[
                  'min-w-[100px] px-2 py-1.5 border-r border-zinc-700 last:border-r-0 cursor-pointer align-top',
                  isCellInCollision(row.week, row.day, row.pair, gr.id, getCellDisplay(row.week, row.day, row.pair, colIndex, filteredGroups).cell)
                    ? 'bg-red-900/30 border-red-500/60'
                    : 'hover:bg-zinc-700/50',
                ]"
                @click="openModal(row.week, row.day, row.pair, gr, colIndex)"
              >
                <template v-if="getCellDisplay(row.week, row.day, row.pair, colIndex, filteredGroups).type === 'filled'">
                  <template v-for="(block, bi) in getSubgroupBlocks(getCellDisplay(row.week, row.day, row.pair, colIndex, filteredGroups).cell, gr.subgroupCount)" :key="bi">
                    <div v-if="bi > 0" class="mt-1 pt-1 mx-2 border-t border-zinc-600/60 border-dashed" style="border-width: 1px 0 0 0"></div>
                    <div class="relative py-0.5">
                      <span v-if="block.label" class="absolute top-0 right-0 text-[10px] text-zinc-500 leading-none">{{ block.label }}</span>
                      <div
                        v-for="(entry, ei) in block.entries"
                        :key="ei"
                        :class="[
                          'text-xs pr-6',
                          entry.lessonName ? 'text-zinc-200' : 'text-zinc-500',
                          isCellInCollision(row.week, row.day, row.pair, gr.id, getCellDisplay(row.week, row.day, row.pair, colIndex, filteredGroups).cell) && entry.teacher ? 'text-red-400' : '',
                        ]"
                      >
                        <span v-if="entry.lessonName">{{ lessonDisplayName(entry.lessonName) }}</span>
                        <span v-else>—</span>
                        <span class="text-zinc-500 ml-1">{{ typeShort[entry.type] || entry.type }}</span>
                        <span v-if="entry.room" class="text-zinc-500 ml-1">{{ entry.room }}</span>
                        <br>
                        <span
                          :class="[
                            entry.teacher ? 'text-zinc-400' : 'text-zinc-600',
                            isCellInCollision(row.week, row.day, row.pair, gr.id, getCellDisplay(row.week, row.day, row.pair, colIndex, filteredGroups).cell) && entry.teacher ? 'text-red-400' : '',
                          ]"
                        >
                          {{ entry.teacher || '—' }}
                        </span>
                      </div>
                      <template v-if="block.label && !block.entries.length">
                        <span class="text-zinc-600 text-xs">—</span>
                      </template>
                    </div>
                  </template>
                </template>
                <template v-else>
                  <span class="text-zinc-600 text-xs">+</span>
                </template>
              </td>
            </template>
          </tr>
        </template>
      </tbody>
    </table>
  </div>

  <CellModal
    :model-value="modalOpen"
    :cell="modalContext?.cell ?? null"
    :group="modalContext?.group ?? null"
    :week="modalContext?.week ?? 0"
    :day="modalContext?.day ?? 0"
    :pair="modalContext?.pair ?? 0"
    :subgroup-count="modalContext?.subgroupCount ?? 1"
    :can-merge-right="modalContext?.canMergeRight ?? false"
    :max-span="modalContext?.maxSpan ?? 1"
    @update:model-value="modalOpen = $event"
    @save="onSave"
  />
</template>

<style scoped>
/* Фиксированные ширины первых колонок — колонка № не смещается при горизонтальном скролле */
col.schedule-col-day { width: 7rem; min-width: 7rem; }
col.schedule-col-pair { width: 3rem; min-width: 3rem; }
col.schedule-col-time { width: 6rem; min-width: 6rem; }

/* Sticky: явные left в px (7rem=112px, 10rem=160px) для стабильной позиции при скролле */
.schedule-sticky-day { width: 7rem; min-width: 7rem; box-shadow: 2px 0 6px -2px rgba(0,0,0,0.35); }
.schedule-sticky-pair { left: 112px; width: 3rem; min-width: 3rem; box-shadow: 2px 0 6px -2px rgba(0,0,0,0.35); }
.schedule-sticky-time { left: 160px; width: 6rem; min-width: 6rem; box-shadow: 2px 0 6px -2px rgba(0,0,0,0.35); }

.schedule-sticky-left-0 { width: 7rem; min-width: 7rem; box-shadow: 2px 0 6px -2px rgba(0,0,0,0.35); }
.schedule-sticky-left-1 { left: 112px; width: 3rem; min-width: 3rem; box-shadow: 2px 0 6px -2px rgba(0,0,0,0.35); }
.schedule-sticky-left-2 { left: 160px; width: 6rem; min-width: 6rem; box-shadow: 2px 0 6px -2px rgba(0,0,0,0.35); }

/* Шапка: непрозрачный фон и чёткая нижняя граница при вертикальном скролле */
:deep(.schedule-thead-row th) {
  background-color: rgb(39 39 42); /* zinc-800 */
}
:deep(thead) {
  box-shadow: 0 4px 10px -2px rgba(0,0,0,0.5);
}
</style>
