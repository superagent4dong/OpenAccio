# OpenAccio v0.7.3 发布说明

> 发布日期：2027-01-01
> 目标平台：Windows 10/11 x64
> 修复参考图生图报错 `TypeError: terminated`；素材库按当前会话隔离；图片生成张数可选（1–4 张）。

## 1. 参考图生图报错修复

**现象**：基于用户上传图片生成时提示“参考图生成失败：Error invoking remote method 'accio:media-edit': TypeError: terminated”。

**根因**：复刻时把 `/api/image/cdn/upload` 当成了云端 `phoenix-gw` 接口。重新核对 Accio Work 0.44.2 安装包后确认：

- `/api/image/cdn/upload` 与 `/api/image/edit` 是 **Accio Work 本地网关**（默认 `127.0.0.1:4097`，Basic Auth，凭据来自 `gateway-cli.json`）的接口；
- 原版图片编辑要求参考图是 **http(s) URL**，本地图片需先上传到 CDN 拿 URL 再编辑；
- 之前把上传发到云端，连接被中断，Node fetch 抛出 `TypeError: terminated`。

**修复后的流程**：

1. 参考图上传：`POST http://127.0.0.1:<网关端口>/api/image/cdn/upload`（Basic Auth，body `{ data_uri }`，返回 `{ url }`）；
2. 云端编辑：`POST https://phoenix-gw.alibaba.com/api/media/image/edit/stream`（`operation: IMAGE_EDIT`，`referenceImages: [{ url }]`，SSE）；
3. 云端失败自动回退本地网关：`POST /api/image/edit`（body `{ prompt, reference_images: [url], task_type: "auto_generation", aspect_ratio?, resolution? }`，返回 `{ success, image }`）；
4. 云端编辑网络类错误自动重试一次；响应中断/被拒绝的错误会带上阶段（上传到 CDN / 云端编辑 / 本地网关编辑）和原因。

**注意**：参考图生图仍然需要 `%APPDATA%` 或用户目录下的 `gateway-cli.json`，即**本机 Accio Work 正在运行并已登录**（用于 CDN 上传）。找不到本地网关时会明确提示，不再报 `TypeError: terminated`；纯文生图不受影响（只需 OpenAccio 内的 Accio 登录）。

## 2. 素材库只显示当前任务的图

- 新增 `.openaccio/media-index.json`：每张素材记录所属会话（`sessionId`）。
- 生成/编辑/视频查询创建素材时写入当前会话 id；设计页加载素材库时按 `state.currentSessionId` 过滤（`media:assets` 支持 `sessionId` 参数）。
- 以前未标记会话的旧素材在按会话过滤时不再显示（仍保留在 `.openaccio/media/` 磁盘上，不会被删除）。

## 3. 生成张数可选（1–4 张）

- 图片生成工具条新增“1 张 / 2 张 / 3 张 / 4 张”下拉；文生图与参考图生图都生效。
- 实现方式：主进程按张数顺序多次调用生成/编辑接口（每次都是单独一次请求，会消耗对应次数/额度），逐张保存；部分失败时返回已成功的图片并提示失败次数；全部失败才报错。
- 界面与视频/素材上传流程兼容：多张结果都会进入素材库，可分别选择上传阿里图片银行。

## 4. 验证

- `npm test` 全通过：新增 `test/media-scope.mjs`（会话隔离）；`test/accio.mjs` 改为本地网关 `uploadCdnImage`/`editImage` 的 Basic Auth 与请求体断言；云端编辑仍测 `IMAGE_EDIT` + `referenceImages`。
- 预览模式无头 Chrome/CDP：张数下拉为 `1,2,3,4`；生成 3 张 → “已生成 3 张图片”且素材库 3 张；选参考图 + 2 张 → “已基于参考图生成 2 张新图”，素材库 6 张（3 + 2 结果 + 1 来源）。无 JS 异常。
- **未验证**：真实 Accio Work 本地网关上传/编辑与云端编辑（需要本机运行 Accio Work 并登录，以及可用的 Accio token）。

## 5. 已知限制

- 参考图生图需要本机 Accio Work 运行（CDN 上传）；如果没有，请使用纯文生图。
- 张数由多次请求实现，不是单次多图接口；生成 4 张 = 4 次调用。
- 历史素材未标记会话，按会话过滤时隐藏。

## 资产

- `OpenAccio-0.7.3-windows-x64.zip`（便携包）
  - 大小：193,329,920 字节（184.4 MB）
  - SHA-256：`d229028d5af0ca2ef317b77189932904e15d7756cdbe07930c13034e8aad83c9`
- `OpenAccio-Setup-0.7.3-x64.exe`（NSIS 安装器，**未签名**）
  - 大小：192,973,288 字节（184.0 MB）
  - SHA-256：`865af98e79176351d92515ea3f91e2305448e2957cf9e991283ca942ea53bafa`
