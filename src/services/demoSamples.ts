import { upsertFlow } from '@/repos/flowsRepo'
import type { FlowRecord } from '@/types'

/** 写入两条固定 id 的示例流程（重复点击会覆盖为最新内容） */
export async function importDemoSampleFlows(): Promise<void> {
  const now = Date.now()
  const samples: FlowRecord[] = [
    {
      id: 'demo-expense',
      name: '演示：出差报销',
      keywords: ['报销', '差旅', '报账'],
      steps: [
        '收集交通、住宿、餐饮发票与行程单',
        '在报销系统新建单据并核对金额',
        '上传附件、填写事由与成本中心',
        '提交直属领导审批',
        '审批通过后关注打款进度',
      ],
      note: '演示数据 · 可在流程库里编辑或删除',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-morning',
      name: '演示：出门前清单',
      keywords: ['出门', '上班'],
      steps: ['关窗', '带钥匙与工卡', '倒垃圾', '检查煤气灶', '锁门'],
      note: '',
      createdAt: now,
      updatedAt: now,
    },
  ]
  for (const f of samples) {
    await upsertFlow(f)
  }
}
