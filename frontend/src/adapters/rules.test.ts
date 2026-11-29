import { describe, expect, it } from 'vitest'
import { classify, ruleCatalog, RULESET_VERSION } from './rules'

describe('规则库', () => {
  it('识别概念、证据与行动三个维度', () => {
    const result = classify('这是过拟合，训练 99% 验证 78% 差距明显，我会加正则化并做交叉验证')
    expect(result.coverage).toEqual({ concept: true, evidence: true, action: true })
    expect(result.coverageCount).toBe(3)
    expect(result.rulesetVersion).toBe(RULESET_VERSION)
  })

  it('记录命中片段，便于教师核对依据', () => {
    const result = classify('我认为是过拟合')
    const hit = result.hits.find((item) => item.ruleId === 'R-OVERFIT')
    expect(hit?.matched).toContain('过拟合')
    expect(hit?.rationale.length).toBeGreaterThan(0)
  })

  it('只观察差距时不误判为概念命中', () => {
    const result = classify('训练和验证结果不一样')
    expect(result.coverage.evidence).toBe(true)
    expect(result.coverage.concept).toBe(false)
    expect(result.coverage.action).toBe(false)
  })

  it('规则库不含评级字段，避免自动给学生打分', () => {
    const catalog = ruleCatalog()
    expect(catalog.length).toBeGreaterThanOrEqual(5)
    for (const rule of catalog) {
      expect(Object.keys(rule)).not.toContain('grade')
      expect(Object.keys(rule)).not.toContain('score')
    }
  })
})
