import Dexie, { type Table } from 'dexie'
import type {
  AppSettingsRow,
  FlowProgressRow,
  FlowRecord,
  FocusSessionRow,
  ReminderRow,
} from '@/types'

export class FlowAssistantDB extends Dexie {
  settings!: Table<AppSettingsRow, number>
  flows!: Table<FlowRecord, string>
  progress!: Table<FlowProgressRow, string>
  reminders!: Table<ReminderRow, string>
  focusSession!: Table<FocusSessionRow, number>

  constructor() {
    super('flow-assistant-v1')
    this.version(1).stores({
      settings: 'id',
      flows: 'id, name, createdAt',
      progress: 'flowId',
    })
    this.version(2)
      .stores({
        settings: 'id',
        flows: 'id, name, createdAt',
        progress: 'flowId',
        reminders: 'id, enabled, flowId, createdAt',
        focusSession: 'id',
      })
      .upgrade(async (trans) => {
        const fs = trans.table('focusSession') as Dexie.Table<FocusSessionRow, number>
        if ((await fs.count()) === 0) {
          await fs.add({ id: 1, activeFlowId: null, stack: [] })
        }
      })
  }
}

export const db = new FlowAssistantDB()

const DEFAULT_SETTINGS: AppSettingsRow = {
  id: 1,
  demoMode: true,
  aiBaseUrl: 'https://api.openai.com/v1',
  aiModel: 'gpt-4o-mini',
  aiApiKey: '',
  persona:
    '你说话俏皮、爱用轻松的比喻，像朋友一样打气，但不要啰嗦；回答里除 JSON 外不要输出多余段落。',
  stepMin: 3,
  stepMax: 20,
}

function mergeSettings(row: Partial<AppSettingsRow> | undefined): AppSettingsRow {
  return { ...DEFAULT_SETTINGS, ...row, id: 1 }
}

export async function ensureSettings(): Promise<AppSettingsRow> {
  const row = await db.settings.get(1)
  if (row) return mergeSettings(row)
  await db.settings.put(mergeSettings(undefined))
  return mergeSettings(undefined)
}

export async function saveSettings(patch: Partial<Omit<AppSettingsRow, 'id'>>): Promise<void> {
  const cur = await ensureSettings()
  await db.settings.put({ ...cur, ...patch, id: 1 })
}
