# MindTrace-Agent agent scope

Work only in this repository. Do not edit, deploy, or read secrets from ProjectMind or other team repositories. All DEMO / SAMPLE outputs must remain labeled.

## 硬性约束

- 不请求外部模型或网络接口；本项目是本地规则基线。
- 不写入、不读取密钥；`.env` 不提交，`.env.example` 仅说明无密钥。
- 不引入真实学生回答、成绩、姓名、学号；示例身份固定为 `DEMO / SAMPLE`。
- 不自动给学生评级：禁止在规则、反馈或界面中加入分数、等级、“掌握/未掌握”结论。
- 没有依据时不许编造引用：`search_knowledge` 返回 `miss` 时，`citations` 必须为空，并在反馈中说明“需教师复核”。
- 工具失败必须中止并留 `error` 日志，不得返回“看起来成功”的空结果。

## 改动后必须执行

```bash
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run build
```

三个命令均通过才可提交。涉及界面的改动需补一张运行截图并登记到 `docs/EVIDENCE.md`。
