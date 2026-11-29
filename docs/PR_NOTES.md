# 证据链改造：评审要点（PR 说明）

本文件用于仓库内评审 PR（`feature/evidence-chain` → `main`），不代替上游仓库的 Pull Request。

## 改了什么

- `rules.ts`：5 条规则，输出规则 ID、命中片段与覆盖维度，纯函数可单测。
- `tools.ts`：4 个本地工具 + ToolSchema + 参数校验，统一记录 ok/empty/error、耗时与输入输出摘要。
- `knowledge.ts`：6 条带作者、年份、链接、访问日期与核验状态的知识，未核验不引用。
- `learning.ts`：validate→classify→search→compose 四步流水线，失败抛 `ToolInvocationError`；新增教师复核与证据包导出。
- `App.vue`：学生端展示规则命中、引用与工具日志；教师端逐条“通过/需修改”并导出 JSON。

## 怎么验证

```bash
cd frontend
npm install
npx vue-tsc --noEmit
npm run build
npx vitest run
```

实测结果见 `docs/evidence/`：typecheck 退出码 0；build 19 modules / 1.58s；vitest 3 文件 21 用例全通过；`evidence-export.json` 含 2 条记录、8 步工具调用、0 异常。

## 评审关注点

1. 规则是否只做“线索”而不评级；
2. 工具失败是否中止并留痕，而不是静默兜底；
3. 引用是否只来自已核验条目；
4. 教师复核是否写回记录并可导出。

## 已知局限

规则未在标注集上评测；知识库仅 6 条；localStorage 单机；未接真实模型与后端；未部署公网。
