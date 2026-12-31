# 上游跟进机制（DeepSeek Harness / accio work）

> 目标：上游发版后能**主动发现 → 评估影响 → 只跟进该跟的部分 → 验证 → 必要时回滚**。
> 当前基线：DSH `0.4.0-rc.1`（npm 已出现 `0.4.0-rc.2`）；accio work `0.44.2`。

## 1. 发现上游新版本

### 1.1 DeepSeek Harness

- 自动：`node scripts/upstream-check.mjs` 读取 npm registry 的 `dist-tags`（`latest`、`next`、`alpha`），与 [gui/lib/core.js](../gui/lib/core.js) 的 `DSH_VERSION` 比较。
- 定时：`.github/workflows/upstream-check.yml` 每周一 06:00 UTC 运行；发现更新时自动创建/追加 `upstream` issue。
- 手动：`npm view @deepseek-ai/dsh dist-tags`、`npm view @deepseek-ai/dsh versions`、GitHub 仓库 Releases。

### 1.2 accio work

- 自动：同一脚本请求 `https://www.accio.com/work?src=f_web_direct`，解析 `window.__BIZ_DATA__` 中的下载地址，提取 `/package/vX.Y.Z/` 版本号。
- 若页面被风控/登录拦截，脚本给出 `note`，需人工访问官网核对。
- 手动：打开官网查看版本；下载安装包后看文件名 `Accio-<version>-...`；或看安装包内 `resources/app.asar` 的 `package.json`。

## 2. 评估变更影响

### 2.1 DSH 升级检查清单

1. 记录旧版本：`dsh --version`；在分支上操作：`git switch -c upstream/dsh-<version>`。
2. 修改 `gui/lib/core.js` 的 `DSH_VERSION`、`scripts/build-windows-gui.py` 的 `--node`/版本默认值（如需要）、README 中的版本说明。
3. 安装并验证：
   - `npm test`（离线全部用例）；
   - `DEEPSEEK_API_KEY=... npm run test:e2e`（真实 DSH headless）；
   - 用 `test/mcp.mjs` 与真实 MCP demo server 验证 `mcp__*` 工具仍可调用；
   - `dsh --profile openaccio --dump-config` 检查 profile 组合仍成功；
   - 构建 Windows 包并对新包做 7z 完整性校验。
4. 重点看是否影响：工具注册 API（`ctx.tools.register` 原始 JSON Schema）、`ctx.systemPrompt.section`、`subagent`/`agent-team`、skills/MCP、headless `--json` 事件格式、`--approval-policy`/`--permission-mode`、profile bundle 解析。
5. 通过则提交并写入 `docs/UPSTREAM.md` 的“已跟进”记录；不通过则保留旧版本 pin 并在 issue 记录原因。

### 2.2 accio work 升级检查清单

1. 下载新安装包（见 `docs/download-record.md` 的 URL 规律）。
2. 解包：`7z x installer.exe` → `$PLUGINSDIR/app-64.7z` → `resources/app.asar`。
3. 重新生成 API 清单：用本仓库的 asar 解析方式抽取 `method+path`，与 [gateway-api-list.txt](evidence/gateway-api-list.txt) 做 diff。
4. 关注变化：连接器/授权路由、存储与凭据、浏览器自动化、模型与工具定义、发布/上架接口、技能/插件格式。
5. 只在 OpenAccio 里跟进“产品能力/交互思路/接口兼容性”，**不复制其闭源实现与云端依赖**。
6. 更新 `docs/REA-accio-work.md`、`docs/feature-comparison.md`、必要时更新 `docs/alibaba-backend-reach.md`。

## 3. 跟进边界：哪些跟进、哪些保留差异

| 领域 | 跟进上游 | 保留 OpenAccio 差异 |
|---|---|---|
| DSH 内核（Agent 循环、会话、工具注册、权限、MCP、skills、subagent） | ✅ 及时跟进 | 不 fork；通过 bundle/插件扩展 |
| DSH 安全默认与审批 | ✅ 跟进 | 连接器写操作额外二次确认 + 审计 |
| accio 产品形态（侧栏、派活卡片、专家/团队、自动任务、资料库、运营闭环） | ✅ 以交互模式跟进 | 用 DSH 驱动，不做 Electron 云端依赖 |
| accio 阿里接入（OAuth/浏览器 RPA 混合） | ⚠️ 只借鉴授权与错误处理 | 走官方 OpenAPI，不走浏览器抓取 |
| accio 云端账号/配额/计费 | ❌ 不跟进 | 本地文件 + 用户自带 API Key/AppKey |
| accio 闭源插件/技能市场 | ❌ 不复制 | 开源 bundle + 本地 skills + MCP |

## 4. 验证与回滚

- 验证：每个版本必须通过 `npm test`、真实模型 e2e、MCP 端到端、Windows 包构建与 SHA-256 校验；连接器相关改动额外跑 `test/alibaba.mjs`（mock 网关）。
- 回滚：每个发布保留上一版 ZIP 与 Git tag；DSH 版本用常量 pin；升级失败时把 `DSH_VERSION` 改回旧版本、重新构建并发布补丁版本。
- 数据迁移：不删除 `.openaccio/` 旧文件；新字段按“可缺省”读取；破坏性变更需迁移脚本与备份。
- 与用户沟通：在 Release Notes 写明“上游版本 + 跟进内容 + 未跟进项 + 风险”。

## 5. 可执行命令

```bash
# 检查上游
node scripts/upstream-check.mjs
node scripts/upstream-check.mjs --fail-on-update

# DSH 跟进（示例）
git switch -c upstream/dsh-0.4.0-rc.2
# 修改 gui/lib/core.js 的 DSH_VERSION
npm test
DEEPSEEK_API_KEY=... npm run test:e2e
python3 scripts/build-windows-gui.py
```
