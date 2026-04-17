<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MascotFace from '@/components/MascotFace.vue'
import { useSettingsStore } from '@/stores/settings'
import { useDraftFlowStore } from '@/stores/draftFlow'
import { useFocusStore } from '@/stores/focus'
import { proposeFlowPlans } from '@/services/llm'
import { getFlow, getProgress, setProgress } from '@/repos/flowsRepo'
import type { FlowPlanCandidate, FlowRecord, ReminderKind } from '@/types'

const POS_KEY = 'desk-pet-pos-v1'

const route = useRoute()
const router = useRouter()
const settingsStore = useSettingsStore()
const draft = useDraftFlowStore()
const focusStore = useFocusStore()

const expanded = ref(false)
const pos = ref({ right: 16, bottom: 24 })
const dragging = ref(false)
let dragStart = { x: 0, y: 0, right: 0, bottom: 0 }
let dragPid = 0

const adminCollapsed = computed(() => route.path.startsWith('/admin'))

const showBubble = computed(() => expanded.value && !adminCollapsed.value)

const activeFlow = ref<FlowRecord | null>(null)
const stepIndex = ref(0)
const runBusy = ref(false)

const showNewDialog = ref(false)
const userIdea = ref('')
const planBusy = ref(false)
const planError = ref<string | null>(null)
const plans = ref<FlowPlanCandidate[]>([])
const planMessage = ref<string | undefined>(undefined)

/** 每条候选上用户可改的提醒与时间 */
const planUi = ref<
  Record<
    number,
    {
      kind: ReminderKind
      timeLocal: string
      weekdays: number[]
    }
  >
>({})

function loadPos() {
  try {
    const raw = localStorage.getItem(POS_KEY)
    if (!raw) return
    const o = JSON.parse(raw) as { right?: number; bottom?: number }
    if (typeof o.right === 'number' && typeof o.bottom === 'number') {
      pos.value = { right: o.right, bottom: o.bottom }
    }
  } catch {
    /* ignore */
  }
}

function savePos() {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify(pos.value))
  } catch {
    /* ignore */
  }
}

function onWinPointerMove(e: PointerEvent) {
  onDockPointerMove(e)
}
function onWinPointerUp(e: PointerEvent) {
  if (dragging.value && e.pointerId === dragPid) {
    savePos()
    dragging.value = false
    window.removeEventListener('pointermove', onWinPointerMove)
    window.removeEventListener('pointerup', onWinPointerUp)
  }
}

onMounted(() => {
  loadPos()
  void focusStore.hydrate()
  void refreshActiveFlow()
})

watch(
  () => focusStore.activeFlowId,
  () => void refreshActiveFlow(),
)

async function refreshActiveFlow() {
  const id = focusStore.activeFlowId
  if (!id) {
    activeFlow.value = null
    stepIndex.value = 0
    return
  }
  const f = await getFlow(id)
  activeFlow.value = f ?? null
  stepIndex.value = await getProgress(id)
  if (activeFlow.value && stepIndex.value >= activeFlow.value.steps.length) {
    stepIndex.value = 0
  }
}

function toggleExpand() {
  if (adminCollapsed.value) return
  expanded.value = !expanded.value
}

function onDockPointerDown(e: PointerEvent) {
  dragging.value = true
  dragPid = e.pointerId
  dragStart = { x: e.clientX, y: e.clientY, right: pos.value.right, bottom: pos.value.bottom }
  window.addEventListener('pointermove', onWinPointerMove)
  window.addEventListener('pointerup', onWinPointerUp)
}

function onDockPointerMove(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== dragPid) return
  const dx = e.clientX - dragStart.x
  const dy = e.clientY - dragStart.y
  pos.value = {
    right: Math.max(8, dragStart.right - dx),
    bottom: Math.max(8, dragStart.bottom - dy),
  }
}

onUnmounted(() => {
  window.removeEventListener('pointermove', onWinPointerMove)
  window.removeEventListener('pointerup', onWinPointerUp)
})

