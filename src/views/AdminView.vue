<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { listFlows, getProgress } from '@/repos/flowsRepo'
import {
  createReminderDraft,
  deleteReminder,
  listReminders,
  upsertReminder,
} from '@/repos/remindersRepo'
import { useFocusStore } from '@/stores/focus'
import type { FlowRecord, ReminderKind, ReminderRow } from '@/types'

const router = useRouter()
const focusStore = useFocusStore()

const flows = ref<FlowRecord[]>([])
const reminders = ref<ReminderRow[]>([])
const loadError = ref<string | null>(null)

const newTitle = ref('')
const newKind = ref<ReminderKind>('daily')
const newTime = ref('09:30')
const newFlowId = ref<string>('')
const newWeekdays = ref<number[]>([1, 2, 3, 4, 5])
const saveBusy = ref(false)

const flowProgress = ref<Record<string, number>>({})

async function refresh() {
  loadError.value = null
  try {
    await focusStore.hydrate()
    flows.value = await listFlows()
    reminders.value = await listReminders()
    const map: Record<string, number> = {}
    for (const f of flows.value) {
      map[f.id] = await getProgress(f.id)
    }
    flowProgress.value = map
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : '加载失败'
  }
}

onMounted(() => void refresh())

const activeFlowName = computed(() => {
  const id = focusStore.activeFlowId
  if (!id) return null
  return flows.value.find((f) => f.id === id)?.name ?? id
})

function weekdayLabel(d: number): string {
  return ['日', '一', '二', '三', '四', '五', '六'][d] ?? String(d)
}

function toggleNewWeekday(d: number) {
  const arr = newWeekdays.value
  newWeekdays.value = arr.includes(d) ? arr.filter((x) => x !== d) : [...arr, d].sort((a, b) => a - b)
}

async function onAddReminder() {
  saveBusy.value = true
  try {
    const row = createReminderDraft({
      flowId: newFlowId.value || null,
      title: newTitle.value.trim() || '未命名提醒',
      kind: newKind.value,
      timeLocal: newTime.value,
      weekdays: newKind.value === 'weekly' ? [...newWeekdays.value] : null,
      enabled: true,
    })
    await upsertReminder(row)
    newTitle.value = ''
    await refresh()
  } finally {
    saveBusy.value = false
  }
}

async function toggleReminder(r: ReminderRow) {
  await upsertReminder({ ...r, enabled: !r.enabled })
  await refresh()
}

async function onDeleteReminder(id: string) {
  if (!confirm('删除该提醒？')) return
  await deleteReminder(id)
  await refresh()
}

async function resumeStack(flowId: string) {
  await focusStore.resumeFromStack(flowId)
  await refresh()
  router.push({ name: 'flow-run', params: { id: flowId } })
}

async function clearActive() {
  await focusStore.setActive(null)
  await refresh()
}

async function askBrowserNotify() {
  if (typeof Notification === 'undefined') {
    alert('当前环境不支持浏览器通知')
    return
  }
  const p = await Notification.requestPermission()
  if (p !== 'granted') alert('未授予通知权限：到点仍会在应用内显示横幅。')
}

