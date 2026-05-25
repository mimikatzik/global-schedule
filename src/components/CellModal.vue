<script setup>
import { ref, computed, watch } from 'vue'
import { ROOMS } from '../data/rooms'
import { TEACHERS } from '../data/teachers'
import { createEmptyEntry } from '../composables/useSchedule'
import { getSubjectsForGroup } from '../data/subjectsByGroup'

const props = defineProps({
  modelValue: Boolean,
  cell: { type: Object, default: null },
  group: { type: Object, default: null },
  week: Number,
  day: Number,
  pair: Number,
  subgroupCount: { type: Number, default: 1 },
  canMergeRight: { type: Boolean, default: false },
  maxSpan: { type: Number, default: 1 },
})

const emit = defineEmits(['update:modelValue', 'save'])

const typeLabels = {
  lecture: 'Лекция',
  practical: 'Практика',
  lab: 'Лабораторная',
}

const subjectOptions = computed(() => getSubjectsForGroup(props.group))

const localEntries = ref([])
const span = ref(1)
const isJoint = ref(false)

// «Разделение на подгруппы» — только для групп с subgroupCount > 1. По умолчанию выключено (одна совместная пара).
const splitBySubgroups = computed({
  get: () => !isJoint.value,
  set: (v) => {
    isJoint.value = !v
    if (v && (props.subgroupCount ?? 0) > 1) {
      localEntries.value = [
        { ...createEmptyEntry(), subgroupIndex: 0, isJoint: false },
        { ...createEmptyEntry(), subgroupIndex: 1, isJoint: false },
      ]
    } else {
      // Сводим все записи в одну совместную, сохраняя данные первой заполненной
      const firstWithData = localEntries.value.find(e => e.lessonName || e.teacher || e.room)
      const source = firstWithData || localEntries.value[0] || createEmptyEntry()
      localEntries.value = [{
        ...source,
        subgroupIndex: undefined,
        isJoint: true,
      }]
    }
  },
})

watch(
  () => [props.modelValue, props.cell, props.group],
  () => {
    if (!props.modelValue) return
    if (props.cell && props.cell.entries && props.cell.entries.length) {
      localEntries.value = props.cell.entries.map(e => ({ ...e }))
      span.value = props.cell.span ?? 1
      isJoint.value = props.cell.entries[0]?.isJoint ?? false
    } else {
      // Новая ячейка: по умолчанию одна совместная пара (без разделения на подгруппы)
      localEntries.value = [{ ...createEmptyEntry(), subgroupIndex: undefined, isJoint: true }]
      span.value = 1
      isJoint.value = true
    }
  },
  { immediate: true }
)

function addEntry() {
  const nextIndex = localEntries.value.length
  localEntries.value.push({
    ...createEmptyEntry(),
    subgroupIndex: (props.subgroupCount ?? 0) > 1 ? nextIndex : undefined,
    isJoint: isJoint.value,
  })
}

function removeEntry(i) {
  localEntries.value.splice(i, 1)
}

function setJoint(v) {
  isJoint.value = v
  localEntries.value.forEach(e => {
    e.isJoint = v
    if (v) e.subgroupIndex = undefined
  })
  if (v && localEntries.value.length > 1) {
    localEntries.value = [localEntries.value[0]]
  }
}

function save() {
  const entries = localEntries.value
    .filter(e => e.lessonName || e.teacher || e.room)
    .map(e => ({
      ...e,
      isJoint: isJoint.value,
      subgroupIndex: isJoint.value ? undefined : e.subgroupIndex,
    }))
  const spanVal = Math.min(Math.max(1, span.value), props.maxSpan || 1)
  emit('save', { entries, span: spanVal })
  emit('update:modelValue', false)
}