const mascotMood = computed(() => {
  if (planBusy.value || runBusy.value) return 'think'
  if (planError.value) return 'oops'
  return 'idle'
})

function openNewFlow() {
  showNewDialog.value = true
  userIdea.value = ''
  plans.value = []
  planError.value = null
  planMessage.value = undefined
  planUi.value = {}
}

async function onProposePlans() {
  planError.value = null
  const s = settingsStore.settings
  if (!s?.demoMode && !s?.aiApiKey?.trim()) {
    planError.value = '请开启「演示模式」或在「AI 设置」里填写 API Key'
    return
  }
  const t = userIdea.value.trim()
  if (!t) {
    planError.value = '先说说今天想搞定什么～'
    return
  }
  planBusy.value = true
  try {
    const res = await proposeFlowPlans(s, t)
    plans.value = res.plans
    planMessage.value = res.message
    res.plans.forEach((p, i) => {
      const sug = p.reminderSuggestion
      planUi.value[i] = {
        kind: sug?.kind ?? 'daily',
        timeLocal: sug?.time ?? '09:30',
        weekdays: sug?.weekdays?.length ? [...sug.weekdays] : [1, 2, 3, 4, 5],
      }
    })
  } catch (e) {
    planError.value = e instanceof Error ? e.message : '生成失败'
  } finally {
    planBusy.value = false
  }
}

function weekdaysLabel(d: number): string {
  return ['日', '一', '二', '三', '四', '五', '六'][d] ?? String(d)
}

function toggleWeekday(planIndex: number, day: number) {
  const ui = planUi.value[planIndex]
  if (!ui) return
  const arr = ui.weekdays
  ui.weekdays = arr.includes(day) ? arr.filter((n) => n !== day) : [...arr, day].sort((a, b) => a - b)
}

function pickPlan(i: number) {
  const p = plans.value[i]
  if (!p) return
  const ui = planUi.value[i]
  const sug = p.reminderSuggestion
  const pending =
    ui != null
      ? {
          kind: ui.kind,
          timeLocal: ui.timeLocal,
          weekdays: ui.kind === 'weekly' ? ui.weekdays : null,
        }
      : sug
        ? {
            kind: sug.kind,
            timeLocal: sug.time,
            weekdays: sug.kind === 'weekly' ? (sug.weekdays?.length ? sug.weekdays : [1, 2, 3, 4, 5]) : null,
          }
        : null
  draft.setFromPlan({
    title: p.title,
    steps: p.steps,
    message: planMessage.value,
    pendingReminder: pending,
  })
  showNewDialog.value = false
  expanded.value = false
  router.push({ name: 'flow-edit', params: { id: 'new' } })
}

async function onQuickComplete() {
  const f = activeFlow.value
  const id = focusStore.activeFlowId
  if (!f || !id) return
  runBusy.value = true
  try {
    const last = stepIndex.value >= f.steps.length - 1
    if (last) {
      await setProgress(id, 0)
      stepIndex.value = 0
      await focusStore.completeActive()
      await refreshActiveFlow()
    } else {
      const next = stepIndex.value + 1
      await setProgress(id, next)
      stepIndex.value = next
    }
  } finally {
    runBusy.value = false
  }
}

async function onQuickSkip() {
  const f = activeFlow.value
  const id = focusStore.activeFlowId
  if (!f || !id) return
  runBusy.value = true
  try {
    if (stepIndex.value >= f.steps.length - 1) {
      await onQuickComplete()
      return
    }
    const next = stepIndex.value + 1
    await setProgress(id, next)
    stepIndex.value = next
  } finally {
    runBusy.value = false
  }
}

async function onSuspend() {
  await focusStore.suspend()
  await refreshActiveFlow()
  router.push('/')
}

const currentStepText = computed(() => {
  const f = activeFlow.value
  if (!f) return ''
  return f.steps[stepIndex.value] ?? ''
})

