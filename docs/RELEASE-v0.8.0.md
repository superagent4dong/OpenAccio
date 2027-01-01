# OpenAccio v0.8.0 发布说明

> 发布日期：2027-01-01
> 目标平台：Windows 10/11 x64
> 本版本升级“专家”和“专家团”：专家可自定义新增/编辑/删除（含系统提示词与技能），专家团可自定义成员、负责人、协作方式，并在对话与团队自动派发中生效。

## 1. 专家管理

- 专家页改为从工作区 `.openaccio/experts.json` 加载，内置 5 个：国际站生意助手、团队负责人、选品专家、内容与上架专家、客服与运营专家。
- 支持新建专家：名称、徽标/头衔、简介、技能（逗号分隔）、系统提示词/角色指令；自定义专家可编辑、删除；内置专家可编辑提示词与描述但不可删除。
- 专家提示词在发送对话时注入（`buildRolePrompt`）；自定义专家 id 同样适用于 MCP 按 Agent 绑定（连接器页绑定卡片会列出新增专家）。
- 删除专家时会自动从专家团成员中移除；若它是负责人则改为 lead/首个成员；若它是当前使用专家则切回 general。

## 2. 专家团

- 新增 `.openaccio/teams.json`：专家团包含名称、简介、负责人（lead）、成员列表、协作方式（顺序推进 / 并行拆分）、团队指令。
- 专家页在“专家团”模式下显示专家团卡片（成员、负责人、协作方式、使用中标记），支持新建、编辑、删除、“使用此专家团”。
- 选中专家团并进入“专家团”模式后，对话的 rolePrompt 会注入：团队名称、成员名册（角色/头衔）、负责人说明、协作方式、团队指令。
- 侧栏/输入框的专家 chip 在专家团模式下显示“专家团 · 名称”。
- 团队页“自动派发执行”现在使用所选专家团的成员（restricted），不再固定用旧的 team.json 名册；未选团时保持原逻辑。
- 选中的专家团 id 保存在配置 `teamId`。

## 3. 关键文件

- [gui/lib/experts.js](</root/DSH WorkSpace/projects/OpenAccio/gui/lib/experts.js>)：数据层（默认项、校验、CRUD、持久化）。
- [gui/main.js](</root/DSH WorkSpace/projects/OpenAccio/gui/main.js>)：`experts:state/save/delete`、`teams:save/delete` IPC；`team:dispatch` 支持 `teamId`。
- [gui/preload.js](</root/DSH WorkSpace/projects/OpenAccio/gui/preload.js>)、[gui/renderer/app.js](</root/DSH WorkSpace/projects/OpenAccio/gui/renderer/app.js>)：专家/专家团页面、编辑表单、提示词注入。
- [gui/lib/core.js](</root/DSH WorkSpace/projects/OpenAccio/gui/lib/core.js>)：`saveConfig` 允许 `teamId`。

## 4. 验证

- `npm test` 全通过；新增 `test/experts.mjs`：默认 5 专家/默认专家团、新建自定义专家、覆盖编辑内置专家、专家团成员过滤与负责人自动加入、删除专家后从专家团移除、内置不可删、删除专家团、名称校验、持久化与重载。
- 预览模式无头 Chrome/CDP：专家页 5 张卡片；新建“SEO 专家”并保存成功；切到专家团模式显示 1 个默认团；新建“上新攻坚队”（勾选成员、并行拆分）保存成功；点击“使用此专家团”显示为当前； expert-delete 删除自定义专家成功；无 JS 异常。
- 修复过程中发现并处理：预览 mock 中 `AGENTS` 的 TDZ 报错（mock 改为内联数据）；mock `setConfig` 返回固定基底导致第二次保存 teamId 时覆盖 agentMode（改为累积合并）。
- **未验证**：真实模型下自定义专家/专家团提示词的效果；真实 Windows 运行。

## 5. 已知限制

- 专家只影响提示词（以及 MCP 绑定/派发成员），不能单独设置模型或工具权限。
- “并行拆分”目前是提示词层面的协作方式说明，不是真正的并发多 Agent 执行；真正的顺序执行在团队页“自动派发执行”。
- 内置专家被编辑后写入本地 experts.json，不影响仓库默认值；重置需删除该文件。
- 自定义专家的 DSH profile 命名为 `openaccio-<id>`（小写/数字/连字符），与 MCP 绑定共用。

## 资产

- `OpenAccio-0.8.0-windows-x64.zip`（便携包）
  - 大小：193,337,041 字节（184.4 MB）
  - SHA-256：`0c64ae3ecfe11dbecbff73fd6430ea5588e97c1034671ca36638ff2f4742dd68`
- `OpenAccio-Setup-0.8.0-x64.exe`（NSIS 安装器，**未签名**）
  - 大小：192,980,262 字节（184.0 MB）
  - SHA-256：`e31488ec4647520bdfa0a3b6c96172fac3941426495f74e3d5f7afc0d062f3d5`
