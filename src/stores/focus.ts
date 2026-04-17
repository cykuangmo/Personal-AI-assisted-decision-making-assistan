import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  clearActiveAndResumeNext,
  getFocusSession,
  interruptWithFlow,
  setActiveFlow,
  setFocusSession,
  suspendActive,
} from '@/repos/focusRepo'

export const useFocusStore = defineStore('focus', () => {
  const activeFlowId = ref<string | null>(null)
  const stack = ref<string[]>([])
  const hydrated = ref(false)

  async function hydrate(): Promise<void> {
    const s = await getFocusSession()
    activeFlowId.value = s.activeFlowId
    stack.value = [...s.stack]
    hydrated.value = true
  }

  async function setActive(flowId: string | null): Promise<void> {
    const s = await setActiveFlow(flowId)
    activeFlowId.value = s.activeFlowId
    stack.value = [...s.stack]
  }

  async function startOrSwitchTo(flowId: string): Promise<void> {
    const s = await interruptWithFlow(flowId)
    activeFlowId.value = s.activeFlowId
    stack.value = [...s.stack]
  }

  async function suspend(): Promise<void> {
    const s = await suspendActive()
    activeFlowId.value = s.activeFlowId
    stack.value = [...s.stack]
  }

  async function completeActive(): Promise<void> {
    const s = await clearActiveAndResumeNext()
    activeFlowId.value = s.activeFlowId
    stack.value = [...s.stack]
  }

  /** 将栈中某流程提为当前；原当前若有则压入栈底顺序由现有 stack 决定 */
  async function resumeFromStack(flowId: string): Promise<void> {
    const cur = await getFocusSession()
    const without = cur.stack.filter((id) => id !== flowId)
    let nextStack = without
    if (cur.activeFlowId && cur.activeFlowId !== flowId) {
      nextStack = [...without, cur.activeFlowId]
    }
    const s = await setFocusSession({ activeFlowId: flowId, stack: nextStack })
    activeFlowId.value = s.activeFlowId
    stack.value = [...s.stack]
  }

  return {
    activeFlowId,
    stack,
    hydrated,
    hydrate,
    setActive,
    startOrSwitchTo,
    suspend,
    completeActive,
    resumeFromStack,
  }
})
