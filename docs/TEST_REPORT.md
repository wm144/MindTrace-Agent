# 测试报告（T01–T04）

## 1. 环境与命令

| 项目 | 实际值 |
|---|---|
| 运行环境 | Linux（云主机），Node.js v22.23.4，npm 10.9.9 |
| 浏览器 | Chromium（Playwright 驱动，1440×1000，deviceScaleFactor=2） |
| 类型检查 | `npm --prefix frontend run typecheck` → 退出码 0，无错误 |
| 构建 | `npm --prefix frontend run build` → 19 modules，`✓ built in 1.58s` |
| 测试 | `npm --prefix frontend test` → `Test Files 3 passed (3)`，`Tests 21 passed (21)`，耗时 3.81s |
| 日志 | `docs/evidence/typecheck.log`、`build.log`、`test.log` |

## 2. 用例结果

| 编号 | 输入 / 条件 | 期望结果 | 实际结果 | 是否通过 | 证据 |
|---|---|---|---|---|---|
| T01 | 正常回答：“这是过拟合…我会加正则化，并用同一验证集比较…” | 命中 R-OVERFIT/R-ACTION，返回 ≥1 条带出处引用，4 步工具日志齐全，复核状态为 pending | 命中 R-OVERFIT、R-GAP、R-ACTION、R-METRIC；引用 K-OVERFIT-01、K-GAP-01；4 步日志全为 ok；`review.status=pending` | 通过 | E02、E03、`evidence-export.json` 第 2 条 |
| T02 | 知识检索工具抛 `KB_OFFLINE`；另测知识库无匹配 | 明确报错、中止，不产生虚假引用；未命中时 `citations=[]` 并提示需复核 | 抛出“知识检索失败（KB_OFFLINE），本次未生成反馈与引用”，日志 `status=error`；未命中记录 `knowledgeMiss=true`、`citations=[]` | 通过 | E05、`test.log` |
| T03 | 空字符串 / 3 字回答 / 1201 字回答 / 无规则命中文本 | 空与过短给可读提示；过长拒绝；无命中仍给引导且不评级 | 分别提示“请先填写回答”“回答过短…（8 字以上）”“回答过长（超过 1200 字）”；无命中记录 `ruleIds=[]`、`review.status=pending` | 通过 | E04、`test.log` |
| T04 | v1 旧记录、损坏 JSON、复核写回、证据包统计 | 旧记录补全字段；坏数据不阻塞页面；复核状态持久化；统计与记录数一致 | `mode=rule_baseline_v1`、`schemaVersion=2`、`review.status=pending`；坏 JSON 返回空列表并提示“解析失败”；复核后重载仍为 `needs_revision`；包内 `count=2/approved=1/pending=1` | 通过 | `evidence-export.json`、`test.log` |

## 3. 单元测试清单（21 条）

| 文件 | 用例数 | 覆盖内容 |
|---|---|---|
| `src/adapters/learning.test.ts` | 9 | T01 正常链路与可复现性、T02 工具失败与知识未命中、T03 空/短/长/无命中、T04 字段完整性 |
| `src/adapters/rules.test.ts` | 4 | 三维度覆盖、命中片段、只观察差距不误判、规则库无评级字段 |
| `src/adapters/store.test.ts` | 8 | 保存/读回顺序、v1 迁移、损坏数据、非法记录过滤、复核持久化、证据包统计、清空双键、工具参数错误日志 |

## 4. 性能与成功率（仅如实记录已测量项）

| 指标 | 实测 | 说明 |
|---|---|---|
| 单元测试通过率 | 21/21 = 100% | `vitest run`，单次运行 |
| T01–T04 场景通过率 | 4/4 = 100% | 每项 1–3 条断言组 |
| 工具调用成功率 | 8/8 记录为 ok 或 empty，0 次 error | 来自 `evidence-export.json` 的 2 条记录、8 步日志 |
| 单次请求工具耗时 | 4 步合计 0–2 ms（平均 0.25 ms/步，最大 2 ms） | 本地同步计算，含 1 ms 舍入；不代表端到端时延 |
| 端到端交互 | 提交到反馈渲染 < 1 s（人工观察） | 未做压力测试，不作为性能结论 |

## 5. 未覆盖与不足

- 没有真实学生回答集，**未计算规则准确率/召回率**；只验证了规则在样例上的行为。
- 只在一个浏览器、一种视口下验证；未做 Safari/Firefox 与真机兼容测试。
- 未做并发、长时运行、存储上限填满等压力场景。
- 上述不足不影响“功能可运行、证据可追溯”的结论，但不能据此宣称“系统可靠”或“显著提升学习效果”。
