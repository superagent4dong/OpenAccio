# OpenAccio v0.7.1 发布说明

> 发布日期：2027-01-01
> 目标平台：Windows 10/11 x64
> 本版本调整界面细节，并在设计/媒体生成页新增“上传参考图 + 提示词生成新图”。

## 1. 界面调整

- **更新横幅移到右上角**：`update-banner` 改为固定悬浮卡片（`top: 50px; right: 14px; width: 340px`），不再挤占内容流；按钮自动换行右对齐。
- **左下角账户可点击**：显示 Accio Work 登录状态（未登录时显示“点击登录 Accio Work”，登录后显示账号名与“已登录”）。未登录点击 → 直接打开 Accio 登录页；已登录点击 → 跳到连接器页账号卡片。
- **左下角图标可用**：消息图标 → 消息渠道页；齿轮 → 设置。
- **右上角数字**：是**累计 Token 用量**（所有会话累计、保存在本地配置），点击打开设置；tooltip 已改为“累计 Token 用量（所有会话累计，本地保存）”。
- 启动时会主动加载 Accio Work 登录状态（此前只在打开连接器页时加载），左下角状态因此能正常显示。

## 2. 图片生成模型说明（回答）

- 设计/媒体生成页的图片模型（`gemini-3-pro-image` / `gemini-3.1-flash-image` / `gpt-image-2`）是 **Accio Work 的模型**，通过您的 Accio 账号 OAuth token 调用 Accio 云端接口。
- **未登录 Accio Work 时无法使用**这些模型（页面会提示先登录）。已登录后使用您的 Accio 账号额度。

## 3. 新增：上传参考图生成新图

- 设计页图片 tab 新增“参考图（可选）”：选择本地 PNG/JPEG/WebP（≤18MB）→ 输入提示词 → 点击“基于参考图生成新图”。
- 流程：主进程先把上传图保存到素材库（`.openaccio/media/ref-*.png`）→ 通过 `POST /api/image/cdn/upload`（body `{ accessToken, data_uri }`）上传到 Accio CDN → 调用 `POST /api/media/image/edit/stream`（`operation: IMAGE_EDIT`，`referenceImages: [{ url }]`）→ 结果保存到素材库并可继续上传阿里图片银行/回填 Schema。
- 参考图与结果图都会进入素材库；可清除参考图后回到普通文生图。
- 接口字段来自 Accio Work 静态分析；**未用真实 Accio token 验证**（此前登录被滑块验证码阻断）。CDN 上传若返回不同字段/需要额外权限，会原样显示错误。

## 4. 更新包目录说明

- 下载位置：`%APPDATA%\OpenAccio\updates\<版本>\OpenAccio-<版本>-windows-x64.zip`（例如 `C:\Users\info\AppData\Roaming\OpenAccio\updates\0.7.1\`）。
- 同目录下 `extracted\` 为解压后的新版本，`backup\` 为更新前备份，`apply-update.log` 为更新日志。
- `%APPDATA%` 不受 OneDrive 文件夹重定向影响。

## 5. 验证

- `npm test` 全通过；`test/accio.mjs` 新增 `uploadImageDataUri` 与 `editImage` 断言（mock 网关：请求体 `access_token`/`data_uri`、`operation: IMAGE_EDIT`、`referenceImages`）。
- 预览模式无头 Chrome/CDP：横幅计算样式 `position: fixed; top: 50px; right: 14px`；左下角登录前显示“点击登录 Accio Work”、mock 登录后显示“Accio Work 已登录”；设计页选择参考图后出现预览与“基于参考图生成新图”，点击后出现生成结果提示；无 JS 异常。
- **未验证**：真实 Accio 登录与图片编辑/CDN 上传、Windows 真机更新与安装。

## 6. 已知限制

- 图片编辑依赖 Accio Work 登录，未登录不可用；无本地/其他厂商模型回退。
- 参考图仅支持 PNG/JPEG/WebP 单张，≤18MB。
- 未实现多参考图/局部重绘/遮罩。

## 资产

- `OpenAccio-0.7.1-windows-x64.zip`（便携包）
  - 大小：193,326,250 字节（184.4 MB）
  - SHA-256：`86f7b96b2602109d0d095fe6239bc38f255b066721b2ade757fece8da97429e2`
- `OpenAccio-Setup-0.7.1-x64.exe`（NSIS 安装器，**未签名**）
  - 大小：192,969,883 字节（184.0 MB）
  - SHA-256：`9fe2d22748aacc46f3e3912caec7ac26c0cfa08ce69ddffaedf717dd09a48749`
- 对应 `.sha256` 文件随 Release 一并上传。
