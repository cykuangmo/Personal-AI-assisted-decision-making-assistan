<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import MascotFace from '@/components/MascotFace.vue'

const store = useSettingsStore()

const form = reactive({
  demoMode: true,
  aiBaseUrl: '',
  aiModel: '',
  aiApiKey: '',
  persona: '',
  stepMin: 3,
  stepMax: 20,
})

watch(
  () => store.settings,
  (s) => {
    if (!s) return
    form.demoMode = s.demoMode
    form.aiBaseUrl = s.aiBaseUrl
    form.aiModel = s.aiModel
    form.aiApiKey = s.aiApiKey
    form.persona = s.persona
    form.stepMin = s.stepMin
    form.stepMax = s.stepMax
  },
  { immediate: true },
)

const savedHint = ref('')
const saving = ref(false)

async function onSave() {
  saving.value = true
  savedHint.value = ''
  try {
    let min = Math.max(1, Math.min(99, Math.round(form.stepMin)))
    let max = Math.max(1, Math.min(99, Math.round(form.stepMax)))
    if (min > max) [min, max] = [max, min]
    await store.save({
      demoMode: form.demoMode,
      aiBaseUrl: form.aiBaseUrl.trim(),
      aiModel: form.aiModel.trim(),
      aiApiKey: form.aiApiKey.trim(),
      persona: form.persona,
      stepMin: min,
      stepMax: max,
    })
    savedHint.value = '已保存到本机'
    setTimeout(() => (savedHint.value = ''), 2500)
  } finally {
    saving.value = false
  }
}

const keyHint = computed(() => {
  if (form.demoMode) return '演示模式开启：生成/润色不消耗 API；关闭后需填写 Key 才能请求真实模型'
  if (form.aiApiKey.trim()) return 'Key 仅保存在本机浏览器'
  return '关闭演示模式后，必须填写 Key 才能调用真实模型'
})
</script>

<template>
  <div class="mx-auto max-w-xl">
    <header class="mb-6 flex items-center gap-3">
      <MascotFace mood="idle" />
      <div>
        <h1 class="text-2xl font-extrabold text-slate-900">AI 设置</h1>
        <p class="text-sm font-semibold text-slate-500">语气、步数范围、API 都在这里调。</p>
      </div>
    </header>

    <div class="space-y-4 rounded-3xl border border-white/60 bg-white/85 p-6 shadow-xl backdrop-blur">
      <label class="flex cursor-pointer items-center gap-3 rounded-2xl bg-amber-50/90 px-4 py-3 ring-1 ring-amber-100">
        <input v-model="form.demoMode" type="checkbox" class="h-5 w-5 rounded border-amber-300 text-amber-600" />
        <span class="text-sm font-extrabold text-amber-950">演示模式（本地假数据，零配置跑通）</span>
      </label>
      <div>
        <label class="text-xs font-bold text-slate-400">Base URL</label>
        <input
          v-model="form.aiBaseUrl"
          class="mt-1 w-full rounded-2xl border-2 border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-semibold outline-none focus:border-teal-300"
          placeholder="https://api.openai.com/v1"
        />
      </div>
      <div>
        <label class="text-xs font-bold text-slate-400">Model</label>
        <input
          v-model="form.aiModel"
          class="mt-1 w-full rounded-2xl border-2 border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-semibold outline-none focus:border-teal-300"
        />
      </div>
      <div>
        <label class="text-xs font-bold text-slate-400">API Key</label>
        <input
          v-model="form.aiApiKey"
          type="password"
          autocomplete="off"
          class="mt-1 w-full rounded-2xl border-2 border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-semibold outline-none focus:border-teal-300"
        />
        <p class="mt-1 text-xs font-semibold text-slate-400">{{ keyHint }}</p>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="text-xs font-bold text-slate-400">最少步数</label>
          <input
            v-model.number="form.stepMin"
            type="number"
            min="1"
            max="99"
            class="mt-1 w-full rounded-2xl border-2 border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-semibold outline-none focus:border-teal-300"
          />
        </div>
        <div>
          <label class="text-xs font-bold text-slate-400">最多步数</label>
          <input
            v-model.number="form.stepMax"
            type="number"
            min="1"
            max="99"
            class="mt-1 w-full rounded-2xl border-2 border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-semibold outline-none focus:border-teal-300"
          />
        </div>
      </div>
      <div>
        <label class="text-xs font-bold text-slate-400">人设 / 语气（写入 system）</label>
        <textarea
          v-model="form.persona"
          rows="5"
          class="mt-1 w-full resize-y rounded-2xl border-2 border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-semibold leading-relaxed outline-none focus:border-teal-300"
        />
      </div>

      <button
        type="button"
        class="w-full rounded-2xl bg-gradient-to-r from-violet-400 to-fuchsia-400 py-3 text-sm font-extrabold text-white shadow-lg shadow-fuchsia-100 transition hover:brightness-105 disabled:opacity-60"
        :disabled="saving"
        @click="onSave"
      >
        {{ saving ? '保存中…' : '保存设置' }}
      </button>
      <p v-if="savedHint" class="text-center text-sm font-bold text-teal-700">{{ savedHint }}</p>
    </div>
  </div>
</template>
