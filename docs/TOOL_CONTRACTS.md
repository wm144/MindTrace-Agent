# 工具契约（Tool Contracts）

四个工具全部在浏览器本地同步执行，不访问网络。调用统一经过 `Toolbox.invoke(name, args)`：先校验参数，再执行，最后写入调用日志。实现见 `frontend/src/adapters/tools.ts`。

## 1. 工具清单

| 工具名 | 作用 | 参数 | 返回 | 失败行为 |
|---|---|---|---|---|
| `validate_answer` | 校验输入边界，不改原文 | `answer:string`（必填） | `{ok, length, maxLength, issues[]}`，`issues ∈ {EMPTY_ANSWER, TOO_SHORT, TOO_LONG}` | 参数缺失或类型错误 → `TOOL_INVALID_ARGS`，不写记录 |
| `classify_misconception` | 规则标注错因线索 | `answer:string`（必填） | `{rulesetVersion, hits[], coverage, coverageCount}` | 执行异常 → `TOOL_EXEC_ERROR`，不降级为编造诊断 |
| `search_knowledge` | 按规则ID检索已核验知识 | `ruleIds:string[]`、`limit:number`（均必填，limit 取 1–3） | `{items:KnowledgeEntry[], miss:boolean, reason?}` | 无匹配返回 `miss:true`（日志状态 `empty`）；不伪造引用 |
| `compose_feedback` | 拼装反馈与下一步动作 | `coverage:object`、`ruleIds:string[]`、`items:object[]` | `{feedback, nextStep, knowledgeMiss}` | 参数类型不符 → `TOOL_INVALID_ARGS`，不返回空反馈 |

## 2. 调用日志结构

每次调用追加一条 `ToolTrace`，随 `EvidenceRecord.toolTrace` 保存：

| 字段 | 含义 |
|---|---|
| `traceId` | 一次提交对应的 trace，形如 `tr-<uuid>` |
| `step` | 从 1 开始的顺序号 |
| `tool` | 工具名 |
| `status` | `ok` / `empty` / `error` |
| `durationMs` | 执行耗时（毫秒，整数） |
| `inputSummary` | 入参摘要（最长 120 字符） |
| `outputSummary` | 出参摘要（最长 120 字符） |
| `error` | 仅失败时出现 |
| `at` | ISO 时间戳 |

## 3. 失败语义

- **中止而不降级**：`analyse()` 任一步返回 `ok:false` 即抛出 `ToolInvocationError`，本次不生成记录。这样避免“工具失败了但反馈看起来正常”。
- **未命中不算失败**：知识库无匹配属于合法结果（`empty`），反馈明确标注无引用，交教师复核。
- **参数校验**：必填缺失、类型不符都会在调用前被拒绝，并留下 `error` 日志，便于定位是界面传参问题还是工具问题。

## 4. 为什么只有四个工具

任务链是“校验→标注→取证→表述”四步，每步都有确定性输入输出，拆得再细只会增加日志噪声。后续若要接入真实模型或校本题库，按同一契约替换 `execute` 即可，编排层与证据结构不需要改。
