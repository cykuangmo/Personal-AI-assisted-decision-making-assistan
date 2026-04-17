import { db } from '@/db'
import type { FocusSessionRow } from '@/types'

const FOCUS_ID = 1 as const

const DEFAULT_SESSION: FocusSessionRow = {
  id: FOCUS_ID,
  activeFlowId: null,
  stack: [],
}

export async function ensureFocusSession(): Promise<FocusSessionRow> {
  const row = await db.focusSession.get(FOCUS_ID)
  if (row) return row
  await db.focusSession.put({ ...DEFAULT_SESSION })
  return { ...DEFAULT_SESSION }
}

export async function getFocusSession(): Promise<FocusSessionRow> {
  return ensureFocusSession()
}

export async function setFocusSession(patch: Partial<Pick<FocusSessionRow, 'activeFlowId' | 'stack'>>): Promise<FocusSessionRow> {
  const cur = await ensureFocusSession()
  const next: FocusSessionRow = {
    ...cur,
    ...patch,
    id: FOCUS_ID,
    stack: patch.stack !== undefined ? [...patch.stack] : [...cur.stack],
  }
  await db.focusSession.put(next)
  return next
}

/** 挂起当前激活（压栈），用于「有更重要的事」；不自动开始新流程 */
export async function suspendActive(): Promise<FocusSessionRow> {
  const cur = await ensureFocusSession()
  const stack = [...cur.stack]
  if (cur.activeFlowId) stack.push(cur.activeFlowId)
  return setFocusSession({ activeFlowId: null, stack })
}

/** 将当前激活流程挂起并切换到新流程（新流程进度以 DB 为准） */
export async function interruptWithFlow(newFlowId: string): Promise<FocusSessionRow> {
  const cur = await ensureFocusSession()
  const stack = [...cur.stack]
  if (cur.activeFlowId && cur.activeFlowId !== newFlowId) {
    stack.push(cur.activeFlowId)
  }
  return setFocusSession({ activeFlowId: newFlowId, stack })
}

/** 结束当前激活：清空 active，若有挂起则弹出栈顶作为新的 active */
export async function clearActiveAndResumeNext(): Promise<FocusSessionRow> {
  const cur = await ensureFocusSession()
  const stack = [...cur.stack]
  const nextActive = stack.length > 0 ? stack.pop()! : null
  return setFocusSession({ activeFlowId: nextActive, stack })
}

/** 仅设置当前激活流程（不自动压栈；用于从管理页「设为当前」） */
export async function setActiveFlow(flowId: string | null): Promise<FocusSessionRow> {
  return setFocusSession({ activeFlowId: flowId })
}

/** 从栈中移除某流程 id（例如删除流程时） */
export async function removeFlowFromFocus(flowId: string): Promise<FocusSessionRow> {
  const cur = await ensureFocusSession()
  const stack = cur.stack.filter((id) => id !== flowId)
  const activeFlowId = cur.activeFlowId === flowId ? null : cur.activeFlowId
  return setFocusSession({ activeFlowId, stack })
}
