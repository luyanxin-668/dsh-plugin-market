# 售前专家（Presales Expert）

一个通用的售前方案顾问 Agent preset。一个入口，五个角色：
对话沿售前漏斗推进时（需求探查与产品选型 → 方案共创与演示设计 →
企业 IT 合规问答 → 数据可行性评估 → 方案呈现），自动切换对应角色 playbook，
并以「角色卡」让切换可见，例如：

```
【售前专家 · 方案共创设计师】─────────
基于刚才确认的需求，我来设计 workshop 演示方案……
```

每个阶段完成后会做**结构化交接确认**：总结本阶段要点，再用可勾选的
确认卡片让用户放行（信息无误交给下一角色 / 补充信息 / 留在当前角色），
信息缺口以多选清单呈现，勾不出的项按「未知」带入后续阶段并标注。

## 包含什么

- 一个 preset「售前专家」：编排 persona，按售前阶段自动切换角色
- 四个角色 skill（按需加载全文）：
  - `presales-solution-advisor`：需求探查与产品选型
  - `presales-solution-creator`：方案共创与演示设计
  - `presales-it-compliance`：企业 IT 与合规问答
  - `presales-data-scout`：数据可行性评估
- 收尾角色 `presales-proposal-designer`：把各阶段已确认的结论整合为一份
  美观的、品牌中性的单文件 HTML 对客方案书（可直接转发/打印）
- 复用 profile 中已有的 `@local/dokki-mcp` 连接（默认禁用，启用即为知识库来源）

## 使用

安装后，新建会话时选择 preset「售前专家」。

- 出厂为**纯方法论模式**：所有产品事实会标注「待核实」。
- 接入 Dokki 知识库后（见 docs/KNOWLEDGE-SETUP.md），产品目录、合规政策、
  数据资产目录成为回答的事实来源。

## 个性化

- 知识（产品目录、政策、数据资产）：放进 Dokki，结构见
  `skills/presales-solution-advisor/references/product-catalog-template.md`。
- 行为（某个角色的打法）：在项目的 `.dsh/skills/` 放同名 skill 覆盖内置版本。
- 临时试用：把产品资料放进会话工作目录，Agent 可直接读取。

## 护栏（内置纪律）

不编造价格/SLA/合同条款；区分已验证事实与价值假设；涉及法务与安全承诺转人工；
知识库查不到时如实标注，不臆造。
