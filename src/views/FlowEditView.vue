<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDraftFlowStore } from '@/stores/draftFlow'
import { useSettingsStore } from '@/stores/settings'
import { getFlow, upsertFlow } from '@/repos/flowsRepo'
import { createReminderDraft, upsertReminder } from '@/repos/remindersRepo'
import { polishStep } from '@/services/llm'
import type { FlowRecord } from '@/types'
import MascotFace from '@/components/MascotFace.vue'

const props = defineProps<{ id: string }>()
const route = useRoute()
const router = useRouter()
const draft = useDraftFlowStore()
const settingsStore = useSettingsStore()

const isNew = computed(() => props.id === 'new')

const name = ref('')
const keywordsStr = ref('')
const steps = ref<string[]>([])
const note = ref('')
const aiTip = ref<string | undefined>(undefined)
const loadError = ref<string | null>(null)
const polishBusy = ref<number | null>(null)
const saveError = ref<string | null>(null)

function parseKeywords(): string[] {
  return keywordsStr.value
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5)
}

async function load() {
  loadError.value = null
  aiTip.value = undefined
  if (isNew.value) {
    if (!draft.steps.length) {
      router.replace('/')
      return
    }
    name.value = draft.name
    keywordsStr.value = draft.keywords.join(',')
    steps.value = [...draft.steps]
    note.value = draft.note
    aiTip.value = draft.aiMessage
    return
  }
  const f = await getFlow(props.id)
  if (!f) {
    loadError.value = '找不到该流程'
    return
  }
  name.value = f.name
  keywordsStr.value = f.keywords.join(',')
  steps.value = [...f.steps]
  note.value = f.note
}

onMounted(() => void load())
watch(
  () => route.params.id,
  () => void load(),
)

function addStep() {
  const t = prompt('新步骤内容')
  if (t == null) return
  const s = t.trim()
  if (!s) return
  steps.value.push(s)
}

function removeStep(i: number) {
  if (!confirm('确定删除该步骤？')) return
  steps.value.splice(i, 1)
}

function move(i: number, dir: -1 | 1) {
  const j = i + dir
  if (j < 0 || j >= steps.value.length) return
  const copy = [...steps.value]
  ;[copy[i], copy[j]] = [copy[j], copy[i]]
  steps.value = copy
}

async function onPolish(i: number) {
  const s = settingsStore.settings
  if (!s?.demoMode && !s?.aiApiKey?.trim()) {
    alert('请开启演示模式或在 AI 设置里填写 Key')
    return
  }
  polishBusy.value = i
  try {
    const next = await polishStep(s, steps.value[i] ?? '')
    steps.value[i] = next
  } catch (e) {
    alert(e instanceof Error ? e.message : '润色失败')
  } finally {
    polishBusy.value = null
  }
}

async function onSave() {
  saveError.value = null
  const n = name.value.trim()
  if (!n) {
    saveError.value = '请填写流程名称'
    return
  }
  if (!steps.value.length) {
    saveError.value = '至少保留一个步骤'
    return
  }
  const kw = parseKeywords()
  const now = Date.now()
  const id = isNew.value ? crypto.randomUUID() : props.id
  const prev = isNew.value ? undefined : await getFlow(props.id)
  const record: FlowRecord = {
    id,
    name: n,
    keywords: kw,
    steps: [...steps.value],
    note: note.value.trim().slice(0, 200),
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  }
  await upsertFlow(record)
  const pr = draft.pendingReminder
  if (pr?.timeLocal?.trim()) {
    const row = createReminderDraft({
      flowId: id,
      title: `「${n}」提醒`,
      kind: pr.kind,
      timeLocal: pr.timeLocal.trim(),
      weekdays: pr.weekdays,
      enabled: true,
    })
    await upsertReminder(row)
  }
  draft.clear()
  router.push('/library')
}

function onCancel() {
  if (isNew.value) draft.clear()
  router.push(isNew.value ? '/' : '/library')
}
</script>

<template>
  <div class="mx-auto max-w-2xl">
    <header class="mb-6 flex items-start gap-3">
      <MascotFace mood="idle" />
      <div>
        <h1 class="text-2xl font-extrabold text-slate-900">{{ isNew ? '新建流程' : '编辑流程' }}</h1>
        <p v-if="aiTip" class="mt-1 text-sm font-semibold text-teal-700">AI：{{ aiTip }}</p>
      </div>
    </header>

    <p v-if="loadError" class="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
      {{ loadError }}
    </p>

    <div v-else class="space-y-4 rounded-3xl border border-white/60 bg-white/85 p-6 shadow-xl backdrop-blur">
      <div>
        <label class="text-xs font-bold text-slate-400">流程名称</label>
        <input
          v-model="name"
          class="mt-1 w-full rounded-2xl border-2 border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-bold outline-none focus:border-teal-300"
        />
      </div>
      <div>
        <label class="text-xs font-bold text-slate-400">触发关键词（逗号分隔，最多 5 个）</label>
        <input
          v-model="keywordsStr"
          class="mt-1 w-full rounded-2xl border-2 border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-semibold outline-none focus:border-teal-300"
          placeholder="报销, 差旅"
        />
      </div>

      <div>
        <div class="mb-2 flex items-center justify-between">
          <label class="text-xs font-bold text-slate-400">步骤</label>
          <button
            type="button"
            class="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white"
            @click="addStep"
          >
            + 添加步骤
          </button>
        </div>
        <ul class="space-y-2">
          <li
            v-for="(_, i) in steps"
            :key="i"
            class="flex gap-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-3"
          >
            <span class="mt-1 w-6 shrink-0 text-center text-xs font-extrabold text-slate-400">{{
              i + 1
            }}</span>
            <textarea
              v-model="steps[i]"
              rows="2"
              class="min-w-0 flex-1 resize-y rounded-xl border border-transparent bg-transparent text-sm font-semibold outline-none focus:border-teal-200"
            />
            <div class="flex shrink-0 flex-col gap-1">
              <button
                type="button"
                class="rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200"
                :disabled="polishBusy === i"
                @click="onPolish(i)"
              >
                {{ polishBusy === i ? '…' : '润色' }}
              </button>
              <button
                type="button"
                class="rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200"
                @click="move(i, -1)"
              >
                上移
              </button>
              <button
                type="button"
                class="rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200"
                @click="move(i, 1)"
              >
                下移
              </button>
              <button
                type="button"
                class="rounded-lg bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-600 ring-1 ring-rose-100"
                @click="removeStep(i)"
              >
                删
              </button>
            </div>
          </li>
        </ul>
      </div>

      <div>
        <label class="text-xs font-bold text-slate-400">备注（可选）</label>
        <input
          v-model="note"
          maxlength="200"
          class="mt-1 w-full rounded-2xl border-2 border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-semibold outline-none focus:border-teal-300"
        />
      </div>

      <p v-if="saveError" class="rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
        {{ saveError }}
      </p>

      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          class="rounded-2xl bg-slate-100 px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-200"
          @click="onCancel"
        >
          取消
        </button>
        <button
          type="button"
          class="rounded-2xl bg-gradient-to-r from-teal-400 to-sky-400 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-teal-100 hover:brightness-105"
          @click="onSave"
        >
          保存流程
        </button>
      </div>
    </div>
  </div>
</template>
