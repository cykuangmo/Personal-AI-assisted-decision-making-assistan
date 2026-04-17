import { onMounted, onUnmounted, ref } from 'vue'
import type { ReminderRow } from '@/types'
import { listReminders } from '@/repos/remindersRepo'

const LS_KEY = 'flow-assistant-reminder-fired'

function readFired(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return {}
    const o = JSON.parse(raw) as unknown
    return o && typeof o === 'object' ? (o as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function writeFired(map: Record<string, string>) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function parseHm(s: string): { h: number; m: number } | null {
  const m = s.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const mi = Number(m[2])
  if (h < 0 || h > 23 || mi < 0 || mi > 59) return null
  return { h, m: mi }
}

function matchesReminder(r: ReminderRow, now: Date): boolean {
  if (!r.enabled) return false
  const hm = parseHm(r.timeLocal)
  if (!hm) return false
  if (now.getHours() !== hm.h || now.getMinutes() !== hm.m) return false
  const dow = now.getDay()
  if (r.kind === 'daily') return true
  const wd = r.weekdays?.length ? r.weekdays : [1, 2, 3, 4, 5]
  return wd.includes(dow)
}

export type ReminderToastPayload = { title: string; body: string; reminderId: string }

export function useReminderScheduler(onFire: (p: ReminderToastPayload) => void) {
  const enabled = ref(true)
  let timer: ReturnType<typeof setInterval> | null = null

  async function tick() {
    if (!enabled.value) return
    const now = new Date()
    const list = await listReminders()
    const fired = readFired()
    const day = todayKey()
    for (const r of list) {
      if (!matchesReminder(r, now)) continue
      const key = `${r.id}:${day}`
      if (fired[key]) continue
      fired[key] = '1'
      writeFired(fired)
      onFire({
        reminderId: r.id,
        title: r.title,
        body: r.flowId ? '可去桌宠或流程库开始执行关联流程。' : '查看管理后台提醒列表。',
      })
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(r.title, { body: '到点提醒（应用需保持打开）' })
        } catch {
          /* ignore */
        }
      }
    }
  }

  onMounted(() => {
    void tick()
    timer = setInterval(() => void tick(), 15_000)
  })

  onUnmounted(() => {
    if (timer) clearInterval(timer)
    timer = null
  })

  async function requestNotifyPermission(): Promise<NotificationPermission | 'unsupported'> {
    if (typeof Notification === 'undefined') return 'unsupported'
    if (Notification.permission === 'granted') return 'granted'
    if (Notification.permission === 'denied') return 'denied'
    return Notification.requestPermission()
  }

  return { enabled, requestNotifyPermission }
}
