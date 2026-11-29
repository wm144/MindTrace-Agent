# 智能体辅助开发记录

本文件对应课程设计报告“附录B”。记录的是本次改造中真实发生的操作：向编程智能体提出的要求、它实际改了哪些文件、跑了哪些命令，以及人工核验后做了什么调整。

## 记录 1｜仓库审计与首次运行

- **向 Agent 提出的要求**：读懂压缩包内仓库结构，确认它现在能做什么、缺什么；在本地装依赖并跑起来，给出启动方式与端口。
- **Agent 实际操作**：解压并列出 28 个文件；阅读 `README.md`、`AGENTS.md`、`docs/*.md`、`App.vue`、`learning.ts`；执行 `npm --prefix frontend install`（81 个包，9 s）；`npm --prefix frontend run dev`，`curl` 返回 200；用 Chromium 打开页面确认初始状态，截图 E01。
- **人工核验及调整**：确认原仓库只有关键词规则与 localStorage，无工具层、无引用、无教师复核；据此把改造范围收敛为“规则可追溯 + 工具日志 + 知识引用 + 复核”，不引入大模型与后端。

## 记录 2｜规则、工具与知识层改造

- **向 Agent 提出的要求**：把“错因分类”做成可测试的规则库；每个诊断都要能说出依据；工具调用要留日志；没有依据时不许编造引用。
- **Agent 实际操作**：新增 `frontend/src/adapters/rules.ts`（5 条规则、规则ID/命中片段/理由）、`tools.ts`（4 个工具、Schema、参数校验、`ToolTrace`）、`frontend/src/data/knowledge.ts`（6 条带出处知识）；重写 `learning.ts` 为四步流水线，新增 `reviewEvidence`、`buildEvidenceBundle`、旧数据兼容；改写 `App.vue` 展示规则标签、引用、工具日志与教师复核；补充 21 条测试。
- **人工核验及调整**：首次 `npm test` 有 9 条失败，定位为 `compose_feedback` 的 `items` 参数被声明为 `object`、传入数组被校验拒绝；改为 `object[]` 后 21/21 通过。另核对 6 条知识的作者、年份与链接，确认均为可访问的教材/官方文档或 DOI。

## 记录 3｜测试、截图与文档整理

- **向 Agent 提出的要求**：跑类型检查、构建与测试并保留日志；用真实浏览器截取正常、异常、复核、导出四类证据；按模板补齐文档与报告映射。
- **Agent 实际操作**：`vue-tsc --noEmit` 退出码 0；`vite build` 19 modules、1.58 s；`vitest run` 21/21、3.81 s；Playwright 抓取 E01–E06，真实下载 E07；撰写 `TEST_REPORT.md`、`EVIDENCE.md`、`TOOL_CONTRACTS.md`、`KNOWLEDGE_SOURCES.md`、`REPORT_MAPPING.md`；用 Git 分两次提交并记录 SHA。
- **人工核验及调整**：逐张核对截图与导出 JSON 的 `ruleIds`、`toolTrace`、`review.status` 是否一致；删去一处“系统可靠”类表述，改为“在样例上通过”；将未做的部署与 PR 明确列入未完成项。

## 使用边界

- 智能体只在本仓库内改动，未读取任何密钥、生产数据或其他团队仓库。
- 所有结论以本机运行结果与日志为准，不以智能体的自然语言描述为准。
- 报告中的个人信息、GitHub 推送与 PR 链接需由本人补充，不由智能体代填。