function progressLabel(f: FlowRecord): string {
  const idx = flowProgress.value[f.id] ?? 0
  const total = f.steps.length
  if (total === 0) return '—'
  if (idx <= 0) return '未开始'
  if (idx >= total) return '已完成一轮'
  return `进行中 ${idx + 1}/${total}`
}
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-10">
    <header>
      <h1 class="text-2xl font-extrabold text-slate-900">管理后台</h1>
      <p class="mt-1 text-sm font-semibold text-slate-500">
        监控流程进度、挂起栈与定时提醒。浏览器需保持打开才能触发一期提醒。
      </p>
    </header>

    <p v-if="loadError" class="rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
      {{ loadError }}
      <button type="button" class="ml-2 underline" @click="refresh">重试</button>
    </p>

    <section class="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg">
      <h2 class="text-lg font-extrabold text-slate-900">专注与中断</h2>
      <p class="mt-2 text-sm font-semibold text-slate-600">
        当前进行：<span class="font-extrabold text-teal-800">{{ activeFlowName ?? '无' }}</span>
      </p>
      <button
        v-if="focusStore.activeFlowId"
        type="button"
        class="mt-3 rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200"
        @click="clearActive"
      >
        清除当前激活（不删进度）
      </button>
      <div v-if="focusStore.stack.length" class="mt-4">
        <p class="text-xs font-extrabold uppercase tracking-wide text-slate-400">挂起栈（先点恢复的先做）</p>
        <ul class="mt-2 space-y-2">
          <li
            v-for="fid in [...focusStore.stack].reverse()"
            :key="fid"
            class="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3 py-2 text-sm font-bold text-slate-800"
          >
            <span>{{ flows.find((f) => f.id === fid)?.name ?? fid }}</span>
            <button
              type="button"
              class="rounded-xl bg-teal-500 px-3 py-1.5 text-xs font-extrabold text-white"
              @click="resumeStack(fid)"
            >
              恢复为当前
            </button>
          </li>
        </ul>
      </div>
      <p v-else class="mt-2 text-xs font-semibold text-slate-400">暂无挂起项</p>
    </section>

    <section class="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg">
      <h2 class="text-lg font-extrabold text-slate-900">流程与进度</h2>
      <div class="mt-4 overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="text-xs font-extrabold uppercase tracking-wide text-slate-400">
              <th class="pb-2">名称</th>
              <th class="pb-2">进度</th>
              <th class="pb-2">当前</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in flows" :key="f.id" class="border-t border-slate-100 font-semibold text-slate-700">
              <td class="py-2">{{ f.name }}</td>
              <td class="py-2">{{ progressLabel(f) }}</td>
              <td class="py-2">
                <span v-if="focusStore.activeFlowId === f.id" class="font-extrabold text-teal-700">是</span>
                <span v-else class="text-slate-400">否</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <button
        type="button"
        class="mt-4 rounded-2xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white"
        @click="router.push('/library')"
      >
        去流程库编辑
      </button>
    </section>

    <section class="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-extrabold text-slate-900">定时提醒</h2>
        <button
          type="button"
          class="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white"
          @click="askBrowserNotify"
        >
          请求浏览器通知权限
        </button>
      </div>
      <div class="mt-4 grid gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 sm:grid-cols-2">
        <div class="sm:col-span-2">
          <label class="text-xs font-bold text-slate-400">标题</label>
          <input
            v-model="newTitle"
            class="mt-1 w-full rounded-xl border-2 border-slate-100 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-teal-300"
            placeholder="例如：写周报"
          />
        </div>
        <div>
          <label class="text-xs font-bold text-slate-400">关联流程（可选）</label>
          <select
            v-model="newFlowId"
            class="mt-1 w-full rounded-xl border-2 border-slate-100 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-teal-300"
          >
            <option value="">不关联</option>
            <option v-for="f in flows" :key="f.id" :value="f.id">{{ f.name }}</option>
          </select>
        </div>
        <div>
          <label class="text-xs font-bold text-slate-400">时间（本地）</label>
          <input v-model="newTime" type="time" class="mt-1 w-full rounded-xl border-2 border-slate-100 bg-white px-3 py-2 text-sm font-semibold" />
        </div>
        <div>
          <label class="text-xs font-bold text-slate-400">周期</label>
          <select v-model="newKind" class="mt-1 w-full rounded-xl border-2 border-slate-100 bg-white px-3 py-2 text-sm font-semibold">
            <option value="daily">每日</option>
            <option value="weekly">每周</option>
          </select>
        </div>
        <div v-if="newKind === 'weekly'" class="sm:col-span-2">
          <p class="text-xs font-bold text-slate-400">周几</p>
          <div class="mt-2 flex flex-wrap gap-1">
            <button
              v-for="d in 7"
              :key="d - 1"
              type="button"
              class="rounded-lg px-2 py-1 text-xs font-extrabold ring-1 ring-slate-200"
              :class="newWeekdays.includes(d - 1) ? 'bg-teal-500 text-white ring-teal-400' : 'bg-white text-slate-600'"
              @click="toggleNewWeekday(d - 1)"
            >
              {{ weekdayLabel(d - 1) }}
            </button>
          </div>
        </div>
        <div class="sm:col-span-2">
          <button
            type="button"
            class="rounded-2xl bg-gradient-to-r from-teal-400 to-sky-400 px-5 py-2.5 text-sm font-extrabold text-white shadow-md disabled:opacity-50"
            :disabled="saveBusy"
            @click="onAddReminder"
          >
            {{ saveBusy ? '保存中…' : '添加提醒' }}
          </button>
        </div>
      </div>

      <ul v-if="reminders.length" class="mt-6 space-y-2">
        <li
          v-for="r in reminders"
          :key="r.id"
          class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white px-3 py-3 text-sm font-semibold text-slate-800"
        >
          <div>
            <p class="font-extrabold">{{ r.title }}</p>
            <p class="text-xs text-slate-500">
              {{ r.kind === 'daily' ? '每日' : '每周' }} {{ r.timeLocal
              }}{{ r.kind === 'weekly' && r.weekdays?.length ? ` · 周${r.weekdays.map(weekdayLabel).join('、')}` : '' }}
              <span v-if="r.flowId" class="ml-1 text-teal-700">· 关联流程</span>
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600"
              @click="toggleReminder(r)"
            >
              {{ r.enabled ? '停用' : '启用' }}
            </button>
            <button
              type="button"
              class="rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700"
              @click="onDeleteReminder(r.id)"
            >
              删除
            </button>
          </div>
        </li>
      </ul>
      <p v-else class="mt-4 text-sm font-semibold text-slate-400">暂无提醒规则</p>
    </section>
  </div>
</template>
