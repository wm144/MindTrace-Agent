# 本地知识库与来源

`frontend/src/data/knowledge.ts` 共 6 条知识，全部由 `search_knowledge` 按规则ID检索，最多取 2 条进入反馈。**只有 `verification !== 'not_verified'` 的条目允许被引用**（见 `verifiedEntries()`）。

| ID | 关联规则 | 结论要点 | 出处 | 链接 / 访问日期 | 核验状态 |
|---|---|---|---|---|---|
| K-OVERFIT-01 | R-OVERFIT | 训练误差很低而泛化误差偏高，是过拟合的典型表现 | 周志华《机器学习（第2章 2.1 经验误差与过拟合）》，清华大学出版社，2016 | 纸质教材，无需链接 | 二手来源已核对 |
| K-GAP-01 | R-GAP | 训练/验证差距应在独立验证集上评估，交叉验证可降低单次划分的偶然性 | scikit-learn developers《Cross-validation: evaluating estimator performance》，2024 | https://scikit-learn.org/stable/modules/cross_validation.html ，2026-11-29 | 二手来源已核对 |
| K-REG-01 | R-OVERFIT、R-ACTION | 正则化、早停、简化模型容量可抑制过拟合，效果须在同一验证协议下比较 | Goodfellow, Bengio, Courville《Deep Learning（第7章 Regularization）》，MIT Press，2016 | https://www.deeplearningbook.org ，2026-11-29 | 二手来源已核对 |
| K-AUG-01 | R-ACTION | 数据增强通过变换扩充训练分布，常用于图像任务 | Shorten & Khoshgoftaar《A survey on Image Data Augmentation for Deep Learning》，Journal of Big Data，2019 | https://doi.org/10.1186/s40537-019-0197-0 ，2026-11-29 | 二手来源已核对 |
| K-LEAK-01 | R-LEAK、R-GAP | 数据泄漏会使验证指标虚高，常见于划分前归一化、重复样本、用测试集调参 | scikit-learn developers《Common pitfalls in machine learning》，2024 | https://scikit-learn.org/stable/common_pitfalls.html ，2026-11-29 | 二手来源已核对 |
| K-METRIC-01 | R-METRIC | 类别不平衡时单一准确率可能误导，应结合精确率/召回率 | Saito & Rehmsmeier《The Precision-Recall Plot Is More Informative…》，PLoS ONE，2015 | https://doi.org/10.1371/journal.pone.0118432 ，2026-11-29 | 二手来源已核对 |

## 维护规则

1. **不引用未核验内容**：新增条目默认 `not_verified`，核对作者、年份、标题与出处后才改为 `secondary_source`。
2. **一条知识只写一个可判定结论**：结论必须是教材或官方文档能直接支持的表述，不写“效果最好”这类比较级。
3. **保留访问日期**：在线来源必须记录 `accessed`，便于报告引用与复查。
4. **与规则解耦**：知识条目只通过 `ruleIds` 关联规则，不写死反馈话术；话术在 `compose_feedback` 中生成。
5. **不收录学生数据**：知识库只放公开教学资料，不放任何真实学生回答或成绩。

## 已知不足

- 6 条知识覆盖面有限，只能支撑“过拟合/差距/干预/泄漏/指标”这一小类问题。
- 均为二手来源，未逐条核对原书页码；报告中不使用“已证实”“显著提升”等表述。
- 没有向量检索；条目少时关键词/规则映射足够，条目增多后需要改为 RAG 并保留来源字段。
