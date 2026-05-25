<script setup>
import { computed } from 'vue'
import { useSchedule } from '../composables/useSchedule'
import { getAllGroups } from '../data/scheduleStructure'
import { DAYS, PAIR_TIMES, WEEKS } from '../data/scheduleStructure'

const { rawSchedule } = useSchedule()

function cellKey(week, day, pair) {
  return `${week}-${day}-${pair}`
}

const typeLabels = { lecture: 'Лекция', practical: 'Практика', lab: 'Лабораторная' }

// Собрать все ячейки с данными по группам (учитывая span — данные только в первой колонке)
const reportByGroup = computed(() => {
  const groups = getAllGroups()
  const byGroup = new Map()
  groups.forEach(g => {
    byGroup.set(g.id, {
      group: g,
      slots: [],
      byType: { lecture: 0, practical: 0, lab: 0 },
      teachers: new Map(),
      lessons: new Map(),
    })
  })

  const schedule = rawSchedule.value
  for (const key of Object.keys(schedule)) {
    const [w, d, p] = key.split('-').map(Number)
    const row = schedule[key]
    if (!row) continue
    for (const gid of Object.keys(row)) {
      const cell = row[gid]
      if (!cell || !cell.entries || !cell.entries.length) continue
      const info = byGroup.get(gid)
      if (!info) continue
      const slotKey = `${w}-${d}-${p}`
      const addedSlots = new Set()
      for (const e of cell.entries) {
        if (!addedSlots.has(slotKey)) {
          addedSlots.add(slotKey)
          info.slots.push({ week: w, day: d, pair: p, ...e })
          info.byType[e.type] = (info.byType[e.type] || 0) + 1
        }
        if (e.teacher) {
          const c = info.teachers.get(e.teacher) || 0
          info.teachers.set(e.teacher, c + 1)
        }
        const lessonKey = e.lessonName || '—'
        const cc = info.lessons.get(lessonKey) || 0
        info.lessons.set(lessonKey, cc + 1)
      }
    }
  }

  return Array.from(byGroup.values()).map(info => ({
    ...info,
    teachers: Array.from(info.teachers.entries()).map(([name, count]) => ({ name, count })),
    lessons: Array.from(info.lessons.entries()).map(([name, count]) => ({ name, count })),
  }))
})

const reportByTeacher = computed(() => {
  const byTeacher = new Map()
  const schedule = rawSchedule.value
  for (const key of Object.keys(schedule)) {
    const row = schedule[key]
    if (!row) continue
    for (const gid of Object.keys(row)) {
      const cell = row[gid]
      if (!cell || !cell.entries) continue
      for (const e of cell.entries) {
        if (!e.teacher) continue
        const t = byTeacher.get(e.teacher) || { name: e.teacher, count: 0, slots: [] }
        t.count++
        t.slots.push({ key, groupId: gid, ...e })
        byTeacher.set(e.teacher, t)
      }
    }
  }
  return Array.from(byTeacher.values())
})

const reportByRoom = computed(() => {
  const byRoom = new Map()
  const schedule = rawSchedule.value
  for (const key of Object.keys(schedule)) {
    const row = schedule[key]
    if (!row) continue
    for (const gid of Object.keys(row)) {
      const cell = row[gid]
      if (!cell || !cell.entries) continue
      for (const e of cell.entries) {
        if (!e.room) continue
        const r = byRoom.get(e.room) || { name: e.room, count: 0 }
        r.count++
        byRoom.set(e.room, r)
      }
    }
  }
  return Array.from(byRoom.values())
})

function slotLabel(slot) {
  return `${WEEKS[slot.week]}, ${DAYS[slot.day]}, ${PAIR_TIMES[slot.pair].start}`
}
</script>

<template>
  <div class="space-y-8 print:break-inside-avoid">
    <h2 class="text-xl font-semibold text-zinc-100 border-b border-zinc-700 pb-2">
      Отчёт по расписанию
    </h2>

    <section class="space-y-4">
      <h3 class="text-lg text-emerald-400">По группам</h3>
      <div class="space-y-6">
        <div
          v-for="info in reportByGroup.filter(r => r.slots.length > 0)"
          :key="info.group.id"
          class="rounded-xl border border-zinc-700 bg-zinc-900/50 p-5 space-y-4 print:break-inside-avoid"
        >
          <h4 class="font-medium text-zinc-200">
            {{ info.group.courseName }} · {{ info.group.directionShort }} · {{ info.group.profileShort }}{{ info.group.groupLabelRow4 ? ' ' + info.group.groupLabelRow4 : '' }}
          </h4>
          <div class="flex flex-wrap gap-4 text-sm text-zinc-400">
            <span>Лекций: {{ info.byType.lecture || 0 }}</span>
            <span>Практик: {{ info.byType.practical || 0 }}</span>
            <span>Лаб: {{ info.byType.lab || 0 }}</span>
            <span>Всего пар: {{ info.slots.length }}</span>
          </div>
          <div class="text-sm">
            <p class="text-zinc-400 mb-1">Преподаватели:</p>
            <ul class="list-disc list-inside text-zinc-300">
              <li v-for="t in info.teachers" :key="t.name">
                {{ t.name }} — {{ t.count }} пар
              </li>
            </ul>
          </div>
          <div class="text-sm">
            <p class="text-zinc-400 mb-1">Занятия и количество:</p>
            <ul class="list-disc list-inside text-zinc-300">
              <li v-for="l in info.lessons" :key="l.name">
                {{ l.name }} — {{ l.count }}
              </li>
            </ul>
          </div>
          <div class="text-xs text-zinc-500">
            <p class="mb-1">Все пары:</p>
            <div class="space-y-0.5">
              <div
                v-for="(s, i) in info.slots"
                :key="i"
              >
                {{ slotLabel(s) }} — {{ s.lessonName || '—' }} ({{ typeLabels[s.type] || s.type }}) {{ s.room }} {{ s.teacher }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="space-y-4">
      <h3 class="text-lg text-emerald-400">По преподавателям</h3>
      <div class="rounded-xl border border-zinc-700 bg-zinc-900/50 overflow-hidden">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-zinc-700 bg-zinc-800/80">
              <th class="px-4 py-2 text-left text-zinc-400">Преподаватель</th>
              <th class="px-4 py-2 text-right text-zinc-400">Пар</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="t in reportByTeacher"
              :key="t.name"
              class="border-b border-zinc-700/60 hover:bg-zinc-800/50"
            >
              <td class="px-4 py-2 text-zinc-200">{{ t.name }}</td>
              <td class="px-4 py-2 text-right text-zinc-400">{{ t.count }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="space-y-4">
      <h3 class="text-lg text-emerald-400">По кабинетам</h3>
      <div class="rounded-xl border border-zinc-700 bg-zinc-900/50 overflow-hidden">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-zinc-700 bg-zinc-800/80">
              <th class="px-4 py-2 text-left text-zinc-400">Кабинет</th>
              <th class="px-4 py-2 text-right text-zinc-400">Занятий</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in reportByRoom"
              :key="r.name"
              class="border-b border-zinc-700/60 hover:bg-zinc-800/50"
            >
              <td class="px-4 py-2 text-zinc-200">{{ r.name }}</td>
              <td class="px-4 py-2 text-right text-zinc-400">{{ r.count }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
