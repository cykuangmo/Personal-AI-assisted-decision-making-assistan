import type { AppSettingsRow, GenerateFlowResult, ProposeFlowPlansResult } from '@/types'
import { demoDelay, demoGenerate, demoPolish, demoProposeFlowPlans } from '@/services/demoAi'

export type GenerateResult = GenerateFlowResult

function joinUrl(base: string, path: string): string {
  const b = base.replace(/\/+$/, '')
  const p = path.startsWith('/') ? path : `/${path}`
  return `${b}${p}`
}

function stripCodeFence(text: string): string {
  const t = text.trim()
  const m = t.match(/^```(?:json)?\s*([\s\S]*?)```$/i)
  return m ? m[1].trim() : t
}

function parseGenerateJson(raw: string): GenerateFlowResult {
  const cleaned = stripCodeFence(raw)
  const data = JSON.parse(cleaned) as unknown
  if (!data || typeof data !== 'object') throw new Error('模型返回格式异常')
  const obj = data as Record<string, unknown>
  const steps = obj.steps
  if (!Array.isArray(steps) || !steps.every((s) => typeof s === 'string'))
    throw new Error('JSON 中缺少 steps 字符串数组')
  const message = obj.message
  return {
    steps: steps.map((s) => String(s).trim()).filter(Boolean),
    message: typeof message === 'string' ? message : undefined,
  }
}

function parseProposePlansJson(raw: string): ProposeFlowPlansResult {
  const cleaned = stripCodeFence(raw)
  const data = JSON.parse(cleaned) as unknown
  if (!data || typeof data !== 'object') throw new Error('模型返回格式异常')
  const obj = data as Record<string, unknown>
  const plansRaw = obj.plans
  if (!Array.isArray(plansRaw) || plansRaw.length < 2) throw new Error('JSON 中 plans 至少 2 条候选')
  const plans = plansRaw.map((p, idx) => {
    if (!p || typeof p !== 'object') throw new Error(`候选 ${idx + 1} 格式异常`)
    const rec = p as Record<string, unknown>
    const title = rec.title
    const steps = rec.steps
    if (typeof title !== 'string' || !title.trim()) throw new Error(`候选 ${idx + 1} 缺少 title`)
    if (!Array.isArray(steps) || !steps.every((s) => typeof s === 'string'))
      throw new Error(`候选 ${idx + 1} 的 steps 须为字符串数组`)
    const stepList = steps.map((s) => String(s).trim()).filter(Boolean)
    const rs = rec.reminderSuggestion
    let reminderSuggestion: ProposeFlowPlansResult['plans'][0]['reminderSuggestion']
    if (rs != null) {
      if (typeof rs !== 'object') throw new Error(`候选 ${idx + 1} reminderSuggestion 格式异常`)
      const r = rs as Record<string, unknown>
      const kind = r.kind
      const time = r.time
      if (kind !== 'daily' && kind !== 'weekly') throw new Error(`候选 ${idx + 1} reminder kind 须为 daily/weekly`)
      if (typeof time !== 'string' || !/^\d{1,2}:\d{2}$/.test(time)) throw new Error(`候选 ${idx + 1} reminder time 须为 HH:mm`)
      const wd = r.weekdays
      reminderSuggestion = {
        kind,
        time,
        weekdays: Array.isArray(wd) ? wd.map((n) => Number(n)).filter((n) => n >= 0 && n <= 6) : undefined,
      }
    }
    return { title: title.trim(), steps: stepList, reminderSuggestion }
  })
  const message = obj.message
  return {
    plans,
    message: typeof message === 'string' ? message : undefined,
  }
}

function buildProposePlansRules(min: number, max: number): string {
  return [
    '用户会模糊描述想做的事，你要给出 2~4 套可执行的流程候选，颗粒度或侧重点不同。',
    `每套候选的 steps 数量必须在 ${min} 到 ${max} 之间（含边界）。`,
    '每一步是一句简短、可执行的动作描述，不要编号前缀。',
    'reminderSuggestion 可选：给用户默认提醒建议；kind 为 daily 或 weekly；time 为 HH:mm（24h）；weekly 时可给 weekdays 数组，元素 0-6 表示周日到周六。',
    '只输出一个 JSON 对象，不要 Markdown。结构：',
    '{"plans": { "title": string, "steps": string[], "reminderSuggestion"?: { "kind": "daily"|"weekly", "time": string, "weekdays"?: number[] } }[], "message"?: string }',
    'message 可选：一句给用户的话，风格遵循「人设」。',
  ].join('\n')
}

