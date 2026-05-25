<script setup>
import { ref, computed } from 'vue'
import { useSchedule } from '../composables/useSchedule'
import { ROOMS } from '../data/rooms'
import { TEACHERS } from '../data/teachers'
import { DAYS, PAIR_TIMES, WEEKS } from '../data/scheduleStructure'
import { getAllGroups } from '../data/scheduleStructure'

const { rawSchedule } = useSchedule()

const mode = ref('room') // 'room' | 'teacher'
const selectedWeek = ref(0)
const selectedDay = ref(0)
const selectedPair = ref(0)
const selectedRoom = ref('')
const selectedTeacher = ref('')

function cellKey(week, day, pair) {
  return `${week}-${day}-${pair}`
}

const busyRoomsAtSlot = computed(() => {
  const key = cellKey(selectedWeek.value, selectedDay.value, selectedPair.value)
  const row = rawSchedule.value[key]
  if (!row) return []
  const busy = new Set()
  for (const gid of Object.keys(row)) {
    const cell = row[gid]
    if (!cell || !cell.entries) continue
    for (const e of cell.entries) {
      if (e.room) busy.add(e.room)
    }
  }
  return Array.from(busy)
})

const freeRoomsAtSlot = computed(() => {
  const busy = new Set(busyRoomsAtSlot.value)
  return ROOMS.filter(r => !busy.has(r))
})

const teacherSlots = computed(() => {
  const teacher = selectedTeacher.value
  if (!teacher) return []
  const slots = []
  const schedule = rawSchedule.value
  for (const key of Object.keys(schedule)) {
    const [w, d, p] = key.split('-').map(Number)
    const row = schedule[key]
    if (!row) continue
    for (const gid of Object.keys(row)) {
      const cell = row[gid]
      if (!cell || !cell.entries) continue
      for (const e of cell.entries) {
        if (e.teacher === teacher) {
          const group = getAllGroups().find(g => g.id === gid)
          slots.push({
            week: w,
            day: d,
            pair: p,
            group: group ? `${group.profileShort}${group.groupLabelRow4 ? ' ' + group.groupLabelRow4 : ''}` : gid,
            lesson: e.lessonName,
            type: e.type,
            room: e.room,
          })
        }
      }
    }
  }
  return slots.sort((a, b) => a.week - b.week || a.day - b.day || a.pair - b.pair)
})

// Где преподаватель в выбранное время (неделя, день, пара)
const teacherAtSelectedTime = computed(() => {
  const teacher = selectedTeacher.value
  if (!teacher) return []
  const w = selectedWeek.value
  const d = selectedDay.value
  const p = selectedPair.value
  const key = cellKey(w, d, p)
  const row = rawSchedule.value[key]
  if (!row) return []
  const at = []
  for (const gid of Object.keys(row)) {
    const cell = row[gid]
    if (!cell || !cell.entries) continue
    for (const e of cell.entries) {
      if (e.teacher === teacher) {
        const group = getAllGroups().find(g => g.id === gid)
        at.push({
          group: group ? `${group.profileShort}${group.groupLabelRow4 ? ' ' + group.groupLabelRow4 : ''}` : gid,
          lesson: e.lessonName,
          room: e.room,
        })
      }
    }
  }
  return at
})

const slotLabel = (w, d, p) => `${WEEKS[w]}, ${DAYS[d]}, ${PAIR_TIMES[p].start}`
</script>

<template>
  <div class="w-full rounded-xl border border-zinc-700 bg-zinc-900/50 p-5 space-y-5">
    <h3 class="text-lg font-medium text-zinc-200">Справка</h3>

    <div class="flex flex-wrap gap-2">
      <button
        :class="[
          'px-3 py-1.5 rounded-lg text-sm font-medium transition',
          mode === 'room' ? 'bg-emerald-600 text-white' : 'bg-zinc-700 text-zinc-400 hover:bg-zinc-600',
        ]"
        @click="mode = 'room'"
      >
        Свободный кабинет
      </button>
      <button
        :class="[
          'px-3 py-1.5 rounded-lg text-sm font-medium transition',
          mode === 'teacher' ? 'bg-emerald-600 text-white' : 'bg-zinc-700 text-zinc-400 hover:bg-zinc-600',
        ]"
        @click="mode = 'teacher'"
      >
        Где преподаватель
      </button>
    </div>

    <div class="grid grid-cols-3 gap-2 text-sm">
      <div>
        <label class="block text-zinc-500 mb-1">Неделя</label>
        <select
          v-model.number="selectedWeek"
          class="w-full rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        >
          <option :value="0">{{ WEEKS[0] }}</option>
          <option :value="1">{{ WEEKS[1] }}</option>
        </select>
      </div>
      <div>
        <label class="block text-zinc-500 mb-1">День</label>
        <select
          v-model.number="selectedDay"
          class="w-full rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        >
          <option v-for="(d, i) in DAYS" :key="i" :value="i">{{ d }}</option>
        </select>
      </div>
      <div>
        <label class="block text-zinc-500 mb-1">Пара</label>
        <select
          v-model.number="selectedPair"
          class="w-full rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        >
          <option v-for="(pt, i) in PAIR_TIMES" :key="i" :value="i">{{ i + 1 }} ({{ pt.start }})</option>
        </select>
      </div>
    </div>

    <template v-if="mode === 'room'">
      <div class="text-sm">
        <p class="text-zinc-400 mb-1">
          В это время заняты: <span class="text-zinc-200">{{ busyRoomsAtSlot.join(', ') || '—' }}</span>
        </p>
        <p class="text-emerald-400">
          Свободные кабинеты: <span class="font-medium">{{ freeRoomsAtSlot.join(', ') || 'все' }}</span>
        </p>
      </div>
    </template>

    <template v-else>
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4 w-full">
        <div>
          <label class="block text-zinc-500 mb-1">Преподаватель</label>
          <select
            v-model="selectedTeacher"
            class="w-full rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-zinc-100"
          >
            <option value="">— Выберите —</option>
            <option v-for="t in TEACHERS" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
      </div>
      <template v-if="selectedTeacher">
        <div class="rounded-lg border border-zinc-700 bg-zinc-800/50 p-4 w-full">
          <p class="text-zinc-400 text-sm mb-2">
            В выбранное время ({{ WEEKS[selectedWeek] }}, {{ DAYS[selectedDay] }}, {{ selectedPair + 1 }} пара, {{ PAIR_TIMES[selectedPair].start }}):
          </p>
          <div v-if="teacherAtSelectedTime.length" class="text-zinc-200 space-y-1">
            <div
              v-for="(a, i) in teacherAtSelectedTime"
              :key="i"
              class="py-1"
            >
              {{ a.group }} — {{ a.lesson || '—' }}, ауд. {{ a.room || '—' }}
            </div>
          </div>
          <p v-else class="text-zinc-500">В это время пар нет</p>
        </div>
        <div class="rounded-lg border border-zinc-700 bg-zinc-800/50 p-4 w-full">
          <p class="text-zinc-400 text-sm mb-2">Все пары преподавателя:</p>
          <div class="text-sm space-y-1 max-h-[60vh] overflow-y-auto">
            <div
              v-for="(s, i) in teacherSlots"
              :key="i"
              class="py-1.5 border-b border-zinc-700/60 text-zinc-300"
            >
              {{ slotLabel(s.week, s.day, s.pair) }} — {{ s.group }}, {{ s.lesson || '—' }}, {{ s.room }}
            </div>
            <p v-if="teacherSlots.length === 0" class="text-zinc-500">Нет пар</p>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>
