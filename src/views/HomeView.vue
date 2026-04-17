<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useSettingsStore } from '@/stores/settings'
import { useDraftFlowStore } from '@/stores/draftFlow'
import { generateFlow } from '@/services/llm'
import { matchKeyword } from '@/repos/flowsRepo'
import { importDemoSampleFlows } from '@/services/demoSamples'
import MascotFace from '@/components/MascotFace.vue'
import type { FlowRecord } from '@/types'

const router = useRouter()
const settingsStore = useSettingsStore()
const draft = useDraftFlowStore()

const topic = ref('')
const busy = ref(false)
const error = ref<string | null>(null)
const match = ref<FlowRecord | undefined>(undefined)
const debounceTimer = ref<ReturnType<typeof setTimeout> | null>(null)
const demoHint = ref<string | null>(null)
const sampleBusy = ref(false)

const mascotMood = computed(() => {
  if (busy.value) return 'think'
  if (error.value) return 'oops'
  return 'idle'
})

async function runMatch() {
  const q = topic.value.trim()
  if (!q) {
    match.value = undefined
    return
  }
  match.value = await matchKeyword(q)
}

watch(topic, () => {
  if (debounceTimer.value) clearTimeout(debounceTimer.value)
  debounceTimer.value = setTimeout(() => void runMatch(), 280)
})

onMounted(() => {
  void runMatch()
})

async function onGenerate() {
  error.value = null
  const s = settingsStore.settings
  if (!s?.demoMode && !s?.aiApiKey?.trim()) {
    error.value = '请开启「演示模式」或在「AI 设置」里填写 API Key'
    return
  }
  const t = topic.value.trim()
  if (!t) {
    error.value = '先写个流程主题吧～'
    return
  }
  busy.value = true
  try {
    const result = await generateFlow(s, t)
    draft.setFromGenerate({
      topic: t,
      steps: result.steps,
      name: t,
      message: result.message,
    })
    router.push({ name: 'flow-edit', params: { id: 'new' } })
  } catch (e) {
    error.value = e instanceof Error ? e.message : '生成失败'
  } finally {
    busy.value = false
  }
}

function goRun(flowId: string) {
  router.push({ name: 'flow-run', params: { id: flowId } })
}

async function onLoadSamples() {
  sampleBusy.value = true
  demoHint.value = null
  try {
    await importDemoSampleFlows()
    demoHint.value = '已写入 2 条示例流程，去流程库或搜「报销」试试。'
    await runMatch()
  } catch (e) {
    demoHint.value = e instanceof Error ? e.message : '载入失败'
  } finally {
    sampleBusy.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-2xl">
    <header class="mb-8 flex items-start gap-4">
      <MascotFace :mood="mascotMood" />
      <div>
        <h1 class="text-2xl font-extrabold text-slate-900 md:text-3xl">今天想搞定什么事？</h1>
        <p class="mt-1 text-sm font-semibold text-slate-500">
          零配置可先开「演示模式」跑通界面；接 API 后再关演示、填 Key。
        </p>
      </div>
    </header>

    <div
      class="rounded-3xl border border-white/60 bg-white/80 p-5 shadow-xl shadow-teal-100/50 backdrop-blur"
    >
      <label class="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-400">
        流程主题 / 关键词
      </label>
      <div class="relative">
        <input
          v-model="topic"
          type="text"
          placeholder="例如：出差报销、周末大扫除…"
          class="w-full rounded-2xl border-2 border-slate-100 bg-slate-50/80 py-3.5 pl-4 pr-12 text-base font-semibold text-slate-800 outline-none transition focus:border-teal-300 focus:bg-white"
          @keydown.enter.prevent="onGenerate"
        />
        <button
          v-if="topic.trim()"
          type="button"
          class="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="清除"
          @click="topic = ''"
        >
          ×
        </button>
      </div>

      <div v-if="match" class="mt-4 rounded-2xl bg-teal-50/90 p-4 ring-1 ring-teal-100">
        <p class="text-xs font-bold text-teal-700">匹配到流程</p>
        <p class="mt-1 font-extrabold text-slate-800">{{ match.name }}</p>
        <p class="text-xs text-slate-500">{{ match.steps.length }} 个步骤</p>
        <button
          type="button"
          class="mt-3 w-full rounded-2xl bg-teal-500 py-3 text-sm font-extrabold text-white shadow-md shadow-teal-200 transition hover:bg-teal-600"
          @click="goRun(match.id)"
        >
          开始执行
        </button>
      </div>

      <div class="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
        <button
          type="button"
          class="rounded-2xl border-2 border-amber-200 bg-amber-50 px-5 py-3 text-sm font-extrabold text-amber-900 transition hover:bg-amber-100"
          :disabled="sampleBusy"
          @click="onLoadSamples"
        >
          {{ sampleBusy ? '写入中…' : '载入示例流程' }}
        </button>
        <button
          type="button"
          class="rounded-2xl bg-slate-100 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-200"
          @click="router.push('/library')"
        >
          去流程库
        </button>
        <button
          type="button"
          :disabled="busy"
          class="rounded-2xl bg-gradient-to-r from-teal-400 to-sky-400 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-teal-200/60 transition enabled:hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          @click="onGenerate"
        >
          {{ busy ? '生成中…' : '生成流程' }}
        </button>
      </div>

      <p
        v-if="demoHint"
        class="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 ring-1 ring-amber-100"
      >
        {{ demoHint }}
      </p>
      <p v-if="error" class="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">
        {{ error }}
      </p>
    </div>
  </div>
</template>
