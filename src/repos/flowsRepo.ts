import { db } from '@/db'
import type { FlowRecord } from '@/types'

export async function listFlows(query?: string): Promise<FlowRecord[]> {
  const all = await db.flows.orderBy('createdAt').reverse().toArray()
  const q = query?.trim().toLowerCase()
  if (!q) return all
  return all.filter(
    (f) =>
      f.name.toLowerCase().includes(q) ||
      f.keywords.some((k) => k.toLowerCase().includes(q)),
  )
}

export async function getFlow(id: string): Promise<FlowRecord | undefined> {
  return db.flows.get(id)
}

export async function upsertFlow(record: FlowRecord): Promise<void> {
  await db.flows.put(record)
}

export async function deleteFlow(id: string): Promise<void> {
  await db.transaction('rw', [db.flows, db.progress, db.reminders, db.focusSession], async () => {
    await db.flows.delete(id)
    await db.progress.delete(id)
    const reminderIds = await db.reminders.where('flowId').equals(id).primaryKeys()
    await db.reminders.bulkDelete(reminderIds as string[])
    const fs = await db.focusSession.get(1)
    if (fs) {
      const stack = fs.stack.filter((fid) => fid !== id)
      const activeFlowId = fs.activeFlowId === id ? null : fs.activeFlowId
      await db.focusSession.put({ id: 1, activeFlowId, stack })
    }
  })
}

export async function getProgress(flowId: string): Promise<number> {
  const row = await db.progress.get(flowId)
  return row?.stepIndex ?? 0
}

export async function setProgress(flowId: string, stepIndex: number): Promise<void> {
  await db.progress.put({ flowId, stepIndex })
}

export async function matchKeyword(keyword: string): Promise<FlowRecord | undefined> {
  const q = keyword.trim().toLowerCase()
  if (!q) return undefined
  const all = await db.flows.toArray()
  return all.find(
    (f) =>
      f.name.toLowerCase().includes(q) ||
      f.keywords.some((k) => k.toLowerCase() === q || k.toLowerCase().includes(q)),
  )
}
