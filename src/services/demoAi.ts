import type { GenerateFlowResult, ProposeFlowPlansResult } from '@/types'

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n))
}

/** 模拟网络延迟，让演示更像真实请求 */
export function demoDelay(ms = 450): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

export function demoGenerate(topic: string, min: number, max: number): GenerateFlowResult {
  const lo = Math.min(min, max)
  const hi = Math.max(min, max)
  const target = clamp(5, lo, hi)
  const title = topic.trim() || '未命名主题'
  const steps = Array.from({ length: target }, (_, i) => {
    const k = i + 1
    if (k === 1) return `理清「${title}」的目标与截止时间`
    if (k === 2) return `列出需要的材料 / 工具 / 联系人`
    if (k === 3) return `完成最关键的一件小事（先动起来）`
    if (k === target) return `收尾检查：结果可交付 / 可复盘`
    return `执行第 ${k} 步（演示占位，可随意改写）`
  })
  return {
    steps,
    message: '演示模式：未调用真实 API。关掉「演示模式」并填写 Key 即可接真模型。',
  }
}

export function demoPolish(stepText: string): string {
  const t = stepText.trim()
  if (!t) return t
  return `【演示润色】${t}`
}

function demoPlansForReimbursement(min: number, max: number): ProposeFlowPlansResult {
  const lo = Math.min(min, max)
  const hi = Math.max(min, max)
  const nShort = clamp(5, lo, hi)
  const nMid = clamp(8, lo, hi)
  return {
    message: '演示模式：给出 3 套不同颗粒度的报销流程候选。',
    plans: [
      {
        title: '快速报销（精简）',
        steps: Array.from({ length: nShort }, (_, i) => {
          const k = i + 1
          if (k === 1) return '确认报销政策与截止时间'
          if (k === 2) return '收集发票、行程单、支付凭证'
          if (k === 3) return '在系统提交报销单并上传附件'
          if (k === nShort) return '跟进审批并确认到账'
          return `补充材料 / 沟通第 ${k} 项`
        }),
        reminderSuggestion: { kind: 'weekly' as const, time: '10:00', weekdays: [1, 3] },
      },
      {
        title: '标准差旅报销',
        steps: Array.from({ length: nMid }, (_, i) => {
          const k = i + 1
          const stepsStd = [
            '整理出差行程与费用明细表',
            '核对发票抬头与税号',
            '按科目分类粘贴票据并扫描存档',
            '填写报销系统基础信息',
            '上传电子发票与纸质件照片',
            '提交直属领导预审',
            '根据反馈修改并重新提交',
            '跟进财务审核与付款进度',
          ]
          if (k <= stepsStd.length) return stepsStd[k - 1]!
          if (k === nMid) return '归档报销回单与邮件记录'
          return `补充核对第 ${k} 项费用`
        }),
        reminderSuggestion: { kind: 'daily' as const, time: '09:30' },
      },
      {
        title: '严谨报销（含复核）',
        steps: Array.from({ length: clamp(12, lo, hi) }, (_, i) => {
          const k = i + 1
          if (k === 1) return '阅读公司报销制度与限额条款'
          if (k === 2) return '建立本次报销清单与金额汇总'
          if (k === 3) return '校验每张发票真伪与连号风险'
          if (k === 4) return '检查汇率与币种折算是否正确'
          if (k === 5) return '准备领导签字版申请表扫描件'
          if (k === 6) return '在 OA 发起流程并挂载全部附件'
          if (k === 7) return '与行政确认餐补/交通补贴标准'
          if (k === 8) return '预留 10% 时间处理退回补件'
          if (k === clamp(12, lo, hi)) return '完成后更新个人费用台账'
          return `复核环节 ${k}：对照制度自检`
        }),
        reminderSuggestion: { kind: 'weekly' as const, time: '14:00', weekdays: [5] },
      },
    ],
  }
}

export function demoProposeFlowPlans(topic: string, min: number, max: number): ProposeFlowPlansResult {
  const t = topic.trim().toLowerCase()
  if (t.includes('报销') || t.includes('差旅') || t.includes('发票')) {
    return demoPlansForReimbursement(min, max)
  }
  const lo = Math.min(min, max)
  const hi = Math.max(min, max)
  const title = topic.trim() || '未命名主题'
  const mkSteps = (label: string, count: number) =>
    Array.from({ length: clamp(count, lo, hi) }, (_, i) => {
      const k = i + 1
      if (k === 1) return `【${label}】明确「${title}」目标与验收标准`
      if (k === 2) return `【${label}】列出所需资源与依赖人`
      if (k === clamp(count, lo, hi)) return `【${label}】复盘输出与下次改进点`
      return `【${label}】执行阶段 ${k}（演示占位）`
    })
  return {
    message: '演示模式：3 套通用候选流程。',
    plans: [
      { title: `${title} · 轻量版`, steps: mkSteps('轻量', 4), reminderSuggestion: { kind: 'daily', time: '20:00' } },
      { title: `${title} · 标准版`, steps: mkSteps('标准', 7), reminderSuggestion: { kind: 'weekly', time: '09:00', weekdays: [1, 4] } },
      { title: `${title} · 深度版`, steps: mkSteps('深度', 10), reminderSuggestion: { kind: 'weekly', time: '15:30', weekdays: [6] } },
    ],
  }
}
