import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { ReminderKind } from '@/types'

/** 保存流程时一并写入的提醒草稿 */
export interface PendingReminder {
  kind: ReminderKind
  timeLocal: string
  weekdays: number[] | null
}

/** 未落库的编辑态：从首页生成进入「新建编辑」 */
export const useDraftFlowStore = defineStore('draftFlow', () => {
  const topic = ref('')
  const name = ref('')
  const keywords = ref<string[]>([])
  const steps = ref<string[]>([])
  const note = ref('')
  const aiMessage = ref<string | undefined>(undefined)
  const pendingReminder = ref<PendingReminder | null>(null)

  function setFromGenerate(payload: {
    topic: string
    steps: string[]
    name?: string
    message?: string
  }) {
    topic.value = payload.topic
    steps.value = [...payload.steps]
    name.value = payload.name?.trim() || payload.topic.trim() || '未命名流程'
    keywords.value = []
    note.value = ''
    aiMessage.value = payload.message
    pendingReminder.value = null
  }

  function setFromPlan(payload: {
    title: string
    steps: string[]
    message?: string
    pendingReminder?: PendingReminder | null
  }) {
    topic.value = payload.title
    name.value = payload.title.trim() || '未命名流程'
    keywords.value = []
    steps.value = [...payload.steps]
    note.value = ''
    aiMessage.value = payload.message
    pendingReminder.value = payload.pendingReminder ?? null
  }

  function clear() {
    topic.value = ''
    name.value = ''
    keywords.value = []
    steps.value = []
    note.value = ''
    aiMessage.value = undefined
    pendingReminder.value = null
  }

  return { topic, name, keywords, steps, note, aiMessage, pendingReminder, setFromGenerate, setFromPlan, clear }
})
