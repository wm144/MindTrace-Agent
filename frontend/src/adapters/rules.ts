/**
 * 错因分类规则库（确定性、可测试、可追溯）
 * 设计约束：只做“线索标注”，不做自动评级；每条命中记录规则ID与命中片段。
 */

export type RuleCategory = 'concept' | 'evidence' | 'action'

export type RuleDefinition = {
  id: string
  label: string
  category: RuleCategory
  /** 以字符串保存，匹配时按 gi 构造，避免复用正则对象带来的 lastIndex 状态问题 */
  patterns: string[]
  rationale: string
}

export type RuleHit = {
  ruleId: string
  label: string
  category: RuleCategory
  matched: string[]
  rationale: string
}

export type Coverage = {
  concept: boolean
  evidence: boolean
  action: boolean
}

export type Classification = {
  rulesetVersion: string
  hits: RuleHit[]
  coverage: Coverage
  coverageCount: number
}

export const RULESET_VERSION = 'rules-2026.11.1'

export const RULES: RuleDefinition[] = [
  {
    id: 'R-OVERFIT',
    label: '过拟合概念',
    category: 'concept',
    patterns: ['过拟合', '过度拟合', 'overfit', '泛化能力(差|弱|不足)', '记住了训练'],
    rationale: '是否用“模型记住了训练样本、未能泛化”解释训练与验证的差距。',
  },
  {
    id: 'R-GAP',
    label: '训练与验证差距',
    category: 'evidence',
    patterns: ['训练集?', '验证集?', '测试集?', '差距', '不一致', '泛化', '99', '78'],
    rationale: '是否引用了题面给出的训练准确率、验证准确率或二者的差值作为判断依据。',
  },
  {
    id: 'R-ACTION',
    label: '可检验的干预',
    category: 'action',
    patterns: ['正则', '早停', 'early\\s?stop', '交叉验证', '更多数据', '扩充数据', '数据增强', 'augment', 'dropout', '简化模型', '减少参数', '调参'],
    rationale: '是否提出至少一项可执行、可在验证集上比较的改进措施。',
  },
  {
    id: 'R-LEAK',
    label: '数据泄漏排查',
    category: 'concept',
    patterns: ['数据泄漏', '泄漏', 'leak', '重复样本', '划分前', '同一批数据'],
    rationale: '是否考虑训练/验证数据被污染这一替代解释。',
  },
  {
    id: 'R-METRIC',
    label: '指标解读',
    category: 'concept',
    patterns: ['准确率', '类别不平衡', '样本少', '样本量', '混淆矩阵', '召回率'],
    rationale: '是否意识到单一准确率指标本身可能失真。',
  },
]

function collectMatches(text: string, pattern: string): string[] {
  const re = new RegExp(pattern, 'gi')
  const found: string[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const value = m[0].trim()
    if (value && !found.includes(value)) found.push(value)
    if (m.index === re.lastIndex) re.lastIndex += 1
    if (found.length >= 4) break
  }
  return found
}

/** 纯函数：同样输入必然得到同样输出，便于单元测试与复现 */
export function classify(text: string): Classification {
  const hits: RuleHit[] = []
  for (const rule of RULES) {
    const matched: string[] = []
    for (const pattern of rule.patterns) {
      for (const value of collectMatches(text, pattern)) {
        if (!matched.includes(value)) matched.push(value)
      }
    }
    if (matched.length > 0) {
      hits.push({
        ruleId: rule.id,
        label: rule.label,
        category: rule.category,
        matched: matched.slice(0, 4),
        rationale: rule.rationale,
      })
    }
  }
  const coverage: Coverage = {
    concept: hits.some((hit) => hit.category === 'concept'),
    evidence: hits.some((hit) => hit.category === 'evidence'),
    action: hits.some((hit) => hit.category === 'action'),
  }
  const coverageCount = Number(coverage.concept) + Number(coverage.evidence) + Number(coverage.action)
  return { rulesetVersion: RULESET_VERSION, hits, coverage, coverageCount }
}

/** 规则说明表，供教师端展示“依据来源” */
export function ruleCatalog(): RuleDefinition[] {
  return RULES.map((rule) => ({ ...rule, patterns: [...rule.patterns] }))
}
