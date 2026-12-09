# DSH Plugin Market

一个 DeepSeek Harness 插件市场索引仓库。`index.json` 是符合 format 1 的市场索引，可在 DSH 的 Plugins → Discover 页添加索引地址后浏览、安装其中的插件。

索引地址（raw 文件）：

```
https://raw.githubusercontent.com/luyanxin-668/dsh-plugin-market/main/index.json
```

## 插件列表

| 插件 | 说明 |
|---|---|
| `@local/dsh-knowledge-base` | 可视化、可扩展的本地知识库：文件夹即分类、Markdown 笔记、上传与本地文件导入、全文搜索，以及 kb_* agent 工具 |

## 如何上架新插件

1. 把插件包放入 `plugins/<name>/`，保证其 `package.json` 含 `dsh.bundle.patch`、locale 里的 `meta.title`/`meta.description`、icon、`files` 列表。
2. 在 `index.json` 的 `plugins` 数组中追加条目，`versions[].source` 用 `type: "git"` 并钉住当前 commit SHA。
3. 提交并推送；索引使用方约 10 分钟缓存后可见。
