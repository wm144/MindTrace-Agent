/**
 * 工具层：结构化 Tool Schema + 参数校验 + 调用日志
 * 所有工具均在浏览器本地同步执行，不访问网络；调用结果进入证据记录，可被教师复核。
 */
import { classify, RULESET_VERSION, type Classification } from './rules'
import { verifiedEntries, type KnowledgeEntry } from '../data/knowledge'

export type ToolStatus = 'ok' | 'error' | 'empty'

export type ToolTrace = {
  traceId: string
  step: number
  tool: string
  status: ToolStatus
  durationMs: number
  inputSummary: string
  outputSummary: string
  at: string
  error?: string
}

export type ToolParameterType = 'string' | 'number' | 'string[]' | 'object' | 'object[]'

export type ToolParameter = {
  type: ToolParameterType
  required: boolean
  description: string
}

export type ToolDefinition = {
  name: string
  description: string
  parameters: Record<string, ToolParameter>
  returns: string
  onFailure: string
  execute: (args: Record<string, unknown>) => unknown
}

export type ValidationResult = {
  ok: boolean
  length: number
  maxLength: number
  issues: string[]
}

export type FeedbackInput = {
  coverage: { concept: boolean; evidence: boolean; action: boolean }
  ruleIds: string[]
  items: Array<{ claim: string; citation: { authors: string; year: number; title: string } }>
}

export type FeedbackOutput = { feedback: string; nextStep: string; knowledgeMiss: boolean }

export class ToolInvocationError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.name = 'ToolInvocationError'
    this.code = code
  }
}

const MAX_ANSWER_LENGTH = 1200
const MIN_ANSWER_LENGTH = 8

function checkType(value: unknown, type: ToolParameterType): boolean {
  switch (type) {
    case 'string':
      return typeof value === 'string'
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'string[]':
      return Array.isArray(value) && value.every((item) => typeof item === 'string')
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value)
    case 'object[]':
      return Array.isArray(value) && value.every((item) => typeof item === 'object' && item !== null && !Array.isArray(item))
  }
}

function summarise(value: unknown): string {
  let text: string
  try {
    text = typeof value === 'string' ? value : JSON.stringify(value)
  } catch {
    text = String(value)
  }
  return text.length > 120 ? `${text.slice(0, 117)}...` : text
}

/** 与需求文档一致的四个本地工具；工具本身不产生评级，只产出可核对的中间结果。 */
export function toolDefinitions(): ToolDefinition[] {
  return [
    {
      name: 'validate_answer',
      description: '校验学生回答的输入边界（空值、过短、过长），不修改原文。',
      parameters: {
        answer: { type: 'string', required: true, description: '学生提交的原始回答' },
      },
      returns: '{ ok:boolean, length:number, maxLength:number, issues:string[] }',
      onFailure: '抛出 TOOL_INVALID_ARGS；不写入证据记录。',
      execute: (args) => {
        const answer = String(args.answer ?? '')
        const trimmed = answer.trim()
        const issues: string[] = []
        if (trimmed.length === 0) issues.push('EMPTY_ANSWER')
        else if (trimmed.length < MIN_ANSWER_LENGTH) issues.push('TOO_SHORT')
        if (answer.length > MAX_ANSWER_LENGTH) issues.push('TOO_LONG')
        return { ok: issues.length === 0, length: trimmed.length, maxLength: MAX_ANSWER_LENGTH, issues }
      },
    },
    {
      name: 'classify_misconception',
      description: '用固定规则库标注错因线索，返回规则ID、命中片段与覆盖维度。',
      parameters: {
        answer: { type: 'string', required: true, description: '已通过校验的回答文本' },
      },
      returns: '{ rulesetVersion, hits[], coverage, coverageCount }',
      onFailure: '抛出 TOOL_EXEC_ERROR；不降级为编造诊断。',
      execute: (args) => classify(String(args.answer ?? '')),
    },
    {
      name: 'search_knowledge',
      description: '按规则ID检索本地已核验知识条目，返回带出处的引用；未命中时明确返回 miss。',
      parameters: {
        ruleIds: { type: 'string[]', required: true, description: '命中规则ID列表，可为空数组' },
        limit: { type: 'number', required: true, description: '最多返回条目数，1-3' },
      },
      returns: '{ items:KnowledgeEntry[], miss:boolean, reason?:string }',
      onFailure: '抛出 TOOL_INVALID_ARGS；调用方不得伪造引用。',
      execute: (args) => {
        const ruleIds = args.ruleIds as string[]
        const limit = Math.max(1, Math.min(3, Number(args.limit)))
        const items: KnowledgeEntry[] = verifiedEntries()
          .filter((entry) => entry.ruleIds.some((id) => ruleIds.includes(id)))
          .slice(0, limit)
        return items.length === 0
          ? { items, miss: true, reason: 'NO_VERIFIED_MATCH' }
          : { items, miss: false }
      },
    },
    {
      name: 'compose_feedback',
      description: '根据覆盖维度与引用条目拼装反馈，并给出下一步可检验动作。',
      parameters: {
        coverage: { type: 'object', required: true, description: '{ concept, evidence, action }' },
        ruleIds: { type: 'string[]', required: true, description: '命中规则ID列表' },
        items: { type: 'object[]', required: true, description: 'search_knowledge 返回的知识条目数组' },
      },
      returns: '{ feedback:string, nextStep:string, knowledgeMiss:boolean }',
      onFailure: '抛出 TOOL_INVALID_ARGS；不返回空反馈。',
      execute: (args) => {
        const input = args as unknown as FeedbackInput
        const { coverage, ruleIds } = input
        const items = Array.isArray(input.items) ? input.items : []
        const hasOverfit = ruleIds.includes('R-OVERFIT')
        const hasAction = ruleIds.includes('R-ACTION')
        const hasLeak = ruleIds.includes('R-LEAK')

        let feedback: string
        if (hasOverfit && hasAction) {
          feedback = '你指出了过拟合并给出可检验的干预方向。下一步请固定同一验证集，把干预前后的验证准确率并列比较。'
        } else if (hasOverfit) {
          feedback = '你识别出问题性质是过拟合，但还没有提出可检验的干预。建议任选正则化或早停做一次对照实验。'
        } else if (coverage.evidence) {
          feedback = '你注意到了训练与验证的差距，但尚未用“过拟合/泛化”解释。请说明：训练 99%、验证 78% 意味着模型在未见数据上的表现下降。'
        } else {
          feedback = '先把两个数字放在一起看：训练 99%、验证 78%，模型在未见数据上的表现明显下降。请判断这更接近数据问题、模型问题还是指标问题。'
        }
        if (hasLeak) {
          feedback += ' 你还考虑到数据泄漏，这是合理的替代解释；排查时可检查数据划分顺序与重复样本。'
        }

        const titles = items
          .map((item, index) => `${'①②③'[index] ?? '·'}${item.citation.authors}（${item.citation.year}）《${item.citation.title}》`)
          .join('；')
        if (items.length > 0) {
          feedback += ` 参考依据：${titles}。以上为学习参考，不构成对学生的评级。`
        } else {
          feedback += ' 本地知识库未检索到匹配条目，本条反馈仅由规则模板生成，不含文献引用，需教师复核后再使用。'
        }

        const nextStep = !coverage.evidence
          ? '把训练与验证的两次结果写在同一张表里，注明数据划分方式。'
          : !coverage.action
            ? '任选正则化或早停做一次对照实验，记录验证集准确率变化。'
            : '整理干预前后对照表，注明随机种子与验证集来源，提交教师复核。'
        return { feedback, nextStep, knowledgeMiss: items.length === 0 }
      },
    },
  ]
}

