# 变更记录

## v0.2.1（2026-11-29）— 公网演示入口

### 新增

- GitHub Pages 部署：`gh-pages` 分支承载 `frontend/dist` 构建产物，公开地址 <https://wm144.github.io/MindTrace-Agent/>。
- `scripts/deploy-pages.sh`：测试 → 构建 → 推送 `gh-pages` 的一键发布脚本。
- `vite.config.ts` 改为相对基路径 `base: './'`，本地与子路径部署共用同一产物。
- `index.html` 增加站点标题、描述、内联 SVG favicon 与主题色。

### 说明

- 运行环境令牌没有 `workflow` scope，无法推送 Actions 工作流，因此采用“本地构建 + `gh-pages` 分支”部署；页面行为与本地 `npm run dev` 一致。

## v0.2.0（2026-11-29）— 课程设计改造

**目标**：让“回答—诊断—反馈—复核”每一步都有可核对依据，满足模板的三项验收（证据可追溯、诊断有依据、教师可审核）。

### 新增

- `frontend/src/adapters/rules.ts`：5 条规则（R-OVERFIT、R-GAP、R-ACTION、R-LEAK、R-METRIC），输出规则ID、命中片段、维度覆盖与判断理由；纯函数，可复现。
- `frontend/src/adapters/tools.ts`：工具注册表与 `Toolbox.invoke` 统一入口，含 Schema、参数校验、`ok/empty/error` 状态与调用日志。
- `frontend/src/data/knowledge.ts`：6 条带作者、年份、出处、访问日期与核验状态的知识条目。
- `learning.ts`：`diagnosisBasis`、`citations`、`toolTrace`、`review` 字段；`reviewEvidence()` 复核；`buildEvidenceBundle()` 导出；`normaliseRecord()` 兼容 v1。
- 测试：`rules.test.ts`、`store.test.ts`，`learning.test.ts` 扩充至 21 条。
- 文档：`TOOL_CONTRACTS.md`、`KNOWLEDGE_SOURCES.md`、`TEST_REPORT.md`、`EVIDENCE.md`、`AGENT_LOG.md`、`REPORT_MAPPING.md`、证据日志与 E01–E06 截图。

### 变更

- `App.vue`：学生端展示规则命中、命中片段、引用出处、可展开工具日志；教师端支持逐条通过/退回、备注、导出。
- `README.md`：重写为可交付说明，新增模板对应关系与已知局限。
- 版本号 `0.1.0 → 0.2.0`；新增 `typecheck`、`preview` 脚本。

### 修复

- `compose_feedback` 的 `items` 参数误声明为 `object`，数组被参数校验拒绝；改为 `object[]` 后测试全绿（首次运行 9 条失败 → 21/21 通过）。

### 提交

- `489340e` 基线：导入起始仓库（无上游 `.git`）
- `632d91c` 本次改造：规则、工具、知识、证据链与测试
- 文档与证据提交：见 `git log`

## v0.1.0（起始仓库）

- Vue 3 + Vite 单页演示；关键词规则给出差异化反馈；localStorage 保存学生 A/B 记录；无工具层、无引用、无教师复核。
