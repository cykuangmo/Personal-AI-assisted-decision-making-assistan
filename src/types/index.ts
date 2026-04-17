export interface AppSettingsRow {
  id: number
  /** 为 true 时生成/润色走本地假数据，无需 API Key */
  demoMode: boolean
  aiBaseUrl: string
  aiModel: string
  aiApiKey: string
  persona: string
  stepMin: number
  stepMax: number
}

export interface FlowRecord {
  id: string
  name: string
  keywords: string[]
  steps: string[]
  note: string
  createdAt: number
  updatedAt: number
}

export interface FlowProgressRow {
  flowId: string
  stepIndex: number
}

export interface GenerateFlowResult {
  steps: string[]
  message?: string
}

export type ReminderKind = 'daily' | 'weekly'

/** 本地时区下的 HH:mm，如 09:30 */
export interface ReminderRow {
  id: string
  flowId: string | null
  title: string
  kind: ReminderKind
  timeLocal: string
  /** 0=周日 … 6=周六；仅 weekly 使用 */
  weekdays: number[] | null
  enabled: boolean
  createdAt: number
}

export interface FocusSessionRow {
  id: number
  activeFlowId: string | null
  /** 被挂起的流程 id，自底向上为暂停顺序；恢复时从栈顶取 */
  stack: string[]
}

export interface FlowPlanReminderSuggestion {
  kind: ReminderKind
  time: string
  weekdays?: number[]
}

export interface FlowPlanCandidate {
  title: string
  steps: string[]
  reminderSuggestion?: FlowPlanReminderSuggestion
}

export interface ProposeFlowPlansResult {
  plans: FlowPlanCandidate[]
  message?: string
}
