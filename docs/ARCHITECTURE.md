# 系统架构与数据流

## 1. 分层结构

| 层 | 文件 | 职责 | 不负责 |
|---|---|---|---|
| 界面层 | `frontend/src/App.vue`、`shell/WorkspaceShell.vue` | 学生输入、反馈展示、教师复核、导出触发 | 不做规则判断，不拼装结论 |
| 编排层 | `frontend/src/adapters/learning.ts` 的 `analyse()` | 固定四步流水线、错误中止、组装 `EvidenceRecord` | 不直接匹配关键词，不直接读知识库 |
| 工具层 | `frontend/src/adapters/tools.ts` | Tool Schema、参数校验、统一调用、调用日志 | 不决定教学策略 |
| 规则层 | `frontend/src/adapters/rules.ts` | 5 条规则的匹配与覆盖维度判定（纯函数） | 不打分、不评级 |
| 知识层 | `frontend/src/data/knowledge.ts` | 6 条带出处的知识条目与核验状态 | 不生成学生评价 |
| 证据层 | `learning.ts` 的 `loadEvidence/saveEvidence/reviewEvidence/buildEvidenceBundle` | 持久化、复核状态、证据包导出 | 不上传网络 |
| 展示壳 | `frontend/src/styles/shell.css` | 深绿主题、响应式布局 | 无业务逻辑 |

## 2. 正常请求的数据流

```
学生输入回答
   → analyse(student, answer)
       → validate_answer        校验空值/过短/过长
       → classify_misconception 规则匹配，产出 ruleIds + 命中片段 + coverage
       → search_knowledge       按 ruleIds 取已核验知识条目（0–2 条）
       → compose_feedback       拼装反馈、下一步动作、引用句
   → EvidenceRecord（含 diagnosisBasis / citations / toolTrace / review=pending）
   → saveEvidence() 写入 localStorage（键 mindtrace-demo-evidence-v2）
   → App.vue 渲染规则标签、引用、可展开的工具日志
   → 教师视图 reviewEvidence(id, status, note) 更新状态
   → buildEvidenceBundle() 导出 JSON
```

对应截图：E02（反馈与引用）、E03（工具日志）、E06（复核）、E07（导出）。

## 3. 异常请求的流转

| 场景 | 触发点 | 系统行为 | 证据 |
|---|---|---|---|
| 空 / 过短 / 超长输入 | `validate_answer` 返回 `issues` | 抛可读错误，界面显示红色提示；不写入记录 | E04 |
| 规则全部未命中 | `classify` 返回 0 命中 | 仍生成引导性反馈，`ruleIds=[]`，标注“规则未命中” | T03 用例 |
| 知识库无匹配条目 | `search_knowledge` 返回 `miss:true` | 工具状态记 `empty`，`citations=[]`，反馈追加“不含文献引用，需教师复核”，界面显示黄色提示 | E05 |
| 工具执行异常 | 工具内部抛错 | `Toolbox.invoke` 记 `error` 日志，`analyse` 立即中止并抛“知识检索失败…未生成反馈与引用”；不产生假记录 | T02 用例 |
| 本地数据损坏 / 配额不足 | `JSON.parse` 失败或 `setItem` 抛错 | 读取失败时忽略坏数据并提示；保存失败时提示但保留内存中的结果 | `store.test.ts` |

## 4. 关键设计取舍

- **确定性优先**：规则匹配、知识检索、反馈模板全部可复现，同一输入得到同一规则与引用，便于测试与教学解释。
- **不引入多智能体**：任务链只有四步，单进程顺序执行即可；增加子 Agent 只会抬高成本与不可解释性。
- **证据先于措辞**：先有规则命中与引用，再生成自然语言；没有依据时明确说“没有”，而不是补一段像样的话。
- **人工在环**：系统只给线索，复核状态默认 `pending`，教师可选择通过或退回并留备注。

## 5. 运行环境与端口

- Node.js 22.23.4、npm 10.9.9（实测环境）
- Vue 3.5 + Vite 7 + TypeScript 5.8（`vue-tsc --noEmit` 严格模式）
- 固定端口 5173，`strictPort: true`；仅监听 127.0.0.1
- 无外部 API、无密钥、无 `.env` 配置

## 6. 与上游 ProjectMind 的边界

本仓库只保留重写后的界面与本地 adapter，不请求上游域名、登录或发布接口；迁移取舍见 `MIGRATION_MANIFEST.md`。