export class Toolbox {
  private readonly definitions = new Map<string, ToolDefinition>()
  private readonly trace: ToolTrace[] = []
  private step = 0
  readonly traceId: string

  constructor(definitions: ToolDefinition[], traceId: string) {
    for (const definition of definitions) this.definitions.set(definition.name, definition)
    this.traceId = traceId
  }

  list(): ToolDefinition[] {
    return [...this.definitions.values()]
  }

  getTrace(): ToolTrace[] {
    return [...this.trace]
  }

  /** 统一的调用入口：校验参数 → 执行 → 记录日志（含失败与未命中） */
  invoke<T = unknown>(name: string, args: Record<string, unknown>): { ok: true; value: T } | { ok: false; error: string; code: string } {
    const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const definition = this.definitions.get(name)
    const finish = (status: ToolStatus, outputSummary: string, error?: string) => {
      const endedAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
      this.step += 1
      this.trace.push({
        traceId: this.traceId,
        step: this.step,
        tool: name,
        status,
        durationMs: Math.max(0, Math.round(endedAt - startedAt)),
        inputSummary: summarise(args),
        outputSummary,
        at: new Date().toISOString(),
        ...(error ? { error } : {}),
      })
    }

    if (!definition) {
      const message = `未知工具：${name}`
      finish('error', '未执行', message)
      return { ok: false, code: 'TOOL_NOT_FOUND', error: message }
    }

    for (const [key, spec] of Object.entries(definition.parameters)) {
      const value = args[key]
      if (value === undefined) {
        if (spec.required) {
          const message = `参数缺失：${key}`
          finish('error', '参数校验失败', message)
          return { ok: false, code: 'TOOL_INVALID_ARGS', error: message }
        }
        continue
      }
      if (!checkType(value, spec.type)) {
        const message = `参数类型错误：${key} 需要 ${spec.type}`
        finish('error', '参数校验失败', message)
        return { ok: false, code: 'TOOL_INVALID_ARGS', error: message }
      }
    }

    try {
      const value = definition.execute(args) as T & { miss?: boolean }
      const status: ToolStatus = value && typeof value === 'object' && (value as { miss?: boolean }).miss === true ? 'empty' : 'ok'
      finish(status, summarise(value))
      return { ok: true, value }
    } catch (error) {
      const message = (error as Error).message || '工具执行失败'
      finish('error', '执行失败', message)
      return { ok: false, code: 'TOOL_EXEC_ERROR', error: message }
    }
  }
}

export function createToolbox(traceId: string): Toolbox {
  return new Toolbox(toolDefinitions(), traceId)
}

export { RULESET_VERSION }
export type { Classification }