const stackLabel = computed(() =>
  focusStore.stack.length ? `挂起 ${focusStore.stack.length} 个` : '无挂起',
)
</script>

<template>
  <div
    class="pointer-events-none fixed z-[80] flex flex-col items-end gap-2"
    :style="{ right: `${pos.right}px`, bottom: `${pos.bottom}px` }"
  >
    <Transition name="pet-pop">
      <div
        v-if="showBubble"
        data-pet-no-drag
        class="pointer-events-auto w-[min(100vw-2rem,22rem)] rounded-3xl border border-white/80 bg-white/95 p-4 shadow-2xl shadow-teal-200/40 ring-1 ring-slate-100 backdrop-blur-md"
      >
        <div class="mb-3 flex items-center justify-between gap-2">
          <p class="text-xs font-extrabold uppercase tracking-wide text-slate-400">桌宠</p>
          <button
            type="button"
            class="rounded-lg px-2 py-1 text-xs font-bold text-slate-400 hover:bg-slate-100"
            data-pet-no-drag
            @click="expanded = false"
          >
            收起
          </button>
        </div>

        <div v-if="activeFlow" class="space-y-3">
          <p class="text-sm font-extrabold text-slate-800">当前：{{ activeFlow.name }}</p>
          <p class="text-xs font-bold text-slate-400">第 {{ stepIndex + 1 }} / {{ activeFlow.steps.length }} 步</p>
          <p class="text-sm font-semibold leading-relaxed text-slate-700">{{ currentStepText }}</p>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="rounded-xl bg-gradient-to-r from-teal-400 to-sky-400 px-3 py-2 text-xs font-extrabold text-white shadow-md disabled:opacity-50"
              data-pet-no-drag
              :disabled="runBusy"
              @click="onQuickComplete"
            >
              {{ stepIndex >= activeFlow.steps.length - 1 ? '完成流程' : '完成本步' }}
            </button>
            <button
              type="button"
              class="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 disabled:opacity-50"
              data-pet-no-drag
              :disabled="runBusy"
              @click="onQuickSkip"
            >
              跳过
            </button>
            <button
              type="button"
              class="rounded-xl bg-amber-50 px-3 py-2 text-xs font-extrabold text-amber-900 ring-1 ring-amber-100"
              data-pet-no-drag
              @click="router.push({ name: 'flow-run', params: { id: activeFlow.id } })"
            >
              完整页
            </button>
          </div>
          <button
            type="button"
            class="w-full rounded-xl border border-rose-100 bg-rose-50/80 py-2 text-xs font-extrabold text-rose-800"
            data-pet-no-drag
            @click="onSuspend"
          >
            有更重要的：挂起当前
          </button>
        </div>

        <div v-else class="space-y-3 text-sm font-semibold text-slate-600">
          <p>暂无进行中的流程。点「+」用一句话让 AI 给出多套方案。</p>
          <p class="text-xs font-bold text-slate-400">{{ stackLabel }} · 去管理后台可恢复挂起项</p>
        </div>

        <div class="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            class="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-500 text-xl font-extrabold text-white shadow-md hover:bg-teal-600"
            data-pet-no-drag
            title="新增流程"
            @click="openNewFlow"
          >
            +
          </button>
          <button
            type="button"
            class="rounded-2xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200"
            data-pet-no-drag
            @click="router.push('/library')"
          >
            流程库
          </button>
          <button
            type="button"
            class="rounded-2xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200"
            data-pet-no-drag
            @click="router.push('/admin')"
          >
            管理后台
          </button>
        </div>
      </div>
    </Transition>

    <!-- 新建流程对话 -->
    <Teleport to="body">
      <div
        v-if="showNewDialog"
        class="pointer-events-auto fixed inset-0 z-[90] flex items-end justify-end bg-slate-900/30 p-4 sm:items-center sm:justify-center"
        @click.self="showNewDialog = false"
      >
        <div
          class="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/70 bg-white p-5 shadow-2xl"
          @click.stop
        >
          <div class="mb-3 flex items-center justify-between">
            <h2 class="text-lg font-extrabold text-slate-900">今天想增加什么流程？</h2>
            <button type="button" class="text-slate-400 hover:text-slate-600" @click="showNewDialog = false">×</button>
          </div>
          <textarea
            v-model="userIdea"
            rows="3"
            placeholder="可以模糊说，例如：报销、写周报、搬家打包…"
            class="w-full rounded-2xl border-2 border-slate-100 bg-slate-50/80 p-3 text-sm font-semibold outline-none focus:border-teal-300"
          />
          <p v-if="planError" class="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
            {{ planError }}
          </p>
          <button
            type="button"
            class="mt-3 w-full rounded-2xl bg-gradient-to-r from-teal-400 to-sky-400 py-3 text-sm font-extrabold text-white shadow-lg disabled:opacity-50"
            :disabled="planBusy"
            @click="onProposePlans"
          >
            {{ planBusy ? '生成候选…' : '让 AI 生成多套方案' }}
          </button>
          <p v-if="planMessage" class="mt-2 text-xs font-semibold text-teal-700">{{ planMessage }}</p>

          <ul v-if="plans.length" class="mt-4 space-y-3">
            <li
              v-for="(p, i) in plans"
              :key="i"
              class="rounded-2xl border border-slate-100 bg-slate-50/80 p-3"
            >
              <p class="font-extrabold text-slate-900">{{ p.title }}</p>
              <p class="mt-1 text-xs font-semibold text-slate-500">{{ p.steps.length }} 步</p>
              <div v-if="planUi[i]" class="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <label class="font-bold text-slate-500">提醒</label>
                <select v-model="planUi[i]!.kind" class="rounded-lg border border-slate-200 px-2 py-1 font-bold">
                  <option value="daily">每日</option>
                  <option value="weekly">每周</option>
                </select>
                <input v-model="planUi[i]!.timeLocal" type="time" class="rounded-lg border border-slate-200 px-2 py-1" />
              </div>
              <div v-if="planUi[i]?.kind === 'weekly'" class="mt-2 flex flex-wrap gap-1">
                <button
                  v-for="d in 7"
                  :key="d - 1"
                  type="button"
                  class="rounded-lg px-2 py-1 text-[10px] font-extrabold ring-1 ring-slate-200 transition"
                  :class="
                    planUi[i]!.weekdays.includes(d - 1)
                      ? 'bg-teal-500 text-white ring-teal-400'
                      : 'bg-white text-slate-500'
                  "
                  @click="toggleWeekday(i, d - 1)"
                >
                  {{ weekdaysLabel(d - 1) }}
                </button>
              </div>
              <button
                type="button"
                class="mt-3 w-full rounded-xl bg-slate-900 py-2 text-xs font-extrabold text-white"
                @click="pickPlan(i)"
              >
                选此方案去编辑保存
              </button>
            </li>
          </ul>
        </div>
      </div>
    </Teleport>

    <div class="pointer-events-auto flex flex-col items-end gap-1">
      <div
        class="cursor-grab select-none rounded-full border border-slate-200 bg-white/95 px-2 py-0.5 text-[10px] font-extrabold tracking-widest text-slate-400 shadow-sm active:cursor-grabbing"
        title="拖动"
        @pointerdown.prevent="onDockPointerDown"
      >
        ⋮⋮
      </div>
      <button
        type="button"
        class="rounded-3xl p-0 shadow-xl ring-2 ring-white/90 transition hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-200"
        :class="adminCollapsed && 'opacity-40'"
        :aria-expanded="expanded"
        aria-label="桌宠"
        @click="toggleExpand"
      >
        <MascotFace :mood="mascotMood" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.pet-pop-enter-active,
.pet-pop-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.pet-pop-enter-from,
.pet-pop-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
