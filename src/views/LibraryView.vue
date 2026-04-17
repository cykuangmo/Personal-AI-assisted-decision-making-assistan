<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { listFlows, deleteFlow } from '@/repos/flowsRepo'
import { importDemoSampleFlows } from '@/services/demoSamples'
import type { FlowRecord } from '@/types'

const router = useRouter()
const q = ref('')
const flows = ref<FlowRecord[]>([])
const loadError = ref<string | null>(null)
const sampleBusy = ref(false)

async function refresh() {
  loadError.value = null
  try {
    flows.value = await listFlows(q.value)
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : '加载失败'
  }
}

onMounted(() => void refresh())

watch(q, () => void refresh())

function goDetail(id: string) {
  router.push({ name: 'flow-edit', params: { id } })
}

function goRun(id: string) {
  router.push({ name: 'flow-run', params: { id } })
}

async function onDelete(f: FlowRecord) {
  if (!confirm(`确定删除「${f.name}」？不可恢复。`)) return
  await deleteFlow(f.id)
  await refresh()
}

async function onLoadSamples() {
  sampleBusy.value = true
  try {
    await importDemoSampleFlows()
    await refresh()
  } finally {
    sampleBusy.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-4xl">
    <header class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-extrabold text-slate-900">流程库</h1>
        <p class="text-sm font-semibold text-slate-500">按保存时间倒序，点卡片可编辑。</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="inline-flex items-center justify-center rounded-2xl border-2 border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-extrabold text-amber-950 hover:bg-amber-100 disabled:opacity-60"
          :disabled="sampleBusy"
          @click="onLoadSamples"
        >
          {{ sampleBusy ? '写入中…' : '载入示例' }}
        </button>
        <RouterLink
          to="/"
          class="inline-flex items-center justify-center rounded-2xl bg-teal-500 px-4 py-2.5 text-sm font-extrabold text-white shadow-md shadow-teal-100 hover:bg-teal-600"
        >
          + 生成新流程
        </RouterLink>
      </div>
    </header>

    <div class="mb-4">
      <input
        v-model="q"
        type="search"
        placeholder="搜索流程名或关键词…"
        class="w-full max-w-md rounded-2xl border-2 border-slate-100 bg-white/90 px-4 py-3 text-sm font-semibold shadow-sm outline-none focus:border-teal-300 md:w-1/3"
      />
    </div>

    <p v-if="loadError" class="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
      {{ loadError }}
      <button type="button" class="ml-2 underline" @click="refresh">重试</button>
    </p>

    <div
      v-if="!flows.length"
      class="rounded-3xl border border-dashed border-slate-200 bg-white/60 p-10 text-center"
    >
      <p class="font-bold text-slate-600">这里还空空的～</p>
      <p class="mt-1 text-sm text-slate-500">去首页生成一个流程吧。</p>
      <div class="mt-4 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          class="rounded-2xl border-2 border-amber-200 bg-amber-50 px-5 py-2.5 text-sm font-extrabold text-amber-950 hover:bg-amber-100 disabled:opacity-60"
          :disabled="sampleBusy"
          @click="onLoadSamples"
        >
          载入示例流程
        </button>
        <RouterLink
          to="/"
          class="inline-block rounded-2xl bg-slate-900 px-5 py-2.5 text-sm font-extrabold text-white"
        >
          去首页
        </RouterLink>
      </div>
    </div>

    <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <article
        v-for="f in flows"
        :key="f.id"
        class="group cursor-pointer rounded-3xl border border-white/70 bg-white/80 p-5 shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"
        @click="goDetail(f.id)"
      >
        <h2 class="text-lg font-extrabold text-slate-900">{{ f.name }}</h2>
        <p class="mt-1 line-clamp-1 text-xs font-semibold text-slate-400">
          {{ f.keywords.length ? f.keywords.join(' · ') : '无关键词' }}
        </p>
        <p class="mt-2 text-sm font-bold text-teal-700">{{ f.steps.length }} 步</p>
        <div class="mt-4 flex flex-wrap gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
          <button
            type="button"
            class="rounded-xl bg-teal-500 px-3 py-2 text-xs font-extrabold text-white"
            @click.stop="goRun(f.id)"
          >
            执行
          </button>
          <button
            type="button"
            class="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600"
            @click.stop="onDelete(f)"
          >
            删除
          </button>
        </div>
      </article>
    </div>
  </div>
</template>
