/**
 * 学习证据适配层：输入校验 → 规则标注 → 知识检索 → 反馈合成 → 证据记录
 * 只做诊断线索与学习建议，不做自动评级；所有结果可在教师端复核。
 */
import { createToolbox, ToolInvocationError, type ToolTrace, type FeedbackOutput, type ValidationResult, type Classification } from './tools'
import type { KnowledgeEntry } from '../data/knowledge'

export type StudentId = 'A' | 'B'

export type ReviewStatus = 'pending' | 'approved' | 'needs_revision'

export type ReviewRecord = {
  status: ReviewStatus
  note: string
  reviewer: string
  reviewedAt: string | null
}

export type EvidenceCitation = {
  id: string
  claim: string
  citation: KnowledgeEntry['citation']
  verification: KnowledgeEntry['verification']
}

export type EvidenceRecord = {
  id: string
  student: StudentId
  answer: string
  feedback: string
  diagnosis: string
  diagnosisBasis: {
    rulesetVersion: string
    ruleIds: string[]
    coverage: { concept: boolean; evidence: boolean; action: boolean }
    matched: string[]
  }
  citations: EvidenceCitation[]
  toolTrace: ToolTrace[]
  nextStep: string
  knowledgeMiss: boolean
  source: 'current_local_session'
  mode: 'rule_baseline_v2' | 'rule_baseline_v1'
  schemaVersion: 2
  createdAt: string
  review: ReviewRecord
}

export const prompt = '猫狗分类模型训练准确率 99%，验证准确率 78%。你认为发生了什么？如何确认并改进？'
export const STORE_KEY = 'mindtrace-demo-evidence-v2'
export const LEGACY_KEY = 'mindtrace-demo-evidence-v1'

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
}

function emptyReview(): ReviewRecord {
  return { status: 'pending', note: '', reviewer: 'teacher(local)', reviewedAt: null }
}

/**
 * 主流程。任何一步工具失败都会明确抛出并中止，绝不返回“看起来成功”的空结果。
 */
export function analyse(student: StudentId, answer: string, toolbox = createToolbox(newId('tr'))): EvidenceRecord {
  const validation = toolbox.invoke<ValidationResult>('validate_answer', { answer })
  if (!validation.ok) throw new ToolInvocationError(validation.code, `输入校验失败：${validation.error}`)
  if (validation.value.issues.includes('EMPTY_ANSWER')) throw new Error('请先填写回答')
  if (validation.value.issues.includes('TOO_SHORT')) throw new Error('回答过短，请至少写一句完整的判断依据（8 字以上）')
  if (validation.value.issues.includes('TOO_LONG')) throw new Error(`回答过长（超过 ${validation.value.maxLength} 字），请精简后再提交`)

  const classification = toolbox.invoke<Classification>('classify_misconception', { answer })
  if (!classification.ok) throw new ToolInvocationError(classification.code, `错因分类失败：${classification.error}`)
  const result = classification.value
  const ruleIds = result.hits.map((hit) => hit.ruleId)

  const retrieval = toolbox.invoke<{ items: KnowledgeEntry[]; miss: boolean }>('search_knowledge', { ruleIds, limit: 2 })
  if (!retrieval.ok) {
    throw new ToolInvocationError(retrieval.code, `知识检索失败（${retrieval.error}），本次未生成反馈与引用`)
  }

  const composition = toolbox.invoke<FeedbackOutput>('compose_feedback', {
    coverage: result.coverage,
    ruleIds,
    items: retrieval.value.items,
  })
  if (!composition.ok) throw new ToolInvocationError(composition.code, `反馈生成失败：${composition.error}`)

  const citations = retrieval.value.items.map((entry) => ({
    id: entry.id,
    claim: entry.claim,
    citation: entry.citation,
    verification: entry.verification,
  }))

  const diagnosis = result.hits.length > 0 ? result.hits.map((hit) => hit.label).join(' / ') : '规则未命中，仅给出引导'
  const matched = result.hits.flatMap((hit) => hit.matched).slice(0, 6)

  return {
    id: newId('ev'),
    student,
    answer: answer.trim(),
    feedback: composition.value.feedback,
    diagnosis,
    diagnosisBasis: { rulesetVersion: result.rulesetVersion, ruleIds, coverage: result.coverage, matched },
    citations,
    toolTrace: toolbox.getTrace(),
    nextStep: composition.value.nextStep,
    knowledgeMiss: composition.value.knowledgeMiss,
    source: 'current_local_session',
    mode: 'rule_baseline_v2',
    schemaVersion: 2,
    createdAt: new Date().toISOString(),
    review: emptyReview(),
  }
}

