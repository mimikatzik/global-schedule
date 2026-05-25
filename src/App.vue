<script setup>
import { ref, computed } from 'vue'
import ScheduleTable from './components/ScheduleTable.vue'
import ReportView from './components/ReportView.vue'
import LookupPanel from './components/LookupPanel.vue'
import { useSchedule } from './composables/useSchedule'
import { getGroupsForCourse } from './data/scheduleStructure'
import { WEEKS } from './data/scheduleStructure'

const view = ref('schedule') // schedule | report | lookup
const { courseFilter, weekFilter, dayFilter, groupFilter, subgroupFilter, useShortLessonNames, groups } = useSchedule()

const courseOptions = computed(() => [
  { value: null, label: 'Все курсы' },
  ...([0, 1, 2, 3].map(i => ({ value: i, label: `${i + 1} курс` }))),
])

const weekOptions = computed(() => [
  { value: null, label: 'Обе недели' },
  { value: 0, label: WEEKS[0] },
  { value: 1, label: WEEKS[1] },
])

const dayOptions = computed(() => [
  { value: null, label: 'Все дни' },
  ...(['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'].map((d, i) => ({ value: i, label: d }))),
])

const groupOptions = computed(() => [
  { value: null, label: 'Все группы' },
  ...groups.value.map(g => ({
    value: g.id,
    label: `${g.profileShort}${g.groupLabelRow4 ? ' ' + g.groupLabelRow4 : ''} (${g.courseName})`,
  })),
])

const selectedGroup = computed(() =>
  groupFilter.value ? groups.value.find(g => g.id === groupFilter.value) : null
)
const subgroupOptions = computed(() => {
  const g = selectedGroup.value
  if (!g || (g.subgroupCount ?? 1) <= 1) return null
  return [
    { value: null, label: 'Все подгруппы' },
    { value: 0, label: 'Подгруппа 1' },
    { value: 1, label: 'Подгруппа 2' },
  ]
})

function printSchedule() {
  window.print()
}
</script>

<template>
  <div class="min-h-screen bg-zinc-950 text-zinc-300 font-sans">
    <header class="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-900/95 backdrop-blur supports-[backdrop-filter]:bg-zinc-900/80">
      <div class="max-w-[1920px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <h1 class="text-lg font-semibold text-zinc-100 tracking-tight">
          Расписание
        </h1>
        <nav class="flex items-center gap-2">
          <button
            :class="[
              'px-3 py-1.5 rounded-lg text-sm font-medium transition',
              view === 'schedule' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200',
            ]"
            @click="view = 'schedule'"
          >
            Таблица
          </button>
          <button
            :class="[
              'px-3 py-1.5 rounded-lg text-sm font-medium transition',
              view === 'report' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200',
            ]"
            @click="view = 'report'"
          >
            Отчёт
          </button>
          <button
            :class="[
              'px-3 py-1.5 rounded-lg text-sm font-medium transition',
              view === 'lookup' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200',
            ]"
            @click="view = 'lookup'"
          >
            Справка
          </button>
          <button
            v-if="view === 'schedule' || view === 'report'"
            class="px-3 py-1.5 rounded-lg text-sm font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 print:hidden"
            @click="printSchedule"
          >
            Печать
          </button>
        </nav>
      </div>

      <div v-if="view === 'schedule'" class="max-w-[1920px] mx-auto px-4 pb-3 flex flex-wrap items-end gap-3 print:hidden">
        <div class="flex flex-wrap items-end gap-3">
          <div>
            <label class="block text-xs text-zinc-500 mb-0.5">Курс</label>
            <select
              :value="courseFilter === null ? '' : courseFilter"
              @input="courseFilter = $event.target.value === '' ? null : +$event.target.value"
              class="rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-sm text-zinc-100 min-w-[120px]"
            >
              <option v-for="o in courseOptions" :key="String(o.value)" :value="o.value === null ? '' : o.value">
                {{ o.label }}
              </option>
            </select>
          </div>
          <div>
            <label class="block text-xs text-zinc-500 mb-0.5">Неделя</label>
            <select
              :value="weekFilter === null ? '' : weekFilter"
              @input="weekFilter = $event.target.value === '' ? null : +$event.target.value"
              class="rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-sm text-zinc-100 min-w-[120px]"
            >
              <option v-for="o in weekOptions" :key="String(o.value)" :value="o.value === null ? '' : o.value">
                {{ o.label }}
              </option>
            </select>
          </div>
          <div>
            <label class="block text-xs text-zinc-500 mb-0.5">День</label>
            <select
              :value="dayFilter === null ? '' : dayFilter"
              @input="dayFilter = $event.target.value === '' ? null : +$event.target.value"
              class="rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-sm text-zinc-100 min-w-[100px]"
            >
              <option v-for="o in dayOptions" :key="String(o.value)" :value="o.value === null ? '' : o.value">
                {{ o.label }}
              </option>
            </select>
          </div>
          <div>
            <label class="block text-xs text-zinc-500 mb-0.5">Группа</label>
            <select
              :value="groupFilter === null ? '' : groupFilter"
              @input="groupFilter = $event.target.value === '' ? null : $event.target.value; subgroupFilter = null"
              class="rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-sm text-zinc-100 min-w-[160px]"
            >
              <option v-for="o in groupOptions" :key="String(o.value)" :value="o.value === null ? '' : o.value">
                {{ o.label }}
              </option>
            </select>
          </div>
          <div v-if="subgroupOptions">
            <label class="block text-xs text-zinc-500 mb-0.5">Подгруппа</label>
            <select
              :value="subgroupFilter === null ? '' : subgroupFilter"
              @input="subgroupFilter = $event.target.value === '' ? null : +$event.target.value"
              class="rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-sm text-zinc-100 min-w-[140px]"
            >
              <option v-for="o in subgroupOptions" :key="String(o.value)" :value="o.value === null ? '' : o.value">
                {{ o.label }}
              </option>
            </select>
          </div>
          <div v-if="view === 'schedule'" class="flex items-center gap-2 ml-2">
            <label class="text-xs text-zinc-500">Названия:</label>
            <button
              :class="['px-2 py-1 rounded text-sm', !useShortLessonNames ? 'bg-emerald-600 text-white' : 'bg-zinc-700 text-zinc-400 hover:bg-zinc-600']"
              @click="useShortLessonNames = false"
            >
              Полные
            </button>
            <button
              :class="['px-2 py-1 rounded text-sm', useShortLessonNames ? 'bg-emerald-600 text-white' : 'bg-zinc-700 text-zinc-400 hover:bg-zinc-600']"
              @click="useShortLessonNames = true"
            >
              Краткие
            </button>
          </div>
        </div>
      </div>
    </header>

    <main class="max-w-[1920px] mx-auto px-4 py-6">
      <div v-show="view === 'schedule'" class="print:block">
        <ScheduleTable />
      </div>
      <div v-show="view === 'report'" class="print:block">
        <ReportView />
      </div>
      <div v-show="view === 'lookup'" class="w-full print:hidden">
        <LookupPanel />
      </div>
    </main>
  </div>
</template>

<style>
@media print {
  body { background: #fff; }
  .print\:block { display: block !important; }
  .print\:hidden { display: none !important; }
  header .print\:hidden { display: none !important; }
  .bg-zinc-950 { background: #fff; }
  .text-zinc-300, .text-zinc-400, .text-zinc-100 { color: #111; }
  .border-zinc-700, .border-zinc-800 { border-color: #ccc; }
  .bg-zinc-800\/95, .bg-zinc-900\/50 { background: #f9f9f9; }
  table { font-size: 10px; }
}
</style>
