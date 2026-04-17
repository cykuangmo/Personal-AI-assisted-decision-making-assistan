import { db } from '@/db'
import type { ReminderKind, ReminderRow } from '@/types'

export async function listReminders(): Promise<ReminderRow[]> {
  return db.reminders.orderBy('createdAt').reverse().toArray()
}

export async function getReminder(id: string): Promise<ReminderRow | undefined> {
  return db.reminders.get(id)
}

export async function upsertReminder(row: ReminderRow): Promise<void> {
  await db.reminders.put(row)
}

export async function deleteReminder(id: string): Promise<void> {
  await db.reminders.delete(id)
}

export async function deleteRemindersForFlow(flowId: string): Promise<void> {
  const ids = await db.reminders.where('flowId').equals(flowId).primaryKeys()
  await db.reminders.bulkDelete(ids as string[])
}

export function createReminderDraft(input: {
  flowId: string | null
  title: string
  kind: ReminderKind
  timeLocal: string
  weekdays: number[] | null
  enabled?: boolean
}): ReminderRow {
  return {
    id: crypto.randomUUID(),
    flowId: input.flowId,
    title: input.title.trim() || '提醒',
    kind: input.kind,
    timeLocal: input.timeLocal,
    weekdays: input.weekdays,
    enabled: input.enabled ?? true,
    createdAt: Date.now(),
  }
}
