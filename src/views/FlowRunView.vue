<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getFlow, setProgress, getProgress } from '@/repos/flowsRepo'
import type { FlowRecord } from '@/types'
import MascotFace from '@/components/MascotFace.vue'
import { useFocusStore } from '@/stores/focus'

const props = defineProps<{ id: string }>()
const route = useRoute()
const router = useRouter()
const focusStore = useFocusStore()

const flow = ref<FlowRecord | null>(null)
const stepIndex = ref(0)
const toast = ref<string | null>(null)

const total = computed(() => flow.value?.steps.length ?? 0)
const currentText = computed(() => {
  if (!flow.value || !total.value) return ''
  return flow.value.steps[stepIndex.value] ?? ''
})
const isFirst = computed(() => stepIndex.value <= 0)
const isLast = computed(() => total.value > 0 && stepIndex.value >= total.value - 1)

let toastTimer: ReturnType<typeof setTimeout> | null = null
function showToast(msg: string) {
  toast.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = null), 2200)
}

async function enterRun() {
  const f = await getFlow(props.id)
  flow.value = f ?? null
  if (!flow.value) return
  await focusStore.hydrate()
  await focusStore.startOrSwitchTo(props.id)
  stepIndex.value = await getProgress(props.id)
  if (stepIndex.value >= flow.value.steps.length) stepIndex.value = 0
}

onMounted(() => void enterRun())
watch(
  () => route.params.id,
  () => void enterRun(),
)

async function persist() {
  await setProgress(props.id, stepIndex.value)
}

async function onComplete() {
  if (!flow.value) return
  if (isLast.value) {
    showToast('流程执行完毕！')
    await setProgress(props.id, 0)
    stepIndex.value = 0
    await focusStore.completeActive()
    return
  }
  stepIndex.value += 1
  await persist()
  showToast('已完成，进入下一步')
}

async function onSkip() {
  if (isLast.value) {
    await onComplete()
    return
  }
  stepIndex.value += 1
  await persist()
  showToast('已跳过本步')
}

async function onBack() {
  if (isFirst.value) return
  stepIndex.value -= 1
  await persist()
}

async function onReset() {
  if (!confirm('确定重置进度到第一步？')) return
  stepIndex.value = 0
  await persist()
  showToast('已重置')
}

async function onUrgentSuspend() {
  await focusStore.suspend()
  showToast('已挂起，可稍后在管理后台或桌宠继续')
  router.push('/')
}

const mascotMood = computed(() => (toast.value === '流程执行完毕！' ? 'happy' : 'idle'))
</script>

<template>
  <div class="mx-auto flex max-w-xl flex-col items-center">
    <MascotFace class="mb-4" :mood="mascotMood" />

    <div
      v-if="!flow"
      class="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700"
    >
      找不到流程
      <button type="button" class="ml-2 underline" @click="router.push('/library')">回流程库</button>
    </div>

    <template v-else>
      <p class="text-center text-sm font-extrabold text-slate-500">{{ flow.name }}</p>
      <p class="mt-6 text-center text-xs font-bold uppercase tracking-widest text-slate-400">
        下一步
      </p>
      <p
        class="mt-2 text-center text-xl font-extrabold leading-relaxed text-slate-900 md:text-2xl"
      >
        {{ currentText }}
      </p>
      <p v-if="flow.note" class="mt-4 max-w-prose text-center text-xs font-semibold text-slate-400">
        备注：{{ flow.note }}
      </p>

      <p class="mt-6 text-xs font-semibold text-slate-400">
        第 {{ stepIndex + 1 }} / {{ total }} 步
      </p>

      <div class="mt-10 flex w-full max-w-md flex-col gap-2 md:flex-row md:flex-wrap md:justify-center">
        <button
          type="button"
          class="rounded-2xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-500 md:min-w-[100px]"
          :disabled="isFirst"
          :class="isFirst && 'cursor-not-allowed opacity-40'"
          @click="onBack"
        >
          回退
        </button>
        <button
          type="button"
          class="rounded-2xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-600 md:min-w-[100px]"
          @click="onSkip"
        >
          跳过
        </button>
        <button
          type="button"
          class="rounded-2xl bg-gradient-to-r from-teal-400 to-sky-400 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-teal-100 md:min-w-[120px]"
          @click="onComplete"
        >
          完成
        </button>
        <button
          type="button"
          class="rounded-2xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-500 md:min-w-[100px]"
          @click="onReset"
        >
          重置
        </button>
      </div>

      <div class="mt-6 w-full max-w-md">
        <button
          type="button"
          class="w-full rounded-2xl border border-amber-100 bg-amber-50 py-3 text-sm font-extrabold text-amber-950"
          @click="onUrgentSuspend"
        >
          有更重要的：挂起当前流程
        </button>
      </div>

      <div class="mt-8 flex gap-3">
        <button
          type="button"
          class="text-sm font-bold text-teal-700 underline"
          @click="router.push({ name: 'flow-edit', params: { id: flow.id } })"
        >
          编辑流程
        </button>
        <button
          type="button"
          class="text-sm font-bold text-slate-500 underline"
          @click="router.push('/library')"
        >
          返回流程库
        </button>
      </div>

      <div
        v-if="toast"
        class="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-xl"
      >
        {{ toast }}
      </div>
    </template>
  </div>
</template>
