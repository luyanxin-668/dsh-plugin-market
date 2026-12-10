# 接入 Dokki 知识库

「售前专家」出厂是纯方法论模式：四个角色 skill 全部可用，但产品事实无法核实，
所有能力陈述会被标注为「待核实」。接入 Dokki 后，插件会以知识库为事实来源作答。

## 第一步：准备知识库内容

建议按以下三个空间组织 Dokki 文档（结构见各 skill 的引用模板）：

| 空间 | 内容 | 服务的角色 |
|---|---|---|
| 产品目录 | 每个产品一篇，按 `skills/presales-solution-advisor/references/product-catalog-template.md` 的字段维护 | 选型顾问、共创设计师 |
| 政策与合规 | 安全白皮书、SSO/数据驻留/AI 数据使用政策、合规认证清单 | IT 合规顾问 |
| 数据资产目录 | 可用的数据集/表/字段清单及描述 | 数据评估师 |

## 第二步：启用 Dokki MCP 连接

本 profile 中已安装 `@local/dokki-mcp` bundle（serverName: `dokki`，地址
`https://dokki.one/mcp/v2`），默认禁用。在 **Plugins** 页面把它启用即可，
无需改动本插件的任何文件。

生效后，会话中会出现 `mcp__dokki__*` 工具，各角色 skill 会自动优先使用。

> 如果你的环境用的是另一个 Dokki 部署，编辑该 bundle 目录下的
> `cordis.patch.yml`，把 `url` 和 `headers` 换成你的实际值即可。

## 第三步：验证

新建「售前专家」会话，问一个依赖产品事实的问题（如"我们有支持 X 的产品吗"），
观察回答是否引用了知识库内容而不是标注「待核实」。

## 不接 Dokki 的替代方案

- 把产品资料文档放在会话工作目录，Agent 可用文件工具读取（临时方案，适合单人试用）。
- 在某个项目的 `.dsh/skills/` 放同名 skill 覆盖内置角色，把公司专属纪律直接写进去
  （项目级 skill 优先级高于插件内置）。