function close() {
  emit('update:modelValue', false)
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="modelValue"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
        @click.self="close"
      >
        <div
          class="bg-zinc-900 border border-zinc-700 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col"
          @click.stop
        >
          <div class="px-5 py-4 border-b border-zinc-700 flex justify-between items-center">
            <h3 class="text-lg font-medium text-zinc-100">
              {{ group ? `${group.courseName} · ${group.profileShort}${group.groupLabelRow4 ? ' ' + group.groupLabelRow4 : ''}` : '' }} — пара {{ pair + 1 }}
            </h3>
            <button
              type="button"
              class="text-zinc-400 hover:text-zinc-200 p-1"
              @click="close"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div class="p-5 overflow-y-auto flex-1 space-y-4">
            <div v-if="subgroupCount > 1" class="flex items-center gap-2">
              <label class="text-sm text-zinc-400">Разделение на подгруппы</label>
              <input
                v-model="splitBySubgroups"
                type="checkbox"
                class="rounded border-zinc-600 bg-zinc-800 text-emerald-500 focus:ring-emerald-500"
              >
            </div>

            <div v-if="canMergeRight && maxSpan > 1" class="flex items-center gap-2">
              <label class="text-sm text-zinc-400">Объединить с соседними (колонок):</label>
              <input
                v-model.number="span"
                type="number"
                min="1"
                :max="maxSpan"
                class="w-20 rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1 text-zinc-100 text-sm"
              >
            </div>

            <div
              v-for="(entry, i) in localEntries"
              :key="i"
              class="rounded-lg border border-zinc-700 p-4 space-y-3"
            >
              <div class="flex justify-between items-center">
                <span class="text-sm text-zinc-400">
                  {{ subgroupCount > 1 && splitBySubgroups ? `Подгруппа ${(entry.subgroupIndex ?? 0) + 1}` : 'Занятие' }}
                </span>
                <button
                  v-if="localEntries.length > 1 && splitBySubgroups"
                  type="button"
                  class="text-red-400 hover:text-red-300 text-sm"
                  @click="removeEntry(i)"
                >
                  Удалить
                </button>
              </div>
              <div class="space-y-1">
                <select
                  :value="subjectOptions.some(s => s.full === entry.lessonName) ? entry.lessonName : ''"
                  class="w-full rounded-lg border border-zinc-600 bg-zinc-800 px-3 py-2 text-zinc-100 focus:border-emerald-500"
                  @change="e => { const v = e.target.value; entry.lessonName = v || entry.lessonName }"
                >
                  <option value="">— Предмет из списка —</option>
                  <option
                    v-for="s in subjectOptions"
                    :key="s.full"
                    :value="s.full"
                  >
                    {{ s.full }} ({{ s.short }})
                  </option>
                </select>
                <input
                  v-model="entry.lessonName"
                  type="text"
                  placeholder="Название занятия (или введите своё)"
                  class="w-full rounded-lg border border-zinc-600 bg-zinc-800 px-3 py-2 text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                >
              </div>
              <select
                v-model="entry.type"
                class="w-full rounded-lg border border-zinc-600 bg-zinc-800 px-3 py-2 text-zinc-100 focus:border-emerald-500"
              >
                <option
                  v-for="(label, key) in typeLabels"
                  :key="key"
                  :value="key"
                >
                  {{ label }}
                </option>
              </select>
              <select
                v-model="entry.room"
                class="w-full rounded-lg border border-zinc-600 bg-zinc-800 px-3 py-2 text-zinc-100 focus:border-emerald-500"
              >
                <option value="">— Кабинет —</option>
                <option
                  v-for="r in ROOMS"
                  :key="r"
                  :value="r"
                >
                  {{ r }}
                </option>
              </select>
              <select
                v-model="entry.teacher"
                class="w-full rounded-lg border border-zinc-600 bg-zinc-800 px-3 py-2 text-zinc-100 focus:border-emerald-500"
              >
                <option value="">— Преподаватель —</option>
                <option
                  v-for="t in TEACHERS"
                  :key="t"
                  :value="t"
                >
                  {{ t }}
                </option>
              </select>
            </div>

            <button
              v-if="subgroupCount > 1 && splitBySubgroups && localEntries.length < 2"
              type="button"
              class="text-sm text-emerald-400 hover:text-emerald-300"
              @click="addEntry"
            >
              + Добавить подгруппу в ячейку
            </button>
          </div>

          <div class="px-5 py-4 border-t border-zinc-700 flex justify-end gap-2">
            <button
              type="button"
              class="px-4 py-2 rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              @click="close"
            >
              Отмена
            </button>
            <button
              type="button"
              class="px-4 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500"
              @click="save"
            >
              Сохранить
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-active .bg-zinc-900,
.modal-leave-active .bg-zinc-900 {
  transition: transform 0.2s ease;
}
.modal-enter-from .bg-zinc-900,
.modal-leave-to .bg-zinc-900 {
  transform: scale(0.95);
}
</style>
