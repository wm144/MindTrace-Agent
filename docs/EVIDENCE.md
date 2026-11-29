# 证据索引（E01–E09）

E01–E07 由本机实际运行 `http://127.0.0.1:5173/` 后，用 Playwright 驱动 Chromium 抓取（2026-11-29，UTC+8）；E08–E09 为 GitHub Pages 线上地址的真实浏览器截图（2026-11-29 19:15，UTC+8）。均未经拼接或修图。原始分辨率见下，页面中姓名、身份均为 `DEMO / SAMPLE`，不含真实学生数据。

| 编号 | 文件 | 场景 | 证明了什么 | 对应测试 |
|---|---|---|---|---|
| E01 | `docs/screenshots/E01-student-empty.png`（2880×2592） | 学生初始页：题面、输入框、空反馈区 | 页面可独立运行，初始状态与数据来源标注正确 | 启动检查 |
| E02 | `docs/screenshots/E02-feedback-citations.png`（2880×3682） | 提交正常回答后的完整页面 | 反馈含规则标签、命中片段、2 条带出处引用、规则版本与来源 | T01 |
| E03 | `docs/screenshots/E03-tool-trace.png`（986×2322） | 展开“工具调用日志” | 4 步工具（校验/分类/检索/合成）的名称、状态、耗时、输出摘要均可核对 | T01 |
| E04 | `docs/screenshots/E04-validation-error.png`（2880×2842） | 提交 3 字回答 | 边界输入被拒绝，提示“回答过短…（8 字以上）”，未写入记录 | T03 |
| E05 | `docs/screenshots/E05-knowledge-miss.png`（986×916） | 提交与规则无关的回答 | 规则未命中、引用为 0、明确提示“不含文献引用，需教师复核” | T02/T03 |
| E06 | `docs/screenshots/E06-teacher-review.png`（2880×2932） | 教师视图：一条“需修改”、一条“已通过”，含备注与复核时间 | 复核动作、备注、状态持久化可见，待复核计数同步更新 | T04 |
| E07 | `docs/evidence/evidence-export.json` | 点击“导出证据包 JSON”的真实下载 | 包内 `count=2、approved=1、needsRevision=1、rulesetVersion=rules-2026.11.1`；每条含 ruleIds、citations、toolTrace、review | T04 |
| E08 | `docs/screenshots/E08-hosted-feedback.jpg`（1800×938） | 公网页面 `https://wm144.github.io/MindTrace-Agent/` 提交正常回答后的反馈区 | 线上构建产物可加载、CSS 生效；规则标签、命中片段、2 条带出处引用与本地运行一致 | 部署检查 |
| E09 | `docs/screenshots/E09-hosted-teacher.jpg`（1800×938） | 公网页面的教师复核视图（2 条待复核记录、备注框、通过/需修改、导出证据包） | 线上教师端功能完整，复核与导出入口可用 | 部署检查 |

## 交叉核对方式

1. 打开 `docs/evidence/evidence-export.json`，`records[1]` 的 `diagnosisBasis.ruleIds` 应为 `["R-OVERFIT","R-GAP","R-ACTION","R-METRIC"]`，与 E02 页面标签一致。
2. `records[1].toolTrace` 为 4 条，`tool` 依次为 `validate_answer`、`classify_misconception`、`search_knowledge`、`compose_feedback`，与 E03 表格一致。
3. `records[0]` 为知识未命中样例：`knowledgeMiss=true`、`citations=[]`，与 E05 一致。
4. 两条记录的 `review.status` 分别为 `needs_revision` 与 `approved`，与 E06 徽标一致。

## 证据边界

- 截图只证明“本机当前版本可运行、界面与记录一致”，不证明教学效果。
- 导出的 JSON 是不含真实身份的演示数据；报告中引用时未改动数值。
- 未保存浏览器控制台日志与网络抓包；本项目无网络请求，故未提供抓包证据。