/* ------------------------------ 本地存储 ------------------------------ */

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function storage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

/** 兼容 v1 旧记录：补全缺失字段并标记，不让旧数据污染新结构 */
export function normaliseRecord(raw: unknown): EvidenceRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Partial<EvidenceRecord> & { student?: StudentId; answer?: string; feedback?: string }
  if (typeof value.id !== 'string' || typeof value.answer !== 'string' || typeof value.feedback !== 'string') return null
  const student: StudentId = value.student === 'B' ? 'B' : 'A'
  return {
    id: value.id,
    student,
    answer: value.answer,
    feedback: value.feedback,
    diagnosis: typeof value.diagnosis === 'string' ? value.diagnosis : '历史记录（无诊断依据）',
    diagnosisBasis:
      value.diagnosisBasis ?? {
        rulesetVersion: 'rules-v1-unknown',
        ruleIds: [],
        coverage: { concept: false, evidence: false, action: false },
        matched: [],
      },
    citations: Array.isArray(value.citations) ? value.citations : [],
    toolTrace: Array.isArray(value.toolTrace) ? value.toolTrace : [],
    nextStep: typeof value.nextStep === 'string' ? value.nextStep : '',
    knowledgeMiss: Boolean(value.knowledgeMiss),
    source: 'current_local_session',
    mode: value.mode === 'rule_baseline_v2' ? 'rule_baseline_v2' : 'rule_baseline_v1',
    schemaVersion: 2,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date(0).toISOString(),
    review: value.review && typeof value.review.status === 'string' ? value.review : emptyReview(),
  }
}

export type LoadResult = { records: EvidenceRecord[]; warning: string }

export function loadEvidence(): LoadResult {
  const store = storage()
  if (!store) return { records: [], warning: '当前环境不支持 localStorage，记录不会持久化' }
  const raw = store.getItem(STORE_KEY) ?? store.getItem(LEGACY_KEY)
  if (!raw) return { records: [], warning: '' }
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return { records: [], warning: '本地记录格式异常，已忽略；可清空后重新提交' }
    const records = parsed.map(normaliseRecord).filter((item): item is EvidenceRecord => item !== null)
    return { records, warning: '' }
  } catch {
    return { records: [], warning: '本地记录解析失败，已忽略损坏数据；可清空后重新提交' }
  }
}

export function saveEvidence(record: EvidenceRecord): { ok: boolean; warning: string } {
  const store = storage()
  if (!store) return { ok: false, warning: '当前环境不支持 localStorage，记录未保存' }
  try {
    const { records } = loadEvidence()
    store.setItem(STORE_KEY, JSON.stringify([record, ...records].slice(0, 100)))
    return { ok: true, warning: '' }
  } catch (error) {
    return { ok: false, warning: `保存失败（${(error as Error).name}），可能存储空间不足` }
  }
}

export function clearEvidence(): void {
  const store = storage()
  if (!store) return
  store.removeItem(STORE_KEY)
  store.removeItem(LEGACY_KEY)
}

/** 教师复核：写入状态与备注，重新落盘；返回更新后的列表 */
export function reviewEvidence(id: string, status: ReviewStatus, note: string, reviewer = 'teacher(local)'): EvidenceRecord[] {
  const { records } = loadEvidence()
  const updated = records.map((record) =>
    record.id === id
      ? { ...record, review: { status, note: note.trim(), reviewer, reviewedAt: new Date().toISOString() } }
      : record,
  )
  const store = storage()
  if (store) store.setItem(STORE_KEY, JSON.stringify(updated))
  return updated
}

export type EvidenceBundle = {
  meta: {
    schemaVersion: 2
    exportedAt: string
    count: number
    pending: number
    approved: number
    needsRevision: number
    rulesetVersion: string
  }
  records: EvidenceRecord[]
}

/** 导出证据包：教师核对、归档或附在报告附录中使用 */
export function buildEvidenceBundle(records: EvidenceRecord[]): EvidenceBundle {
  return {
    meta: {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      count: records.length,
      pending: records.filter((item) => item.review.status === 'pending').length,
      approved: records.filter((item) => item.review.status === 'approved').length,
      needsRevision: records.filter((item) => item.review.status === 'needs_revision').length,
      rulesetVersion: records[0]?.diagnosisBasis.rulesetVersion ?? 'unknown',
    },
    records,
  }
}
