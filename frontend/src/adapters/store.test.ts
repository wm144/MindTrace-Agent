import { beforeEach, describe, expect, it } from 'vitest'
import {
  analyse,
  buildEvidenceBundle,
  clearEvidence,
  LEGACY_KEY,
  loadEvidence,
  normaliseRecord,
  reviewEvidence,
  saveEvidence,
  STORE_KEY,
} from './learning'
import { Toolbox, toolDefinitions } from './tools'

class MemoryStorage {
  private map = new Map<string, string>()
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value)
  }
  removeItem(key: string): void {
    this.map.delete(key)
  }
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', { value: new MemoryStorage(), configurable: true })
})

describe('证据存储与兼容', () => {
  it('保存后可读回，且按时间倒序排列', () => {
    const first = analyse('A', '这是过拟合，我会加正则化并比较验证集')
    const second = analyse('B', '训练和验证差距明显，需要交叉验证')
    expect(saveEvidence(first).ok).toBe(true)
    expect(saveEvidence(second).ok).toBe(true)
    const loaded = loadEvidence()
    expect(loaded.warning).toBe('')
    expect(loaded.records[0].id).toBe(second.id)
    expect(loaded.records.length).toBe(2)
  })

  it('v1 旧记录迁移后补全 review 与 schemaVersion', () => {
    const legacy = [
      {
        id: 'old-1',
        student: 'A',
        answer: '这是过拟合',
        feedback: '旧反馈',
        diagnosis: '已识别过拟合概念',
        source: 'current_local_session',
        mode: 'rule_baseline',
        createdAt: '2026-10-01T00:00:00.000Z',
      },
    ]
    localStorage.setItem(LEGACY_KEY, JSON.stringify(legacy))
    const loaded = loadEvidence()
    expect(loaded.records.length).toBe(1)
    expect(loaded.records[0].mode).toBe('rule_baseline_v1')
    expect(loaded.records[0].schemaVersion).toBe(2)
    expect(loaded.records[0].review.status).toBe('pending')
    expect(loaded.records[0].citations).toEqual([])
  })

  it('损坏的本地数据不阻塞页面，并给出提示', () => {
    localStorage.setItem(STORE_KEY, '{not-json')
    const loaded = loadEvidence()
    expect(loaded.records).toEqual([])
    expect(loaded.warning).toContain('解析失败')
  })

  it('非法记录被丢弃，合法记录保留', () => {
    expect(normaliseRecord(null)).toBeNull()
    expect(normaliseRecord({ id: 1 })).toBeNull()
    expect(normaliseRecord({ id: 'x', answer: 'a', feedback: 'b' })?.student).toBe('A')
  })
})

describe('教师复核与证据包', () => {
  it('复核状态与备注可持久化', () => {
    const record = analyse('A', '这是过拟合，我会用正则化并比较验证集')
    saveEvidence(record)
    const updated = reviewEvidence(record.id, 'needs_revision', '请补充验证集的具体划分方式')
    expect(updated[0].review.status).toBe('needs_revision')
    expect(updated[0].review.note).toContain('验证集')
    expect(updated[0].review.reviewedAt).not.toBeNull()
    const reloaded = loadEvidence().records[0]
    expect(reloaded.review.status).toBe('needs_revision')
  })

  it('证据包统计与记录数量一致', () => {
    const a = analyse('A', '这是过拟合，我会加正则化并比较验证集')
    const b = analyse('B', '训练和验证差距明显，可能是数据划分带来的问题')
    saveEvidence(a)
    saveEvidence(b)
    reviewEvidence(a.id, 'approved', '同意', 'teacher(local)')
    const bundle = buildEvidenceBundle(loadEvidence().records)
    expect(bundle.meta.count).toBe(2)
    expect(bundle.meta.approved).toBe(1)
    expect(bundle.meta.pending).toBe(1)
    expect(bundle.meta.schemaVersion).toBe(2)
  })

  it('清空后不残留新旧两套键', () => {
    saveEvidence(analyse('A', '这是过拟合，我会加正则化并比较验证集'))
    localStorage.setItem(LEGACY_KEY, '[]')
    clearEvidence()
    expect(localStorage.getItem(STORE_KEY)).toBeNull()
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull()
    expect(loadEvidence().records).toEqual([])
  })
})

describe('工具调用层', () => {
  it('未知工具与参数类型错误都会留下 error 日志', () => {
    const toolbox = new Toolbox(toolDefinitions(), 'tr-a')
    const unknown = toolbox.invoke('no_such_tool', {})
    expect(unknown.ok).toBe(false)
    const wrongType = toolbox.invoke('classify_misconception', { answer: 123 })
    expect(wrongType.ok).toBe(false)
    expect(toolbox.getTrace().every((step) => step.status === 'error')).toBe(true)
    expect(toolbox.getTrace().length).toBe(2)
  })
})