function buildSystemRules(min: number, max: number): string {
  return [
    '你是流程拆解助手。用户会给你一个主题，你要输出可执行的步骤列表。',
    `步骤数量必须在 ${min} 到 ${max} 之间（含边界）。`,
    '每一步是一句简短、可执行的动作描述，不要编号前缀（前端会显示序号）。',
    '只输出一个 JSON 对象，不要 Markdown，不要解释。JSON 结构：',
    '{"steps": string[], "message"?: string}',
    'message 可选：一句给用户的话，风格遵循下面「人设」。',
  ].join('\n')
}

export async function chatComplete(
  settings: Pick<AppSettingsRow, 'aiBaseUrl' | 'aiModel' | 'aiApiKey'>,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
): Promise<string> {
  const url = joinUrl(settings.aiBaseUrl, '/chat/completions')
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.aiApiKey}`,
    },
    body: JSON.stringify({
      model: settings.aiModel,
      messages,
      temperature: 0.6,
    }),
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`API ${res.status}: ${errText.slice(0, 400)}`)
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const content = data.choices?.[0]?.message?.content
  if (!content) throw new Error('模型未返回内容')
  return content
}

export async function proposeFlowPlans(
  settings: AppSettingsRow,
  userText: string,
): Promise<ProposeFlowPlansResult> {
  const min = Math.min(settings.stepMin, settings.stepMax)
  const max = Math.max(settings.stepMin, settings.stepMax)
  if (settings.demoMode) {
    await demoDelay(480)
    return demoProposeFlowPlans(userText, min, max)
  }
  if (!settings.aiApiKey?.trim()) {
    throw new Error('未填写 API Key：请填写 Key 或开启「演示模式」')
  }
  const system = [buildProposePlansRules(min, max), '', '【人设与语气】', settings.persona || '友好简洁。'].join('\n')
  const user = `用户描述如下，请输出多套流程候选：\n${userText}`
  const raw = await chatComplete(settings, [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ])
  const parsed = parseProposePlansJson(raw)
  for (let i = 0; i < parsed.plans.length; i++) {
    const n = parsed.plans[i]!.steps.length
    if (n < min || n > max) {
      throw new Error(`候选「${parsed.plans[i]!.title}」步骤数为 ${n}，应在 ${min}-${max} 之间`)
    }
  }
  return parsed
}

export async function generateFlow(
  settings: AppSettingsRow,
  topic: string,
): Promise<GenerateResult> {
  const min = Math.min(settings.stepMin, settings.stepMax)
  const max = Math.max(settings.stepMin, settings.stepMax)
  if (settings.demoMode) {
    await demoDelay(420)
    return demoGenerate(topic, min, max)
  }
  if (!settings.aiApiKey?.trim()) {
    throw new Error('未填写 API Key：请填写 Key 或开启「演示模式」')
  }
  const system = [buildSystemRules(min, max), '', '【人设与语气】', settings.persona || '友好简洁。'].join(
    '\n',
  )
  const user = `请为主题生成流程步骤：${topic}`
  const raw = await chatComplete(settings, [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ])
  const parsed = parseGenerateJson(raw)
  if (parsed.steps.length < min || parsed.steps.length > max) {
    throw new Error(`步骤数应在 ${min}-${max} 之间，当前为 ${parsed.steps.length}，请重试或调整人设。`)
  }
  return parsed
}

export async function polishStep(settings: AppSettingsRow, stepText: string): Promise<string> {
  if (settings.demoMode) {
    await demoDelay(280)
    return demoPolish(stepText)
  }
  if (!settings.aiApiKey?.trim()) {
    throw new Error('未填写 API Key：请填写 Key 或开启「演示模式」')
  }
  const system = [
    '你是步骤润色助手。只输出润色后的一句话，不要引号，不要 JSON。',
    '【人设】',
    settings.persona || '友好简洁。',
  ].join('\n')
  const raw = await chatComplete(settings, [
    { role: 'system', content: system },
    { role: 'user', content: `请润色这条步骤：${stepText}` },
  ])
  return raw.trim().replace(/^["「]|["」]$/g, '')
}
