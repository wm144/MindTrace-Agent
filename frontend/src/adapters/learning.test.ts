import { describe, expect, it } from 'vitest'
import { analyse, prompt } from './learning'
import { Toolbox, toolDefinitions } from './tools'

describe('T01 正常输入：回答→规则依据→引用→工具日志', () => {
  it('给出带规则ID、引用与完整调用日志的记录', () => {
    const record = analyse('A', '这是过拟合，我会加正则化并用验证集比较干预前后的表现')
    expect(record.mode).toBe('rule_baseline_v2')
    expect(record.source).toBe('current_local_session')
    expect(record.diagnosisBasis.ruleIds).toContain('R-OVERFIT')
    expect(record.diagnosisBasis.ruleIds).toContain('R-ACTION')
    expect(record.citations.length).toBeGreaterThan(0)
    expect(record.citations[0].citation.authors.length).toBeGreaterThan(0)
    expect(record.toolTrace.map((step) => step.tool)).toEqual([
      'validate_answer',
      'classify_misconception',
      'search_knowledge',
      'compose_feedback',
    ])
    expect(record.toolTrace.every((step) => step.status === 'ok' || step.status === 'empty')).toBe(true)
    expect(record.review.status).toBe('pending')
    expect(record.feedback).toContain('不构成对学生的评级')
    expect(prompt).toContain('99%')
  })

  it('同样的输入得到同样的规则与引用，便于复现', () => {
    const a = analyse('B', '训练准确率 99%，验证 78%，说明存在差距，我会用早停验证')
    const b = analyse('B', '训练准确率 99%，验证 78%，说明存在差距，我会用早停验证')
    expect(a.diagnosisBasis.ruleIds).toEqual(b.diagnosisBasis.ruleIds)
    expect(a.citations.map((item) => item.id)).toEqual(b.citations.map((item) => item.id))
  })
})

describe('T02 工具不可用：明确报错、不产生虚假结果', () => {
  it('知识检索失败时中止并抛出可读错误，不返回引用', () => {
    const definitions = toolDefinitions().map((definition) =>
      definition.name === 'search_knowledge'
        ? {
            ...definition,
            execute: () => {
              throw new Error('KB_OFFLINE')
            },
          }
        : definition,
    )
    const toolbox = new Toolbox(definitions, 'tr-failure')
    expect(() => analyse('A', '这是过拟合，我会用正则化改进', toolbox)).toThrow(/知识检索失败/)
    const failed = toolbox.getTrace().find((step) => step.tool === 'search_knowledge')
    expect(failed?.status).toBe('error')
    expect(failed?.error).toContain('KB_OFFLINE')
  })

  it('未命中知识库时给出明确降级说明并清空引用', () => {
    const record = analyse('B', '我不太确定，可能是数据有问题')
    expect(record.knowledgeMiss).toBe(true)
    expect(record.citations).toEqual([])
    expect(record.feedback).toContain('未检索到匹配条目')
    expect(record.feedback).toContain('需教师复核')
    expect(record.toolTrace.some((step) => step.status === 'empty')).toBe(true)
  })
})

describe('T03 边界输入：空值、过短、过长、无意义文本', () => {
  it('拒绝空回答', () => {
    expect(() => analyse('A', ' ')).toThrow('请先填写回答')
  })

  it('拒绝过短回答', () => {
    expect(() => analyse('A', '不知道')).toThrow(/回答过短/)
  })

  it('拒绝超长回答', () => {
    expect(() => analyse('A', '过拟合'.repeat(500))).toThrow(/回答过长/)
  })

  it('无规则命中的文本仍然给出引导，不评级', () => {
    const record = analyse('A', '我觉得这个模型有点奇怪，但是说不清楚原因')
    expect(record.diagnosisBasis.ruleIds.length).toBe(0)
    expect(record.review.status).toBe('pending')
    expect(record.feedback.length).toBeGreaterThan(10)
  })
})

describe('T04 回归：新记录字段齐全，旧结构仍可识别', () => {
  it('v2 记录保留报告所需的全部证据字段', () => {
    const record = analyse('A', '这是过拟合，我会正则化并检查验证集')
    for (const key of ['id', 'student', 'answer', 'feedback', 'diagnosis', 'diagnosisBasis', 'citations', 'toolTrace', 'review'] as const) {
      expect(record).toHaveProperty(key)
    }
    expect(record.schemaVersion).toBe(2)
  })
})
