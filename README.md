# MindTrace-Agent（课程设计改造版 v0.2）

面向“训练/验证指标差距”诊断的教育智能体演示。学生在本地提交解释，系统用**固定规则**标注错因线索，检索**带出处**的知识条目，生成带下一步动作的反馈；教师可逐条复核，并导出可归档的证据包。

- **学生入口（Local）**：`http://localhost:5173/`
- **演示入口（Hosted）**：[https://wm144.github.io/MindTrace-Agent/](https://wm144.github.io/MindTrace-Agent/)（GitHub Pages，推送 `main` 后自动构建部署）
- **GitHub 仓库**：[https://github.com/wm144/MindTrace-Agent](https://github.com/wm144/MindTrace-Agent)
- **上游仓库（只读基线）**：[https://github.com/afountain/MindTrace-Agent](https://github.com/afountain/MindTrace-Agent)
- **后端**：无独立后端；规则、工具、知识库均在浏览器本地执行，无网络请求
- **演示标识**：页面与数据全程标记 `DEMO / SAMPLE`，不含真实学生信息

## 一、与课程设计模板的对应关系

| 模板验收点 | 本仓库落实位置 | 可核验证据 |
|---|---|---|
| 回答证据可追溯 | `diagnosisBasis`（规则ID、命中片段、覆盖维度）、`citations`（知识出处）、`toolTrace`（工具调用日志）随记录一起保存 | E02、E03，`docs/evidence/evidence-export.json` |
| 诊断有依据 | 5 条规则输出“规则ID + 命中片段 + 判断理由”；知识库 6 条均带作者、年份、标题与访问日期 | `frontend/src/adapters/rules.ts`、`frontend/src/data/knowledge.ts` |
| 教师可审核 | 教师视图逐条“通过 / 需修改 + 备注”，状态与复核时间持久化 | E06，`reviewEvidence()` |
| 真实工具调用 | 4 个本地工具经统一入口调用，日志含状态、耗时、输入/输出摘要；失败与未命中单独标记 | E03，`docs/TOOL_CONTRACTS.md` |
| 异常处理 | 空/过短/过长输入、知识库未命中、工具异常、存储损坏、配额失败均有明确提示，不伪造结果 | E04、E05，T02/T03 |
| 测试与结果 | 21 条用例全部通过，覆盖正常、工具失败、边界、兼容回归 | `docs/TEST_REPORT.md`、`docs/evidence/test.log` |
| 版本记录 | 本地 Git 两次提交：基线 `489340e`、本次改造 `632d91c`（另有文档提交） | `git log`、`docs/EVIDENCE.md` |

## 二、三分钟启动

```bash
npm --prefix frontend install
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173
```

在线版：`https://wm144.github.io/MindTrace-Agent/`。

浏览器打开 `http://localhost:5173/`。另开一个终端验证：

```bash
npm --prefix frontend run build   # 类型检查 + 生产构建
npm --prefix frontend test        # 21 条单元测试
```

端口被占用时 `strictPort: true` 会直接报错，不会悄悄换端口。

## 三、现在能做什么

**学生端**

1. 选择演示身份 A / B，阅读题面（训练 99%、验证 78%、差距 21 pt）。
2. 提交回答，得到规则反馈；反馈下方可展开：
   - 规则命中：`R-OVERFIT` / `R-GAP` / `R-ACTION` 等，附命中片段；
   - 引用依据：知识条目 ID、结论、作者与年份、核验状态；
   - 工具调用日志：4 步调用、状态、耗时、输出摘要；
   - 下一步动作：把干预前后结果整理成同一张对照表。
3. 输入不合法时给出可读错误；知识库未命中时明确提示“不含文献引用，需教师复核”。

**教师端**

1. 查看全部本机记录、待复核数量、每条记录的规则依据与工具日志。
2. 逐条填写备注并选择“通过 / 需修改”，状态与时间随记录保存。
3. “导出证据包 JSON”下载 `mindtrace-evidence-YYYY-MM-DD.json`，含统计元信息与全部记录。

## 四、目录结构

```
MindTrace-Agent-main/
├── AGENTS.md                     # 智能体工作范围与红线
├── CHANGELOG.md                  # 版本与变更记录
├── README.md
├── docs/
│   ├── ARCHITECTURE.md           # 分层、正常/异常数据流
│   ├── TOOL_CONTRACTS.md         # 4 个工具的 Schema 与失败行为
│   ├── KNOWLEDGE_SOURCES.md      # 6 条知识的出处与核验状态
│   ├── TEST_REPORT.md            # T01–T04 实际结果与指标
│   ├── EVIDENCE.md               # E01–E07 证据索引
│   ├── AGENT_LOG.md              # 智能体辅助开发记录（附录B）
│   ├── REPORT_MAPPING.md         # 模板章节 → 仓库文件/证据
│   ├── evidence/                 # 构建、测试、类型检查日志与导出证据包
│   ├── screenshots/              # E01–E06 运行截图
│   ├── STUDENT_START_HERE.md
│   ├── ROADMAP_7_DAYS.md
│   ├── MIGRATION_MANIFEST.md
│   └── LICENSES_AND_PROVENANCE.md
└── frontend/
    ├── src/App.vue               # 学生/教师两个工作区
    ├── src/shell/WorkspaceShell.vue
    ├── src/adapters/
    │   ├── learning.ts           # 主流水线、证据记录、存储、复核、导出
    │   ├── rules.ts              # 规则库（纯函数）
    │   ├── tools.ts              # 工具注册表 + 调用日志
    │   ├── learning.test.ts      # T01–T04
    │   ├── rules.test.ts
    │   └── store.test.ts
    ├── src/data/knowledge.ts     # 本地知识库
    └── src/styles/shell.css
```

## 五、已知局限（报告中已如实说明）

- **没有大模型**：当前是规则基线，不理解语义，只做关键词线索标注；同义表达可能漏检。
- **规则未做标注集评估**：没有人工标注的学生回答集，因此不报告准确率/召回率，只报告规则命中情况。
- **知识库只有 6 条**：均为二手来源（教材与官方文档），未逐条做原文页码级核对；`not_verified` 条目不会进入引用。
- **不做评级**：不输出分数、等级或“掌握/未掌握”结论，重要判断留给教师。
- **单机存储**：localStorage 上限约 5 MB，仅当前浏览器可见，多设备不同步；清空后不可恢复。
- **已部署为静态演示站**：GitHub Pages 只承载前端演示，不含后端、真实学生数据或模型服务；在线地址与本地 `5173` 行为一致。
- **未创建 Pull Request**：改动直接提交到 `main`；若按课程要求走 PR 流程，可从 `feature/evidence-chain` 分支发起。

## 六、证据索引

E01 初始页 · E02 正常反馈与引用 · E03 工具调用日志 · E04 边界错误 · E05 知识未命中降级 · E06 教师复核 · E07 导出证据包 · E08 线上反馈页 · E09 线上教师复核。详细说明见 `docs/EVIDENCE.md`。

## 七、在线部署（GitHub Pages）

| 项目 | 值 |
|---|---|
| 公开地址 | https://wm144.github.io/MindTrace-Agent/ |
| 部署分支 | `gh-pages`（只放 `frontend/dist` 构建产物 + `.nojekyll`） |
| 源码分支 | `main`（Vue 源码、测试与文档） |
| 重新发布 | `./scripts/deploy-pages.sh`（先跑 21 条测试，再构建并推送 `gh-pages`） |
| 站点配置 | Pages → Source = `gh-pages` / `/`，HTTPS 已强制 |

说明：站点为纯静态前端，规则、工具与知识库都在浏览器内执行，不请求后端、不读取任何密钥；因此在任何浏览器与手机端打开都是同一套 DEMO 行为。`vite.config.ts` 使用相对基路径 `base: './'`，同一份构建产物既能在本地 `5173` 打开，也能放在 `/MindTrace-Agent/` 子路径下直接访问。

线上教师复核视图（2026-11-29，真实浏览器截图）：

![线上教师复核视图](docs/screenshots/E09-hosted-teacher.jpg)
