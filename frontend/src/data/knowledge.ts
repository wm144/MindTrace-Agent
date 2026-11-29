/**
 * 本地知识库（离线、可追溯）
 * 每条知识都带出处与核验状态；未被核验的条目不进入反馈引用。
 * 维护规则见 docs/KNOWLEDGE_SOURCES.md。
 */

export type Citation = {
  authors: string
  year: number
  title: string
  publisher: string
  url?: string
  accessed?: string
}

export type Verification = 'secondary_source' | 'not_verified'

export type KnowledgeEntry = {
  id: string
  ruleIds: string[]
  claim: string
  elaboration: string
  citation: Citation
  verification: Verification
}

export const KNOWLEDGE_VERSION = 'kb-2026.11.1'

export const KNOWLEDGE: KnowledgeEntry[] = [
  {
    id: 'K-OVERFIT-01',
    ruleIds: ['R-OVERFIT'],
    claim: '过拟合指模型把训练样本自身的特点当成了一般规律，导致训练误差很低而泛化误差偏高。',
    elaboration: '典型现象是训练集指标持续改善，而独立验证集指标在某一轮之后不再改善甚至变差。判断时应同时看两条曲线，而不是只看训练准确率。',
    citation: {
      authors: '周志华',
      year: 2016,
      title: '机器学习（第2章 2.1 经验误差与过拟合）',
      publisher: '清华大学出版社',
    },
    verification: 'secondary_source',
  },
  {
    id: 'K-GAP-01',
    ruleIds: ['R-GAP'],
    claim: '训练集与验证集的指标差距需要在独立划分的验证集上评估，交叉验证可降低单次划分带来的偶然性。',
    elaboration: '把数据划分为训练集与验证集，用训练集拟合、用验证集选择模型与超参数，测试集只在最后使用一次。',
    citation: {
      authors: 'scikit-learn developers',
      year: 2024,
      title: 'Cross-validation: evaluating estimator performance（官方用户指南）',
      publisher: 'scikit-learn 文档',
      url: 'https://scikit-learn.org/stable/modules/cross_validation.html',
      accessed: '2026-11-29',
    },
    verification: 'secondary_source',
  },
  {
    id: 'K-REG-01',
    ruleIds: ['R-OVERFIT', 'R-ACTION'],
    claim: '正则化、早停与简化模型容量是抑制过拟合的常用手段，其效果需要在同一验证协议下比较。',
    elaboration: '例如对权重施加 L2 惩罚、按验证集表现提前停止训练、减少网络宽度或层数。干预前后应使用相同的验证集与评价指标，否则无法判断改善来自何处。',
    citation: {
      authors: 'Goodfellow I., Bengio Y., Courville A.',
      year: 2016,
      title: 'Deep Learning（第7章 Regularization）',
      publisher: 'MIT Press',
      url: 'https://www.deeplearningbook.org',
      accessed: '2026-11-29',
    },
    verification: 'secondary_source',
  },
  {
    id: 'K-AUG-01',
    ruleIds: ['R-ACTION'],
    claim: '数据增强通过扩充训练分布的变换生成新样本，常用于图像任务中缓解过拟合。',
    elaboration: '翻转、裁剪、颜色扰动等变换只作用于训练集；验证集必须保持原始分布，否则评价结果会失真。',
    citation: {
      authors: 'Shorten C., Khoshgoftaar T. M.',
      year: 2019,
      title: 'A survey on Image Data Augmentation for Deep Learning',
      publisher: 'Journal of Big Data, 6:60',
      url: 'https://doi.org/10.1186/s40537-019-0197-0',
      accessed: '2026-11-29',
    },
    verification: 'secondary_source',
  },
  {
    id: 'K-LEAK-01',
    ruleIds: ['R-LEAK', 'R-GAP'],
    claim: '数据泄漏指训练阶段接触到了本应在评估阶段才可见的信息，会使验证指标虚高。',
    elaboration: '常见来源包括：先做全局归一化再划分数据、重复样本跨集合出现、用测试集调参。排查时应检查划分顺序与样本去重。',
    citation: {
      authors: 'scikit-learn developers',
      year: 2024,
      title: 'Common pitfalls in machine learning（官方用户指南）',
      publisher: 'scikit-learn 文档',
      url: 'https://scikit-learn.org/stable/common_pitfalls.html',
      accessed: '2026-11-29',
    },
    verification: 'secondary_source',
  },
  {
    id: 'K-METRIC-01',
    ruleIds: ['R-METRIC'],
    claim: '单一准确率在类别不平衡时可能产生误导，需要结合混淆矩阵、精确率与召回率判断。',
    elaboration: '当正负样本比例悬殊时，全部预测为多数类也能获得较高准确率；此时应报告少数类的召回率与精确率。',
    citation: {
      authors: 'Saito T., Rehmsmeier M.',
      year: 2015,
      title: 'The Precision-Recall Plot Is More Informative than the ROC Plot When Evaluating Binary Classifiers on Imbalanced Datasets',
      publisher: 'PLoS ONE, 10(3): e0118432',
      url: 'https://doi.org/10.1371/journal.pone.0118432',
      accessed: '2026-11-29',
    },
    verification: 'secondary_source',
  },
]

/** 仅返回已核验条目；未核验条目不得用于引用。 */
export function verifiedEntries(): KnowledgeEntry[] {
  return KNOWLEDGE.filter((entry) => entry.verification !== 'not_verified')
}
