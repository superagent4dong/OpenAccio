(function () {
  "use strict";

  const api = window.openaccio || createMockApi();

  const AGENTS = [
    { id: "general", name: "国际站生意助手", badge: "国际站生意助手", desc: "通用电商任务：选品、运营、客服、数据整理" },
    { id: "lead", name: "团队负责人", badge: "团队负责人", desc: "拆解任务、创建任务卡、指挥专家团协作" },
    { id: "sourcing", name: "选品专家", badge: "选品专家", desc: "商品评分、供应商对比、选品结论" },
    { id: "content", name: "内容与上架专家", badge: "内容与上架专家", desc: "Listing 草稿、卖点提炼、关键词" },
    { id: "service", name: "客服与运营专家", badge: "客服与运营专家", desc: "任务跟进、店铺检查、日常简报" },
  ];

  const NAV = [
    { id: "new", label: "新任务", icon: "plus" },
    { id: "agents", label: "专家", icon: "users", badge: "上新" },
    { id: "plugins", label: "插件", icon: "plug" },
    { id: "connectors", label: "连接器", icon: "link" },
    { id: "automations", label: "自动任务", icon: "clock" },
    { id: "operations", label: "运营", icon: "chart" },
    { id: "team", label: "团队", icon: "users" },
    { id: "design", label: "设计", icon: "pen" },
    { id: "phone", label: "手机遥控电脑", icon: "phone" },
    { id: "sourcing", label: "采购", icon: "cart" },
    { id: "library", label: "资料库", icon: "book" },
    { id: "channels", label: "消息渠道", icon: "message" },
    { id: "more", label: "更多", icon: "more" },
  ];

  const TABS = [
    { id: "daily", label: "每日推荐" },
    { id: "market", label: "市场洞察" },
    { id: "shop", label: "店铺分析" },
    { id: "listing", label: "发品" },
    { id: "service", label: "客户接待" },
    { id: "image", label: "图片处理" },
    { id: "video", label: "视频" },
  ];

  const SUGGESTIONS = {
    daily: [
      "提升我的店铺星等级",
      "找今天值得跟进的咖啡包装供应商",
      "找 3 个值得小批量试卖的新品",
      "看懂店铺最近的一个变化",
      "圈出今天最值得跟进的买家",
      "找一个能改善买家接待的动作",
    ],
    market: [
      "看看我这个品类本周的市场趋势",
      "总结一下竞争对手最近的新品",
      "哪些关键词的搜索量在上涨？",
    ],
    shop: [
      "生成本周店铺经营简报",
      "检查哪些商品需要补库存",
      "找出转化率最低的三个商品",
    ],
    listing: [
      "给一个新品写 Listing 草稿",
      "优化现有商品标题和五点描述",
      "生成一套英文关键词",
    ],
    service: [
      "整理今天需要回复的买家消息",
      "起草一条催付话术",
      "找出售后风险最高的订单",
    ],
    image: [
      "给商品主图写一个拍摄脚本",
      "整理商品卖点，准备做图",
    ],
    video: [
      "写一个 15 秒商品短视频脚本",
      "列出视频拍摄需要的镜头清单",
    ],
  };

  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    plug: '<path d="M9 2v6M15 2v6M7 8h10v3a5 5 0 0 1-10 0z"/><path d="M12 16v6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.4 11.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.6L21 7H6"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    gift: '<rect x="3" y="8" width="18" height="4"/><path d="M12 8v13M5 12v9h14v-9"/><path d="M12 8c-1.5-3-6-3-6 0M12 8c1.5-3 6-3 6 0"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/>',
    send: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    arrow: '<path d="M7 17L17 7M9 7h8v8"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    minimize: '<path d="M5 12h14"/>',
    maximize: '<rect x="5" y="5" width="14" height="14" rx="1.5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    sparkle: '<path d="M12 3l1.7 5.2L19 10l-5.3 1.8L12 17l-1.7-5.2L5 10l5.3-1.8z"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.07 0l2-2a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-2 2a5 5 0 0 0 7.07 7.07l1.5-1.5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  };

  function icon(name, size) {
    const s = size || 16;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + '</svg>';
  }

  function avatarSvg(agentId, size) {
    const colors = { general: "#f08a24", lead: "#5b8def", sourcing: "#17a673", content: "#9254de", service: "#e06666" };
    let bg = colors[agentId];
    if (!bg) { const palette = ["#5b8def", "#17a673", "#9254de", "#e06666", "#f08a24", "#0ea5e9", "#d97706", "#10b981"]; let h = 0; for (const ch of String(agentId)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; bg = palette[h % palette.length]; }
    const s = size || 32;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 64 64" aria-hidden="true"><rect x="3" y="3" width="58" height="58" rx="18" fill="' + bg + '"/><rect x="15" y="20" width="34" height="24" rx="9" fill="#ffffff" opacity=".94"/><circle cx="25" cy="31" r="3.2" fill="#263238"/><circle cx="39" cy="31" r="3.2" fill="#263238"/><path d="M28 38c2.4 2 5.6 2 8 0" stroke="#263238" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M23 15l-5-4M41 15l5-4" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity=".85"/></svg>';
  }

  const state = {
    version: "0.2.0",
    platform: "win32",
    config: { apiKey: "", workspace: "", permission: "full", agent: "general", agentMode: "expert", totalTokens: 0, model: "auto", teamId: "" },
    runtime: { ready: false, kind: "missing" },
    workspaceInfo: { brandName: "", automations: [], artifacts: [], skills: [], stores: 0, tasks: 0, workspace: "" },
    sessions: [],
    currentSessionId: null,
    view: "chat",
    activeTab: "daily",
    draft: "",
    runningSessions: new Set(),
    modal: null,
    modalError: "",
    runtimeInstalling: false,
    runtimeLog: "",
    thinkingSessions: new Map(),
    showAllSessions: false,
    sessionNotice: "",
    experts: [], teams: [], expertDraft: null, teamDraft: null, expertsError: "", expertsNotice: "",
    mcpServers: [],
    mcpPolicy: { agents: {} },
    mcpNotice: "",
    alibaba: {},
    mcpDraft: null,
    alibabaDraft: { appKey: "", appSecret: "", redirectUri: "", apiBase: "", syncBase: "", authBase: "", code: "" },
    alibabaAuthInfo: null,
    alibabaNotice: "",
    library: { kind: "artifact", id: "", title: "", content: "", revision: "", editing: false, conflict: false, error: "", notice: "" },
    ops: { dashboard: null, drafts: [], queue: [], schema: { title: "", catId: "", language: "en_US", publishType: "default", version: "trade.1.1", xml: "", productId: "", fields: [], required: [], values: {}, baseXml: "", diff: null, mode: "xml" }, error: "", notice: "", busy: false },
    channels: { list: [], draft: { kind: "telegram", name: "", token: "", chatId: "", webhookUrl: "", secret: "", botToken: "", channelId: "", allowedChatIds: "", inbound: "false" }, notice: "", error: "", testResults: {} },
    team: { members: [], messages: [], tasks: [], memory: [], stats: {}, goal: "", dispatchLog: [], chatText: "", taskDraft: { title: "", assignee: "lead", priority: "p2", description: "" }, memberDraft: { name: "", role: "", description: "" }, memoryText: "", memoryTags: "", memoryResults: [], error: "", notice: "", loaded: false },
    market: { skills: [], mcp: [], connectors: [], error: "", notice: "", testResults: {}, loaded: false, remoteUrl: "", remoteIndex: null, remoteInstalled: { skills: {}, plugins: {} }, remoteLoading: false },
    accioWork: { status: null, pending: false, error: "", notice: "", loginUrl: "", gatewayTools: [], gatewayToolName: "", gatewayArgs: "{}", gatewayResult: "", gatewayBusy: false },
    media: { tab: "image", catId: "", ref: null, count: 1, prompt: "", model: "gemini-3-pro-image", aspectRatio: "1:1", resolution: "2K", duration: 8, ratio: "16:9", videoResolution: "720P", videoModel: "veo-3.1-fast-generate-001", templates: [], assets: [], selected: [], uploaded: {}, busy: false, videoTaskId: "", videoStatus: "", error: "", notice: "", facts: { product: "", scene: "", feature: "" }, templateId: "" },
    update: { info: null, downloaded: false, downloading: false, progress: 0, error: "", lastUpdate: null },
    confirm: null,
    mcpStatus: {},
  };

  function uid(prefix) { return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7); }
  function nowIso() { return new Date().toISOString(); }
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replaceAll(String.fromCharCode(39), "&#39;");
  }
  function setDeep(obj, path, value) { let cur = obj; for (let i = 0; i < path.length - 1; i += 1) { const key = path[i]; if (cur[key] === undefined || cur[key] === null || typeof cur[key] !== "object") cur[key] = /^\d+$/.test(path[i + 1]) ? [] : {}; cur = cur[key]; } cur[path[path.length - 1]] = value; }
  function formatNumber(n) { return Number(n || 0).toLocaleString("en-US"); }
  function basename(p) { const parts = String(p || "").split(/[\\/]/).filter(Boolean); return parts.length ? parts[parts.length - 1] : "工作区"; }
  function relTime(iso) {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return "";
    const m = Math.max(0, Math.floor((Date.now() - t) / 60000));
    if (m < 1) return "刚刚";
    if (m < 60) return m + "m";
    const h = Math.floor(m / 60);
    if (h < 24) return h + "h";
    const d = Math.floor(h / 24);
    if (d < 30) return d + "d";
    return Math.floor(d / 30) + "mo";
  }
  function expertList() { return (state.experts && state.experts.length) ? state.experts : AGENTS; }
  function currentTeam() { const list = state.teams || []; return list.find((t) => t.id === (state.config && state.config.teamId)) || list[0] || null; }
  function agentById(id) { const list = expertList(); return list.find((a) => a.id === id) || list.find((a) => a.id === "general") || list[0]; }
  function currentSession() { return state.sessions.find((s) => s.id === state.currentSessionId) || null; }
  function isCurrentBusy() { return Boolean(state.currentSessionId && state.runningSessions.has(state.currentSessionId)); }
  function isSessionRunning(id) { return state.runningSessions.has(id); }
  function scheduleText(s) {
    if (!s) return "未设置";
    if (s.kind === "interval") return "每 " + s.minutes + " 分钟";
    if (s.kind === "daily") return "每天 " + s.time;
    if (s.kind === "cron") return "cron " + s.expression;
    return String(s.kind);
  }
  function permissionLabel() { return state.config.permission === "workspace" ? "工作区写入" : "完全访问"; }
  function md(text) {
    const blocks = [];
    let s = esc(text || "").replace(/```([\s\S]*?)```/g, function (_m, code) { blocks.push(code); return "\u0000" + (blocks.length - 1) + "\u0000"; });
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
    return s.replace(/\u0000(\d+)\u0000/g, function (_m, i) { return "<pre><code>" + blocks[Number(i)] + "</code></pre>"; });
  }

  async function persist() {
    try { await api.saveSessions({ sessions: state.sessions }); } catch { /* ignore */ }
  }
  async function saveConfig(patch) {
    state.config = { ...state.config, ...patch };
    try { const res = await api.setConfig(patch); state.config = res.config; if (res.workspaceInfo) state.workspaceInfo = res.workspaceInfo; } catch { /* ignore */ }
  }
  function createSession() {
    const s = { id: uid("s"), title: "新任务", dshSessionId: "", agent: state.config.agent, createdAt: nowIso(), updatedAt: nowIso(), messages: [] };
    state.sessions.unshift(s);
    state.currentSessionId = s.id;
    return s;
  }
  async function newTask() {
    createSession();
    state.view = "chat";
    state.modal = null;
    state.draft = "";
    await persist();
    render();
    focusComposer();
  }
  function focusComposer() { const ta = document.querySelector(".composer textarea"); if (ta) ta.focus(); }

  function sidebarHtml() {
    const sessions = [...state.sessions].sort((a, b) => Date.parse(b.updatedAt || 0) - Date.parse(a.updatedAt || 0));
    const list = state.showAllSessions ? sessions : sessions.slice(0, 5);
    const automations = (state.workspaceInfo.automations || []).slice(0, 3);
    const aw = state.accioWork.status || {}; const au = aw.user || {}; const accioName = au.name || au.accioId || au.id || "";
    return '<aside class="sidebar">' +
      '<div class="brand-row"><div class="brand-logo">' + icon("sparkle", 17) + '</div><div class="brand-name">OpenAccio</div><div class="brand-spacer"></div><button class="icon-btn" data-action="open-settings" title="设置">' + icon("settings", 16) + '</button></div>' +
      '<div class="nav">' + NAV.map((item) => {
        const active = item.id !== "new" && state.view === item.id;
        return '<button class="nav-item' + (active ? " active" : "") + '" data-action="nav" data-view="' + item.id + '">' + icon(item.icon, 16) + '<span class="nav-label">' + item.label + '</span>' + (item.badge ? '<span class="nav-badge">' + item.badge + '</span>' : "") + '</button>';
      }).join("") + '</div>' +
      '<div class="mode-tabs"><button class="mode-tab' + (state.config.agentMode === "expert" ? " active" : "") + '" data-action="mode" data-mode="expert">专家</button><button class="mode-tab' + (state.config.agentMode === "team" ? " active" : "") + '" data-action="mode" data-mode="team">专家团</button></div>' +
      '<div class="side-scroll">' +
        '<div class="side-section"><span>自动任务</span><button data-action="nav" data-view="automations" title="查看全部">+</button></div>' +
        (automations.length ? automations.map((a) => '<button class="auto-row" data-action="nav" data-view="automations">' + (a.enabled ? '<span class="auto-dot"></span>' : '<span class="auto-dot" style="background:#c9d6cf"></span>') + '<span class="auto-name">' + esc(a.name) + '</span></button>').join("") : '<div class="auto-row" style="color:#9aa8a1">暂无自动任务</div>') +
        '<div class="group-title"><span class="avatar-dot"></span> Accio 助手</div>' +
        (list.length ? list.map((s) => '<div class="session-row-wrap' + (s.id === state.currentSessionId ? " active" : "") + '"><button class="session-row' + (s.id === state.currentSessionId ? " active" : "") + '" data-action="session" data-id="' + s.id + '"><span class="session-title">' + esc(s.title || "新任务") + '</span>' + (isSessionRunning(s.id) ? '<span class="session-running" title="运行中">●</span>' : "") + '<span class="session-time">' + relTime(s.updatedAt) + '</span></button><button class="session-del" data-action="session-delete" data-id="' + s.id + '" title="删除会话并提取重点到记忆">×</button></div>').join("") : '<div class="session-row" style="color:#9aa8a1">还没有会话</div>') +
        (state.sessionNotice ? '<div class="session-notice">' + esc(state.sessionNotice) + '</div>' : "") +
        (sessions.length > 5 ? '<button class="expand-link" data-action="toggle-sessions">' + (state.showAllSessions ? "收起" : "展开") + '</button>' : "") +
      '</div>' +
      '<div class="user-card"><button class="user-avatar user-account-btn" data-action="account-accio" title="Accio Work 账号">' + (aw.loggedIn ? "A" : "O") + '</button><button class="user-meta user-account-btn" data-action="account-accio" title="Accio Work 账号"><div class="user-name">' + esc(aw.loggedIn ? (accioName || "Accio Work") : "未登录 Accio Work") + '</div><div class="user-sub">' + (aw.loggedIn ? "Accio Work 已登录 · 点击查看" : "点击登录 Accio Work") + '</div></button><div class="user-icons"><button class="icon-btn" data-action="nav" data-view="channels" title="消息渠道">' + icon("message", 15) + '</button><button class="icon-btn" data-action="open-settings" title="设置">' + icon("settings", 15) + '</button></div></div>' +
      '</aside>';
  }

  function topbarHtml() {
    return '<div class="topbar">' +
      '<button class="top-chip" data-action="open-settings" title="累计 Token 用量（所有会话累计，本地保存）">' + icon("gift", 15) + '<span>' + formatNumber(state.config.totalTokens) + '</span></button>' +
      '<div class="win-controls">' +
        '<button class="win-btn" data-action="minimize" title="最小化">' + icon("minimize", 14) + '</button>' +
        '<button class="win-btn" data-action="maximize" title="最大化">' + icon("maximize", 13) + '</button>' +
        '<button class="win-btn close" data-action="close" title="关闭">' + icon("close", 14) + '</button>' +
      '</div></div>';
  }

  function folderRowsHtml() {
    const brand = state.workspaceInfo.brandName || basename(state.config.workspace);
    return '<div class="folder-row"><button class="folder-btn" data-action="choose-workspace">' + icon("folder", 14) + ' 选择文件夹</button><span class="linked">已关联 <b>' + esc(brand) + '</b></span></div>' +
      '<div class="workdir-row"><button class="workdir" data-action="choose-workspace" title="' + esc(state.config.workspace) + '">' + icon("folder", 14) + '<span>在此切换工作目录</span>' + icon("chevron", 12) + '</button><span class="smart">' + icon("sparkle", 14) + ' 智能接待</span></div>';
  }

  function composerHtml() {
    const agent = agentById(state.config.agent);
    const busy = isCurrentBusy();
    const canSend = state.draft.trim() !== "" && !busy;
    return '<div class="composer"><textarea placeholder="给 ' + esc(agent.name) + ' 派活，它能胜任大部分日常任务。输入 “/” 唤起快捷选项 · 输入 “@” 引用文件">' + esc(state.draft) + '</textarea>' +
      '<div class="composer-bar">' +
        '<button class="icon-btn" data-action="new-task" title="新任务">' + icon("plus", 17) + '</button>' +
        '<button class="chip agent-chip" data-action="nav" data-view="agents"><span class="mini-avatar">' + avatarSvg(agent.id, 20) + '</span><span>' + esc(state.config.agentMode === "team" && currentTeam() ? "专家团 · " + currentTeam().name : agent.name) + '</span>' + icon("chevron", 11) + '</button>' +
        '<button class="chip" data-action="toggle-permission" title="点击切换权限">' + permissionLabel() + ' ' + icon("chevron", 11) + '</button>' +
        '<div class="spacer"></div>' +
        '<button class="chip" data-action="open-settings" title="模型由 DSH 配置决定">自动 ' + icon("chevron", 11) + '</button>' +
        '<button class="icon-btn" data-action="noop" title="语音输入（暂未接入）">' + icon("mic", 16) + '</button>' +
        (busy
          ? '<button class="send-btn stop" data-action="cancel" title="停止">' + icon("stop", 15) + '</button>'
          : '<button class="send-btn" data-action="send" title="发送 (Enter)"' + (canSend ? "" : " disabled") + '>' + icon("send", 16) + '</button>') +
      '</div></div>';
  }

  function heroHtml() {
    const agent = agentById(state.config.agent);
    return '<div class="hero"><div class="hero-avatar">' + avatarSvg(agent.id, 72) + '</div><div><div class="hero-badge">' + esc(agent.badge) + '</div><h1>老板，今天从哪里开始做起？</h1></div></div>';
  }

  function suggestionsHtml() {
    const items = SUGGESTIONS[state.activeTab] || SUGGESTIONS.daily;
    return '<div class="tabs">' + TABS.map((t) => '<button class="tab' + (state.activeTab === t.id ? " active" : "") + '" data-action="tab" data-tab="' + t.id + '">' + t.label + '</button>').join("") + '</div>' +
      '<div class="suggestions">' + items.map((text) => '<button class="suggestion" data-action="suggestion" data-text="' + esc(text) + '"><span class="suggestion-icon">' + icon("sparkle", 14) + '</span><span class="suggestion-text">' + esc(text) + '</span><span class="suggestion-arrow">' + icon("arrow", 14) + '</span></button>').join("") + '</div>' +
      '<div class="disclaimer">内容由 AI 生成，请始终核实其中重要信息，可能存在偏差。<br>工具调用与数据写入都发生在你的本机工作目录。</div>';
  }

  function assistantHtml(m, session) {
    const agent = agentById(session.agent || state.config.agent);
    const tools = m.tools || [];
    return '<div class="msg assistant"><div class="msg-avatar">' + avatarSvg(agent.id, 32) + '</div><div class="msg-body"><div class="msg-name">' + esc(agent.name) + '</div><div class="msg-text">' + md(m.content) + '</div>' +
      (tools.length ? '<div class="tool-row">' + tools.map((t) => '<span class="tool-chip ' + (t.status || "") + '">' + icon("sparkle", 11) + ' ' + esc(t.name) + (t.status === "running" ? " …" : t.status === "failed" ? " ✕" : " ✓") + '</span>').join("") + '</div>' : "") +
      '</div></div>';
  }

  function chatViewHtml() {
    const session = currentSession();
    const messages = session ? session.messages : [];
    if (messages.length === 0) {
      return '<div class="stage">' + heroHtml() + composerHtml() + folderRowsHtml() + suggestionsHtml() + '</div>';
    }
    const last = messages[messages.length - 1];
    const showTyping = isCurrentBusy() && !(last && last.role === "assistant" && last.content);
    return '<div class="stage"><div class="messages">' +
      messages.map((m) => m.role === "user" ? '<div class="msg user"><div class="bubble">' + esc(m.content).replace(/\n/g, "<br>") + '</div></div>' : assistantHtml(m, session)).join("") +
      (showTyping ? '<div class="typing"><i></i><i></i><i></i> ' + esc(state.thinkingSessions.get(state.currentSessionId) || "正在处理…") + '</div>' : "") +
      '</div><div class="chat-composer">' + composerHtml() + folderRowsHtml() + '</div></div>';
  }

  function pageHead(title, desc) { return '<div class="page-head"><h1>' + esc(title) + '</h1><p>' + esc(desc) + '</p></div>'; }
  function statCard(label, value) { return '<div class="card"><div class="hint">' + esc(label) + '</div><div style="font-size:22px;font-weight:700;margin-top:4px">' + esc(String(value == null ? 0 : value)) + '</div></div>'; }

  function getPath(obj, path) { let cur = obj; for (const seg of path) { if (cur === null || cur === undefined) return undefined; cur = /^\d+$/.test(seg) ? cur[Number(seg)] : cur[seg]; } return cur; }
  function parseSchemaPath(text) { return String(text || "").split("/").filter(function (x) { return x !== ""; }); }
  function schemaValueAt(path) { return getPath(state.ops.schema.values || {}, parseSchemaPath(path)); }
  function schemaFieldHtml(field, path, depth) {
    if (!field || field.type === "label") return "";
    const value = schemaValueAt(path);
    const pad = 'style="margin-left:' + Math.min(36, depth * 12) + 'px"';
    const label = '<div class="schema-label">' + esc(field.name || field.id) + ' <span class="pill">' + esc(field.id) + '</span>' + (field.required ? ' <span class="pill warn">必填</span>' : "") + '</div>';
    if (field.type === "complex") {
      return '<div class="schema-group" ' + pad + '>' + label + (field.children || []).map(function (child) { return schemaFieldHtml(child, path + "/" + child.id, depth + 1); }).join("") + '</div>';
    }
    if (field.type === "multiComplex") {
      const items = Array.isArray(value) ? value : value && typeof value === "object" ? [value] : [];
      return '<div class="schema-group" ' + pad + '>' + label +
        (items.length ? items.map(function (_item, index) { return '<div class="schema-item"><div class="row"><span class="hint">第 ' + (index + 1) + ' 项</span><button class="btn small" data-action="schema-remove-item" data-path="' + esc(path + "/" + index) + '">删除</button></div>' + (field.children || []).map(function (child) { return schemaFieldHtml(child, path + "/" + index + "/" + child.id, depth + 1); }).join("") + '</div>'; }).join("") : '<div class="hint">尚未添加项目</div>') +
        '<button class="btn small" data-action="schema-add-item" data-path="' + esc(path) + '">添加一项</button></div>';
    }
    if (field.type === "multiCheck") {
      const selected = Array.isArray(value) ? value.map(String) : value ? [String(value)] : [];
      return '<div class="schema-group" ' + pad + '>' + label + '<div class="schema-options">' + (field.options || []).map(function (opt) { return '<label class="schema-check"><input type="checkbox" data-schema-path="' + esc(path) + '" data-schema-multi="true" value="' + esc(opt.value) + '"' + (selected.indexOf(String(opt.value)) >= 0 ? " checked" : "") + ' /> ' + esc(opt.displayName || opt.value) + '</label>'; }).join("") + '</div></div>';
    }
    if (field.type === "singleCheck") {
      const v = value === undefined || value === null ? "" : String(value);
      return '<div class="field" ' + pad + '>' + label + '<select data-schema-path="' + esc(path) + '"><option value="">请选择</option>' + (field.options || []).map(function (opt) { return '<option value="' + esc(opt.value) + '"' + (v === String(opt.value) ? " selected" : "") + '>' + esc(opt.displayName || opt.value) + '</option>'; }).join("") + '</select></div>';
    }
    if (field.type === "multiInput") {
      const text = Array.isArray(value) ? value.join("\n") : value === undefined || value === null ? "" : String(value);
      return '<div class="field" ' + pad + '>' + label + '<textarea data-schema-path="' + esc(path) + '" data-schema-list="true" rows="2">' + esc(text) + '</textarea></div>';
    }
    const attributed = field.id.indexOf("scImages_") === 0 || (value && typeof value === "object" && Object.prototype.hasOwnProperty.call(value, "__value__"));
    let display = "";
    if (attributed) { if (value && typeof value === "object") display = String(value.__value__ || "") + ((value.__attrs__ || {}).fileId ? "|" + value.__attrs__.fileId : ""); else display = String(value || ""); }
    else display = value === undefined || value === null ? "" : String(value);
    return '<div class="field" ' + pad + '>' + label + '<input data-schema-path="' + esc(path) + '"' + (attributed ? ' data-schema-attributed="true"' : '') + ' value="' + esc(display) + '" placeholder="' + (attributed ? "图片 URL|fileId（来自图片上传接口）" : (field.valueType === "url" ? "https://..." : "填写 " + (field.name || field.id))) + '" /></div>';
  }

  function viewHtml() {
    if (state.view === "chat") return chatViewHtml();
    if (state.view === "agents") {
      const mode = state.config.agentMode === "team" ? "team" : "expert";
      const exps = expertList(); const teams = state.teams || [];
      const err = state.expertsError ? '<div class="alert">' + esc(state.expertsError) + '</div>' : "";
      const note = state.expertsNotice ? '<div class="alert ok">' + esc(state.expertsNotice) + '</div>' : "";
      let editor = "";
      if (state.expertDraft) {
        const d = state.expertDraft;
        editor = '<div class="card" style="margin-bottom:12px"><h3>' + (d.isNew ? "新建专家" : "编辑专家") + '</h3><div class="row" style="gap:8px;flex-wrap:wrap"><input style="width:200px" data-field="expertDraft.name" value="' + esc(d.name || "") + '" placeholder="名称" /><input style="width:200px" data-field="expertDraft.badge" value="' + esc(d.badge || "") + '" placeholder="徽标/头衔（可选）" /></div><div class="field" style="margin-top:8px"><label>简介</label><input data-field="expertDraft.desc" value="' + esc(d.desc || "") + '" placeholder="一句话说明职责" /></div><div class="field"><label>技能（逗号分隔）</label><input data-field="expertDraft.skillsText" value="' + esc(d.skillsText || "") + '" placeholder="如：Listing, 关键词, 标题" /></div><div class="field"><label>系统提示词 / 角色指令</label><textarea rows="5" data-field="expertDraft.prompt" placeholder="这个专家的工作方式、输出要求、禁止事项">' + esc(d.prompt || "") + '</textarea></div><div class="row" style="margin-top:8px"><button class="btn small primary" data-action="expert-save">保存专家</button><button class="btn small" data-action="expert-cancel">取消</button>' + (d.builtin ? '<span class="hint">内置专家不可删除，可修改提示词与描述</span>' : '') + '</div></div>';
      }
      if (state.teamDraft) {
        const d = state.teamDraft;
        const leadOptions = exps.map(function (e) { return '<option value="' + esc(e.id) + '"' + (d.lead === e.id ? " selected" : "") + '>' + esc(e.name) + '</option>'; }).join("");
        editor += '<div class="card" style="margin-bottom:12px"><h3>' + (d.isNew ? "新建专家团" : "编辑专家团") + '</h3><div class="row" style="gap:8px;flex-wrap:wrap"><input style="width:260px" data-field="teamDraft.name" value="' + esc(d.name || "") + '" placeholder="专家团名称" /><select data-field="teamDraft.lead" style="width:180px">' + leadOptions + '</select><select data-field="teamDraft.mode" style="width:150px"><option value="sequential"' + (d.mode === "parallel" ? "" : " selected") + '>顺序推进</option><option value="parallel"' + (d.mode === "parallel" ? " selected" : "") + '>并行拆分</option></select></div><div class="field" style="margin-top:8px"><label>简介</label><input data-field="teamDraft.description" value="' + esc(d.description || "") + '" placeholder="这个专家团负责什么" /></div><div class="field"><label>团队成员（负责人自动加入）</label><div class="row" style="gap:10px;flex-wrap:wrap">' + exps.map(function (e) { const checked = (d.members || []).indexOf(e.id) >= 0; return '<label class="hint"><input type="checkbox" data-team-member="' + esc(e.id) + '"' + (checked ? " checked" : "") + ' /> ' + esc(e.name) + '</label>'; }).join("") + '</div></div><div class="field"><label>团队指令（可选）</label><textarea rows="3" data-field="teamDraft.prompt" placeholder="协作方式、交付格式、禁止事项">' + esc(d.prompt || "") + '</textarea></div><div class="row" style="margin-top:8px"><button class="btn small primary" data-action="team-save">保存专家团</button><button class="btn small" data-action="team-cancel">取消</button></div></div>';
      }
      let body;
      if (mode === "team") {
        body = teams.length ? '<div class="card-grid">' + teams.map(function (t) {
          const members = (t.members || []).map(function (id) { return agentById(id); });
          const active = currentTeam() && currentTeam().id === t.id;
          return '<div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="row"><div class="grow"><h3>' + esc(t.name) + '</h3><p>' + esc(t.description || "") + '</p></div><span class="pill' + (active ? "" : " off") + '">' + (active ? "使用中" : "未使用") + '</span></div><div class="row" style="gap:4px;flex-wrap:wrap">' + members.map(function (m) { return '<span class="chip" style="font-size:11px">' + esc(m.name) + '</span>'; }).join("") + '</div><div class="hint">负责人：' + esc(agentById(t.lead).name) + ' · ' + (t.mode === "parallel" ? "并行拆分" : "顺序推进") + '</div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px"><button class="btn small primary" data-action="team-select" data-id="' + esc(t.id) + '"' + (active ? " disabled" : "") + '>' + (active ? "当前专家团" : "使用此专家团") + '</button><button class="btn small" data-action="team-edit" data-id="' + esc(t.id) + '">编辑</button><button class="btn small" data-action="team-delete" data-id="' + esc(t.id) + '">删除</button></div></div>';
        }).join("") + '</div>' : '<div class="empty">还没有专家团</div>';
      } else {
        body = '<div class="card-grid">' + exps.map(function (a) {
          const sel = state.config.agent === a.id;
          return '<div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="row"><span class="mini-avatar" style="width:34px;height:34px;border-radius:10px">' + avatarSvg(a.id, 34) + '</span><div class="grow"><h3>' + esc(a.name) + '</h3><p>' + esc(a.desc || "") + '</p></div></div>' + (Array.isArray(a.skills) && a.skills.length ? '<div class="hint">' + esc(a.skills.join(" · ")) + '</div>' : "") + (a.prompt ? '<div class="hint" style="opacity:.85">' + esc(String(a.prompt).slice(0, 60)) + '</div>' : "") + '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:auto"><button class="btn small' + (sel ? "" : " primary") + '" data-action="agent" data-id="' + esc(a.id) + '"' + (sel ? " disabled" : "") + '>' + (sel ? "使用中" : "使用此专家") + '</button><button class="btn small" data-action="expert-edit" data-id="' + esc(a.id) + '">编辑</button>' + (a.builtin ? '<span class="pill off">内置</span>' : '<button class="btn small" data-action="expert-delete" data-id="' + esc(a.id) + '">删除</button>') + '</div></div>';
        }).join("") + '</div>';
      }
      return '<div class="stage page">' + pageHead("专家与专家团", "选择专家或专家团接手任务；可自定义专家提示词与专家团成员。专家团模式会把团队名册与协作方式注入对话。") + err + note +
        '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><button class="btn small' + (mode === "expert" ? " primary" : "") + '" data-action="mode" data-mode="expert">专家</button><button class="btn small' + (mode === "team" ? " primary" : "") + '" data-action="mode" data-mode="team">专家团</button><div class="spacer"></div>' + (mode === "team" ? '<button class="btn small primary" data-action="team-new">新建专家团</button>' : '<button class="btn small primary" data-action="expert-new">新建专家</button>') + '</div>' +
        editor + body + '</div>';
    }
    if (state.view === "plugins") {
      const caps = [
        ["文件与目录", "读取、写入、搜索工作区文件", "内置"],
        ["PowerShell", "Windows 下由 DSH 提供的 shell 工具", "内置"],
        ["网页搜索与抓取", "web_search / web_fetch", "内置"],
        ["技能 Skills", "SKILL.md 技能包与本地技能目录", "已启用"],
        ["MCP 连接器", "在「连接器」页配置，写入 DSH profile", "可配置"],
        ["子智能体与团队", "subagent / agent-team 任务协作", "内置"],
        ["定时任务", "本地 automations + tick 触发", "已启用"],
        ["电商工具包", "accio_* / alibaba_* 工具（选品、上架、阿里国际站）", "已启用"],
      ];
      const m = state.market;
      return '<div class="stage page">' + pageHead("插件与市场", "这些能力由 OpenAccio bundle 与 DeepSeek Harness 组合提供；技能与 MCP 预设可直接安装。") +
        (m.error ? '<div class="alert">' + esc(m.error) + '</div>' : "") + (m.notice ? '<div class="alert ok">' + esc(m.notice) + '</div>' : "") +
        '<div class="card-grid" style="margin-bottom:12px">' + caps.map((c) => '<div class="card"><h3>' + esc(c[0]) + '</h3><p>' + esc(c[1]) + '</p><div class="meta"><span class="pill">' + esc(c[2]) + '</span></div></div>').join("") + '</div>' +
        (function () { const rm = state.market; const idx = rm.remoteIndex; const inst = rm.remoteInstalled || { skills: {}, plugins: {} }; const row = function (kind, item) { const done = inst[kind] && inst[kind][item.id]; const up = done && done.version && done.version !== item.version; return '<div class="list-row"><div class="grow"><div class="title">' + esc(item.name) + ' <span class="pill' + (done ? "" : " off") + '">' + (done ? "已安装 v" + esc(done.version) : "未安装") + '</span><span class="hint"> v' + esc(item.version || "0.0.0") + '</span></div><div class="sub">' + esc(item.description || "") + '</div></div><button class="btn small primary" data-action="market-remote-install" data-kind="' + esc(kind) + '" data-id="' + esc(item.id) + '">' + (up ? "更新" : done ? "重装" : "安装") + '</button><button class="btn small" data-action="market-remote-uninstall" data-kind="' + esc(kind) + '" data-id="' + esc(item.id) + '"' + (done ? "" : " disabled") + '>卸载</button></div>'; }; return '<div class="card" style="margin-bottom:12px"><h3>远程市场</h3><div class="hint">从索引 URL 拉取技能与插件包并安装到工作区（.openaccio/skills、.openaccio/plugins）。插件包由 OpenAccio 管理，不会自动注入 DSH 插件加载器。</div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><input class="grow" data-field="market.remoteUrl" value="' + esc(rm.remoteUrl || "") + '" placeholder="https://raw.githubusercontent.com/.../index.json" /><button class="btn small primary" data-action="market-remote-refresh"' + (rm.remoteLoading ? " disabled" : "") + '>' + (rm.remoteLoading ? "拉取中…" : "保存并刷新") + '</button></div>' + (!idx ? '<div class="hint" style="margin-top:6px">尚未拉取远程市场索引；点击“保存并刷新”。</div>' : '<div style="margin-top:8px"><h4 style="margin:0 0 4px">技能（' + idx.skills.length + '）</h4>' + (idx.skills.length ? idx.skills.map(function (it) { return row("skills", it); }).join("") : '<div class="hint">无</div>') + '<h4 style="margin:8px 0 4px">插件包（' + idx.plugins.length + '）</h4>' + (idx.plugins.length ? idx.plugins.map(function (it) { return row("plugins", it); }).join("") : '<div class="hint">无</div>') + '</div>') + '</div>'; })() +
        '<div class="card" style="margin-bottom:12px"><h3>技能市场</h3>' + ((m.skills || []).length ? m.skills.map(function (s) { return '<div class="list-row"><div class="grow"><div class="title">' + esc(s.name) + ' <span class="pill' + (s.installed ? "" : " off") + '">' + (s.installed ? "已安装" : "未安装") + '</span></div><div class="sub">' + esc(s.description) + '</div></div><button class="btn small' + (s.installed ? "" : " primary") + '" data-action="market-install-skill" data-id="' + esc(s.id) + '"' + (s.installed ? " disabled" : "") + '>安装</button><button class="btn small" data-action="market-uninstall-skill" data-id="' + esc(s.id) + '"' + (s.installed ? "" : " disabled") + '>卸载</button></div>'; }).join("") : '<div class="empty" style="padding:16px">暂无技能</div>') + '</div>' +
        '<div class="card" style="margin-bottom:12px"><h3>MCP 预设</h3>' + ((m.mcp || []).length ? m.mcp.map(function (p) { return '<div class="list-row"><div class="grow"><div class="title">' + esc(p.name) + ' <span class="pill' + (p.installed ? "" : " off") + '">' + (p.installed ? "已安装" : "未安装") + '</span></div><div class="sub">' + esc(p.description) + '</div></div><button class="btn small primary" data-action="' + (p.action === "sbroenne" ? "mcp-install-sbroenne" : "mcp-add-cursortouch") + '"' + (p.installed ? " disabled" : "") + '>安装</button></div>'; }).join("") : '<div class="empty" style="padding:16px">暂无 MCP 预设</div>') + '</div>' +
        '<div class="card"><h3>平台连接器</h3>' + ((m.connectors || []).length ? m.connectors.map(function (c) {
          const pill = c.status === "implemented" ? "已实现" : c.status === "config" ? "仅配置/测试" : "规划中";
          const cls = c.status === "implemented" ? "" : c.status === "config" ? " warn" : " off";
          if (c.id === "alibaba") return '<div class="list-row"><div class="grow"><div class="title">' + esc(c.name) + ' <span class="pill">' + pill + '</span></div><div class="sub">' + esc(c.note) + '</div></div><button class="btn small" data-action="nav" data-view="connectors">打开连接器</button></div>';
          const secretFields = c.id === "shopify" ? [["accessToken", "Shopify Admin API access token"]] : c.id === "woocommerce" ? [["consumerKey", "WooCommerce Consumer Key"], ["consumerSecret", "WooCommerce Consumer Secret"]] : [];
          const liveButtons = secretFields.length ? '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">' + secretFields.map(function (sf) { return '<input type="password" autocomplete="off" style="min-width:230px" data-connector-secret="' + esc(c.id) + '.' + esc(sf[0]) + '" placeholder="' + esc(sf[1]) + '" />'; }).join("") + '<button class="btn small" data-action="market-save-secret" data-id="' + esc(c.id) + '">保存密钥（加密）</button></div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn small" data-action="market-fetch-products" data-id="' + esc(c.id) + '">读取商品</button><button class="btn small" data-action="market-fetch-orders" data-id="' + esc(c.id) + '">读取订单</button><button class="btn small" data-action="market-create-draft" data-id="' + esc(c.id) + '">创建草稿</button></div>' : "";
          return '<div class="card" style="margin:8px 0;background:#fbfcfa"><div class="row"><div class="grow"><div class="title">' + esc(c.name) + ' <span class="pill' + cls + '">' + pill + '</span></div><div class="sub">' + esc(c.note) + '</div></div></div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">' + (c.fields || []).map(function (field) { return '<input style="min-width:180px" data-connector-field="' + esc(c.id) + '.' + esc(field.key) + '" value="' + esc((c.config || {})[field.key] || "") + '" placeholder="' + esc(field.label + (field.placeholder ? "（" + field.placeholder + "）" : "")) + '" />'; }).join("") + '<button class="btn small" data-action="market-save-connector" data-id="' + esc(c.id) + '">保存配置</button><button class="btn small" data-action="market-test-connector" data-id="' + esc(c.id) + '">测试连接</button></div>' + liveButtons + (m.testResults && m.testResults[c.id] ? '<div class="hint" style="margin-top:4px;white-space:pre-wrap">' + esc(JSON.stringify(m.testResults[c.id]).slice(0, 1500)) + '</div>' : "") + '</div>';
        }).join("") : '<div class="empty" style="padding:16px">暂无连接器</div>') + '</div></div>';
    }
    if (state.view === "connectors") {
      const mcp = state.mcpServers || [];
      const ali = state.alibaba || {};
      const status = ali.authorized ? "已授权" : ali.configured ? "未授权" : "未配置";
      const aw = state.accioWork; const ast = aw.status || {}; const au = ast.user || {}; const gw = ast.gateway || {}; const gwTools = aw.gatewayTools || [];
      const accioCard = '<div class="card" style="margin-bottom:14px"><div class="row"><div class="grow"><h3>Accio Work 账号</h3><p>使用 Accio Work 账户登录；登录后可调用 Accio 的图片/视频模型。若本机安装了 Accio Work 并已登录，还可通过其本地网关调用 seller tools 操作阿里国际站后台。</p></div><span class="pill' + (ast.loggedIn ? "" : " warn") + '">' + (ast.loggedIn ? "已登录" : "未登录") + '</span></div>' +
        (aw.error ? '<div class="alert">' + esc(aw.error) + '</div>' : "") + (aw.notice ? '<div class="alert ok">' + esc(aw.notice) + '</div>' : "") +
        (ast.loggedIn ? '<div class="hint">当前账号：' + esc(au.name || au.accioId || au.id || "Accio 用户") + (au.email ? " · " + esc(au.email) : "") + (ast.expiresAt ? " · token 到期 " + esc(new Date(ast.expiresAt).toLocaleString()) : "") + '</div>' : "") +
        '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">' +
          (!ast.loggedIn ? '<button class="btn small primary" data-action="accio-login"' + (aw.pending ? " disabled" : "") + '>' + (aw.pending ? "等待浏览器登录…" : "登录 Accio Work") + '</button>' : '<button class="btn small" data-action="accio-logout">退出 Accio Work</button><button class="btn small" data-action="accio-refresh">刷新 token</button>') +
          '<button class="btn small" data-action="accio-status">刷新状态</button>' +
        '</div>' +
        (aw.pending ? '<div class="hint" style="margin-top:6px">浏览器已打开 Accio 登录页；完成登录后此卡片会自动更新。</div>' : "") +
        '<div class="card" style="margin-top:12px;background:#fbfcfa"><div class="row"><div class="grow"><h4 style="margin:0">Accio Work 本地网关</h4><div class="sub">' + (gw.available ? "已发现网关：" + esc(gw.url) + (gw.accountName ? " · " + esc(gw.accountName) : "") : esc(gw.reason || "未发现本地网关")) + '</div>' + (gw.alibabaAccounts && gw.alibabaAccounts.length ? '<div class="hint">已连接阿里账户：' + esc(gw.alibabaAccounts.join("、")) + '</div>' : "") + '</div><button class="btn small" data-action="accio-gateway-tools"' + (aw.gatewayBusy ? " disabled" : "") + '>' + (aw.gatewayBusy ? "加载中…" : "加载 seller tools") + '</button></div>' +
          (gwTools.length ? '<div class="field" style="margin-top:8px"><label>Accio 网关工具（' + gwTools.length + '）</label><select data-field="accioWork.gatewayToolName">' + gwTools.map(function (t) { return '<option value="' + esc(t.name) + '"' + (aw.gatewayToolName === t.name ? " selected" : "") + '>' + esc(t.name) + (t.description ? " — " + esc(t.description.slice(0, 80)) : "") + '</option>'; }).join("") + '</select></div><div class="field"><label>参数 JSON</label><textarea data-field="accioWork.gatewayArgs" rows="3">' + esc(aw.gatewayArgs || "{}") + '</textarea></div><button class="btn small primary" data-action="accio-gateway-call"' + (aw.gatewayBusy ? " disabled" : "") + '>调用网关工具</button>' + (aw.gatewayResult ? '<pre class="diff" style="margin-top:8px">' + esc(String(aw.gatewayResult).slice(0, 4000)) + '</pre>' : "") : '<div class="hint" style="margin-top:8px">点击“加载 seller tools”查看 Accio Work 提供的阿里国际站工具。</div>') +
        '</div></div>';
      const policyAgents = state.mcpPolicy && state.mcpPolicy.agents ? state.mcpPolicy.agents : {};
      const policyCard = '<div class="card" style="margin-top:14px"><h3>MCP 按 Agent 绑定与工具白名单</h3><div class="hint">未勾选“限制”的 Agent 默认可用全部已启用 MCP。限制后只挂载勾选的 MCP；工具白名单填 JSON：{"mcp-serverId":["toolA"]}（仅 stdio 服务支持工具级白名单，留空表示该服务全部工具）。保存后在下一轮对话生效。</div>' +
        (mcp.length === 0 ? '<div class="hint" style="margin-top:6px">请先添加 MCP 连接器。</div>' :
          expertList().map(function (a) {
            const entry = policyAgents[a.id] || { servers: [], allowTools: {} };
            const restricted = Object.prototype.hasOwnProperty.call(policyAgents, a.id);
            return '<div class="card" style="margin-top:8px;background:#fbfcfa"><div class="row"><div class="grow"><b>' + esc(a.name) + '</b> <span class="hint">' + esc(a.id) + ' · ' + (restricted ? "已限制" : "默认全部") + '</span></div><label class="hint"><input type="checkbox" data-mcp-restrict="' + esc(a.id) + '"' + (restricted ? " checked" : "") + ' /> 限制</label></div><div class="row" style="gap:10px;flex-wrap:wrap;margin-top:6px">' + mcp.map(function (s) { const checked = restricted && (entry.servers || []).indexOf(s.id) >= 0; return '<label class="hint"><input type="checkbox" data-mcp-agent="' + esc(a.id) + '" data-mcp-server="' + esc(s.id) + '"' + (checked ? " checked" : "") + ' /> ' + esc(s.name) + '</label>'; }).join("") + '</div><textarea rows="2" style="margin-top:6px" data-mcp-allow="' + esc(a.id) + '" placeholder="JSON：{&quot;mcp-xxx&quot;:[&quot;toolA&quot;]}">' + esc(JSON.stringify(entry.allowTools || {})) + '</textarea></div>';
          }).join("")) +
        '<div class="row" style="margin-top:8px"><button class="btn small primary" data-action="mcp-policy-save">保存 MCP 绑定</button>' + (state.mcpNotice ? '<span class="hint">' + esc(state.mcpNotice) + '</span>' : "") + '</div></div>';
      return '<div class="stage page">' + pageHead("连接器", "连接阿里国际站、Accio Work 与 MCP 服务；配置保存后下一轮对话生效。") + accioCard +
        '<div class="card" style="margin-bottom:14px"><div class="row"><div class="grow"><h3>阿里国际站（ICBU）</h3><p>OAuth 授权后可读取商品/订单/类目、上传图片、按 schema 创建商品草稿；正式发布需二次确认并记审计。</p></div><span class="pill' + (ali.authorized ? "" : " warn") + '">' + status + '</span></div><div class="meta"><button class="btn small primary" data-action="alibaba-open">配置 / 授权</button>' + (ali.configured ? '<button class="btn small" data-action="alibaba-test">测试连接</button>' : "") + '</div></div>' +
        '<div class="card"><div class="row"><div class="grow"><h3>MCP 连接器</h3><p>本地 stdio 或远端 streamable-http；保存后写入 DSH profile，下一轮对话生效。桌面 UI 自动化 MCP（sbroenne / CursorTouch）可一键添加。</p></div><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small" data-action="mcp-install-sbroenne">安装 sbroenne Windows MCP</button><button class="btn small" data-action="mcp-add-cursortouch">添加 CursorTouch（需 uv）</button><button class="btn small primary" data-action="mcp-new">添加 MCP</button></div></div>' +
        (mcp.length === 0 ? '<div class="empty" style="padding:24px 8px"><div class="big">还没有 MCP 连接器</div><p>点击「添加 MCP」配置第一个服务。</p></div>' :
          mcp.map(function (m) {
            const target = m.transport === "stdio" ? (m.command + " " + (m.args || []).join(" ")) : (m.url || "");
            const st = state.mcpStatus[m.id] || { status: "idle" };
            const stText = st.status === "ok" ? ("已连接 · " + (st.tools || []).length + " 个工具") : st.status === "testing" ? "测试中…" : st.status === "error" ? "连接失败" : "未测试";
            const stClass = st.status === "ok" ? "" : st.status === "error" ? " warn" : " off";
            return '<div class="list-row"><div class="grow"><div class="title">' + esc(m.name) + ' <span class="pill' + (m.enabled === false ? " off" : "") + '">' + (m.enabled === false ? "已停用" : "已启用") + '</span> <span class="pill' + stClass + '">' + esc(stText) + '</span></div><div class="sub">' + esc(target) + (st.status === "error" && st.error ? " · " + esc(st.error) : "") + '</div></div><button class="btn small" data-action="mcp-test" data-id="' + esc(m.id) + '"' + (m.enabled === false ? " disabled" : "") + '>测试</button><button class="btn small" data-action="mcp-edit" data-id="' + esc(m.id) + '">编辑</button><button class="switch' + (m.enabled !== false ? " on" : "") + '" data-action="mcp-toggle" data-id="' + esc(m.id) + '" title="启用/停用"></button><button class="btn small" data-action="mcp-delete" data-id="' + esc(m.id) + '">删除</button></div>';
          }).join("")) +
        '</div>' + policyCard + '</div>';
    }
    if (state.view === "automations") {
      const list = state.workspaceInfo.automations || [];
      return '<div class="stage page">' + pageHead("自动任务", "定时任务保存在工作区的 .openaccio/automations.json，可由 Windows 任务计划或 openaccio tick 触发。") +
        (list.length === 0 ? '<div class="empty"><div class="big">还没有自动任务</div><p>在对话里告诉专家：「每天 9 点生成店铺简报」。</p></div>' : '<div>' + list.map((a) => '<div class="list-row"><div class="grow"><div class="title">' + esc(a.name) + '</div><div class="sub">' + esc(scheduleText(a.schedule)) + ' · 下次 ' + esc(a.nextRunAt || "-") + ' · 已运行 ' + (a.runCount || 0) + ' 次</div></div><button class="switch' + (a.enabled ? " on" : "") + '" data-action="automation" data-id="' + a.id + '" data-enabled="' + (a.enabled ? "true" : "false") + '" title="启用/暂停"></button></div>').join("") + '</div>') + '</div>';
    }
    if (state.view === "design") {
      const m = state.media; const aw = state.accioWork.status || {}; const loggedIn = Boolean(aw.loggedIn);
      const templateOptions = (m.templates || []).map(function (t) { return '<option value="' + esc(t.id) + '"' + (m.templateId === t.id ? " selected" : "") + '>' + esc(t.name) + ' · ' + esc(t.kind === "video" ? "视频" : "图片") + '</option>'; }).join("");
      const assets = m.assets || [];
      const selected = m.selected || [];
      const assetHtml = assets.length ? assets.map(function (a) {
        const isSel = selected.indexOf(a.name) >= 0; const up = m.uploaded && m.uploaded[a.name];
        const preview = a.kind === "video" ? '<video src="' + esc(a.fileUrl || "") + '" controls style="width:100%;border-radius:8px;background:#111"></video>' : '<img src="' + esc(a.fileUrl || "") + '" alt="" style="width:100%;border-radius:8px;display:block" />';
        return '<div class="media-card" style="border:1px solid ' + (isSel ? "#5b8def" : "#e2e9e4") + ';border-radius:12px;padding:8px;background:#fff"><div>' + preview + '</div><div class="row" style="margin-top:6px;gap:6px"><div class="grow" style="min-width:0"><div class="title" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(a.name) + '</div><div class="hint">' + esc(a.kind) + ' · ' + Math.round((a.size || 0) / 1024) + ' KB' + (up ? ' · 已上传' : '') + '</div></div><button class="btn small' + (isSel ? " primary" : "") + '" data-action="media-select" data-name="' + esc(a.name) + '">' + (isSel ? "已选" : "选择") + '</button></div>' + (up ? '<div class="hint" style="margin-top:4px">file_id ' + esc(up.file_id || "") + '</div>' : '') + '</div>';
      }).join("") : '<div class="empty" style="padding:20px">还没有生成素材</div>';
      const imageControls = '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><select data-field="media.model" style="width:220px"><option value="gemini-3-pro-image"' + (m.model === "gemini-3-pro-image" ? " selected" : "") + '>gemini-3-pro-image</option><option value="gemini-3.1-flash-image"' + (m.model === "gemini-3.1-flash-image" ? " selected" : "") + '>gemini-3.1-flash-image</option><option value="gpt-image-2"' + (m.model === "gpt-image-2" ? " selected" : "") + '>gpt-image-2</option></select><select data-field="media.aspectRatio" style="width:90px"><option value="1:1"' + (m.aspectRatio === "1:1" ? " selected" : "") + '>1:1</option><option value="4:5"' + (m.aspectRatio === "4:5" ? " selected" : "") + '>4:5</option><option value="3:4"' + (m.aspectRatio === "3:4" ? " selected" : "") + '>3:4</option><option value="16:9"' + (m.aspectRatio === "16:9" ? " selected" : "") + '>16:9</option></select><select data-field="media.resolution" style="width:80px"><option value="1K"' + (m.resolution === "1K" ? " selected" : "") + '>1K</option><option value="2K"' + (m.resolution === "2K" ? " selected" : "") + '>2K</option></select><select data-field="media.count" style="width:80px" title="一次生成几张"><option value="1"' + (Number(m.count || 1) === 1 ? " selected" : "") + '>1 张</option><option value="2"' + (Number(m.count || 1) === 2 ? " selected" : "") + '>2 张</option><option value="3"' + (Number(m.count || 1) === 3 ? " selected" : "") + '>3 张</option><option value="4"' + (Number(m.count || 1) === 4 ? " selected" : "") + '>4 张</option></select><button class="btn small primary" data-action="media-generate"' + (m.busy ? " disabled" : "") + '>' + (m.busy ? "生成中…" : "生成图片") + '</button></div>';
      const videoControls = '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><select data-field="media.videoModel" style="width:260px"><option value="veo-3.1-fast-generate-001"' + (m.videoModel === "veo-3.1-fast-generate-001" ? " selected" : "") + '>Veo 3.1 Fast (google-veo)</option><option value="happyhorse-1.0-t2v"' + (m.videoModel === "happyhorse-1.0-t2v" ? " selected" : "") + '>HappyHorse T2V</option><option value="happyhorse-1.0-i2v"' + (m.videoModel === "happyhorse-1.0-i2v" ? " selected" : "") + '>HappyHorse I2V</option><option value="gemini-omni-flash-preview"' + (m.videoModel === "gemini-omni-flash-preview" ? " selected" : "") + '>gemini-omni-flash-preview</option></select><input type="number" min="2" max="10" data-field="media.duration" value="' + esc(m.duration) + '" style="width:70px" /><select data-field="media.ratio" style="width:90px"><option value="16:9"' + (m.ratio === "16:9" ? " selected" : "") + '>16:9</option><option value="9:16"' + (m.ratio === "9:16" ? " selected" : "") + '>9:16</option><option value="1:1"' + (m.ratio === "1:1" ? " selected" : "") + '>1:1</option></select><select data-field="media.videoResolution" style="width:90px"><option value="720P"' + (m.videoResolution === "720P" ? " selected" : "") + '>720P</option><option value="1080P"' + (m.videoResolution === "1080P" ? " selected" : "") + '>1080P</option></select><button class="btn small primary" data-action="media-video-generate"' + (m.busy ? " disabled" : "") + '>' + (m.busy ? "提交中…" : "生成视频") + '</button></div>';
      return '<div class="stage page">' + pageHead("设计 / 媒体生成", "使用 Accio Work 登录后的媒体模型生成商品素材；生成后选择、上传阿里图片银行，并回填到 Schema 表单。") +
        (m.error ? '<div class="alert">' + esc(m.error) + '</div>' : "") + (m.notice ? '<div class="alert ok">' + esc(m.notice) + '</div>' : "") +
        (!loggedIn ? '<div class="alert">尚未登录 Accio Work。请先到 <button class="btn small" data-action="nav" data-view="connectors">连接器</button> 登录，生成模型才能使用。</div>' : '<div class="hint">Accio Work 已登录：' + esc(((aw.user || {}).name || (aw.user || {}).accioId || "已授权")) + '</div>') +
        '<div class="card" style="margin-top:10px"><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small' + (m.tab === "image" ? " primary" : "") + '" data-action="media-tab" data-tab="image">图片生成</button><button class="btn small' + (m.tab === "video" ? " primary" : "") + '" data-action="media-tab" data-tab="video">视频生成</button><span class="hint">生成→选择→上传图片银行→Schema 草稿</span></div>' +
          '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><input data-field="media.catId" value="' + esc(m.catId || "") + '" placeholder="类目 cat_id（回填 Schema 用，可留空沿用运营页）" style="width:300px" /><select data-field="media.templateId" style="width:260px"><option value="">选择模板</option>' + templateOptions + '</select><button class="btn small" data-action="media-apply-template">应用模板</button><button class="btn small" data-action="media-save-template">保存当前为模板</button></div>' +
          '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><input class="grow" data-field="media.facts.product" value="' + esc(m.facts.product) + '" placeholder="产品名称/型号（模板变量 {product}）" /><input class="grow" data-field="media.facts.scene" value="' + esc(m.facts.scene) + '" placeholder="场景（{scene}）" /><input class="grow" data-field="media.facts.feature" value="' + esc(m.facts.feature) + '" placeholder="卖点/细节（{feature}）" /></div>' +
          '<div class="field" style="margin-top:8px"><label>生成 Prompt</label><textarea data-field="media.prompt" rows="4" placeholder="描述商品、背景、光线、构图；不要编造认证、销量或价格">' + esc(m.prompt) + '</textarea></div>' +
          (m.tab === "image" ? '<div class="card" style="margin-top:8px;background:#fbfcfa"><div class="row" style="gap:8px;flex-wrap:wrap"><div class="grow"><b style="font-size:12px">参考图（可选）</b><div class="hint">上传一张图片，按上面的提示词在它基础上生成新图（Accio 图片编辑，需要 Accio Work 登录）。仅支持 PNG/JPEG/WebP，≤18MB。</div></div><input type="file" accept="image/png,image/jpeg,image/webp" data-media-ref="1" /></div>' + (m.ref ? '<div class="row" style="gap:8px;margin-top:8px;align-items:flex-start"><img src="' + esc(m.ref.dataUri) + '" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:8px" /><div class="grow"><div class="hint">已选参考图：' + esc(m.ref.name) + '（' + Math.round((m.ref.size || 0) / 1024) + ' KB）</div><div class="row" style="gap:6px;margin-top:6px"><button class="btn small primary" data-action="media-edit-generate"' + (m.busy ? " disabled" : "") + '>' + (m.busy ? "生成中…" : "基于参考图生成新图") + '</button><button class="btn small" data-action="media-clear-ref">清除参考图</button></div></div></div>' : "") + '</div>' : "") +

          (m.tab === "image" ? imageControls : videoControls) +
          (m.tab === "video" && m.videoTaskId ? '<div class="row" style="margin-top:8px;gap:8px"><span class="hint">任务：' + esc(m.videoTaskId) + (m.videoStatus ? " · " + esc(m.videoStatus) : "") + '</span><button class="btn small" data-action="media-video-query">查询视频</button></div>' : "") +
        '</div>' +
        '<div class="split" style="align-items:start"><div class="card"><div class="row"><h3>素材库（' + assets.length + '）</h3><div class="row" style="gap:6px"><button class="btn small" data-action="media-refresh">刷新</button><button class="btn small" data-action="media-clear-selection">清空选择</button></div></div><div class="card-grid three" style="margin-top:8px">' + assetHtml + '</div><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn small primary" data-action="media-upload"' + (selected.length ? "" : " disabled") + '>上传所选到阿里图片银行</button><button class="btn small" data-action="media-apply-schema"' + (selected.length ? "" : " disabled") + '>应用到 Schema 表单</button></div></div>' +
          '<div class="card"><h3>Listing 草稿</h3><p class="hint">生成图片后，选择图片 → 上传图片银行 → 应用到 Schema；随后到“运营”页创建平台草稿。视频接口已接入提交/查询，但阿里视频上传尚未验证。</p><div class="card-grid" style="grid-template-columns:1fr"><button class="card clickable" data-action="quick" data-text="给一个新品写 Listing 草稿"><h3>Listing 草稿</h3><p>让内容与上架专家生成标题、五点描述与关键词。</p><div class="meta"><span class="pill">进入对话</span></div></button><button class="card clickable" data-action="quick" data-text="把选品结论整理成一份报告"><h3>经营报告</h3><p>把选品结论或店铺简报保存为 Markdown。</p><div class="meta"><span class="pill">进入对话</span></div></button></div></div>' +
        '</div></div>';
    }
    if (state.view === "phone") {
      return '<div class="stage page">' + pageHead("手机遥控电脑", "规划中的能力。") + '<div class="empty"><div class="big">手机遥控电脑尚未接入</div><p>当前版本请在 Windows 电脑上直接使用桌面端。</p></div></div>';
    }
    if (state.view === "sourcing") {
      const items = [
        ["给商品打分", "告诉我商品名、月搜索量、竞争度、成本与目标价，专家会给出 0-100 分与结论。", "商品机会评分"],
        ["对比供应商", "贴出 3 家报价（单价/交期/MOQ/评分），专家会输出排名与首选。", "对比这三家供应商报价：A 4.2 美元 18 天 MOQ 500 评分 4.4；B 3.8 美元 25 天 MOQ 1000 评分 4.0；C 4.6 美元 12 天 MOQ 300 评分 4.7"],
        ["生成上架草稿", "给商品名、品类与卖点，专家会生成标题、五点与关键词。", "给我写一份新品 Listing 草稿"],
      ];
      return '<div class="stage page">' + pageHead("采购", "选品、供应商与上架工作流。") + '<div class="quick-grid">' + items.map((c) => '<button class="card clickable" data-action="quick" data-text="' + esc(c[2]) + '"><h3>' + esc(c[0]) + '</h3><p>' + esc(c[1]) + '</p><div class="meta"><span class="pill">开始</span></div></button>').join("") + '</div></div>';
    }
    if (state.view === "library") {
      const lib = state.library;
      const artifacts = state.workspaceInfo.artifacts || [];
      const skills = state.workspaceInfo.skills || [];
      const itemBtn = (kind, id, title, sub) => '<button class="lib-item" style="border:0;background:transparent;text-align:left;cursor:pointer" data-action="lib-open" data-kind="' + kind + '" data-id="' + esc(id) + '"><div class="grow"><div class="title">' + esc(title) + '</div><div class="sub">' + esc(sub || "") + '</div></div></button>';
      let editor = '<div class="empty" style="padding:30px 8px"><div class="big">选择左侧资料进行编辑</div><p>支持交付物与技能的双向读写。</p></div>';
      if (lib.editing) {
        editor = '<div>' +
          (lib.error ? '<div class="alert">' + esc(lib.error) + '</div>' : "") +
          (lib.notice ? '<div class="alert ok">' + esc(lib.notice) + '</div>' : "") +
          (lib.conflict ? '<div class="alert">保存冲突：文件已被其他窗口/进程修改。<button class="btn small" data-action="lib-force-save">覆盖保存</button> <button class="btn small" data-action="lib-reload">重新加载</button></div>' : "") +
          '<div class="field"><label>标题（' + (lib.kind === "skill" ? "技能" : "交付物") + (lib.id ? "：" + esc(lib.id) : "：新建") + '）</label><input data-field="library.title" value="' + esc(lib.title) + '" placeholder="标题" /></div>' +
          '<div class="field"><label>内容</label><textarea data-field="library.content" rows="18">' + esc(lib.content) + '</textarea></div>' +
          '<div class="row"><button class="btn primary" data-action="lib-save">保存</button><button class="btn" data-action="lib-delete"' + (lib.id ? "" : " disabled") + '>删除</button><span class="hint" style="margin-left:auto">revision: ' + esc((lib.revision || "").slice(0, 12)) + '</span></div>' +
          '</div>';
      }
      return '<div class="stage page">' + pageHead("资料库", "工作区里的交付物与本地技能，支持编辑、保存与冲突处理。") +
        '<div class="row" style="margin-bottom:10px"><button class="btn small primary" data-action="lib-new">新建交付物</button><button class="btn small" data-action="lib-new-skill">新建技能</button><button class="btn small" data-action="lib-refresh">刷新列表</button></div>' +
        '<div class="split"><div><h3 style="font-size:13px">交付物</h3>' +
        (artifacts.length ? artifacts.map((a) => itemBtn("artifact", a.name, a.title, a.name)).join("") : '<div class="empty" style="padding:26px 8px">还没有交付物</div>') +
        '</div><div><h3 style="font-size:13px">技能</h3>' +
        (skills.length ? skills.map((s) => itemBtn("skill", s.id, s.name, s.description)).join("") : '<div class="empty" style="padding:26px 8px">还没有本地技能</div>') +
        '</div></div>' +
        '<div class="card" style="margin-top:14px">' + editor + '</div></div>';
    }
    if (state.view === "operations") {
      const ops = state.ops;
      const dash = ops.dashboard || {};
      const s = ops.schema;
      const recent = function (list, render) { return list && list.length ? list.map(render).join("") : '<div class="hint" style="padding:8px 0">暂无数据</div>'; };
      const formMode = s.mode === "form";
      const formFields = s.fields || [];
      const formHtml = formMode ? (formFields.length ? '<div class="schema-form">' + formFields.map(function (field) { return schemaFieldHtml(field, field.id, 0); }).join("") + '</div>' : '<div class="empty" style="padding:18px">请先点击“获取 Schema”加载字段。</div>') : '<div class="field" style="margin-top:10px"><label>商品 XML（itemSchema）</label><textarea data-field="ops.xml" rows="10" placeholder="点击“获取 Schema”后按规则填写；或从草稿箱载入">' + esc(s.xml) + '</textarea></div>';
      const failureText = (dash.failureSummary || []).map(function (x) { return x.label + " " + x.count; }).join("，");
      const diffHtml = s.diff ? '<div class="field" style="margin-top:10px"><label>与基准草稿的差异（+ 新增 / - 删除）</label><pre class="diff">' + esc((s.diff.ops || []).map(function (op) { return (op.type === "added" ? "+ " : op.type === "removed" ? "- " : "  ") + op.text; }).join("\n")) + '</pre></div>' : "";
      return '<div class="stage page">' + pageHead("发布与运营", "类目 Schema 表单、草稿箱、人工确认后发布/更新、批量队列、审核同步与店铺日报。") +
        (ops.error ? '<div class="alert">' + esc(ops.error) + '</div>' : "") +
        (ops.notice ? '<div class="alert ok">' + esc(ops.notice) + '</div>' : "") +
        '<div class="card-grid four" style="margin-bottom:12px">' + statCard("商品", dash.products) + statCard("订单", dash.orders) + statCard("本地草稿", dash.drafts) + statCard("已提交", dash.published) + statCard("队列待处理", dash.queuePending) + statCard("队列重试中", dash.queueRetrying) + statCard("队列失败", dash.queueFailed) + statCard("失败分类", (dash.failureSummary || []).length) + '</div>' +
        '<div class="row" style="margin-bottom:12px;flex-wrap:wrap"><button class="btn small" data-action="ops-refresh">刷新</button><button class="btn small" data-action="ops-sync">同步商品/订单</button><button class="btn small" data-action="ops-sync-status">同步审核状态</button><button class="btn small" data-action="ops-daily">生成日报</button><span class="hint">上次同步：' + esc(dash.syncedAt || "未同步") + '</span></div>' +
        (dash.errors && dash.errors.length ? '<div class="alert">' + dash.errors.map(function (x) { return esc(x); }).join("<br>") + '</div>' : "") +
        (failureText ? '<div class="alert">队列失败聚合：' + esc(failureText) + '</div>' : "") +
        '<div class="card" style="margin-bottom:12px"><h3>类目 Schema 表单</h3>' +
          '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">' +
            '<input class="grow" data-field="ops.title" value="' + esc(s.title) + '" placeholder="草稿标题" />' +
            '<input style="width:120px" data-field="ops.catId" value="' + esc(s.catId) + '" placeholder="类目 cat_id" />' +
            '<button class="btn small primary" data-action="ops-schema-get">获取 Schema</button>' +
            '<button class="btn small' + (formMode ? "" : " primary") + '" data-action="ops-schema-mode" data-mode="xml">XML 模式</button>' +
            '<button class="btn small' + (formMode ? " primary" : "") + '" data-action="ops-schema-mode" data-mode="form">字段表单</button>' +
            '<button class="btn small" data-action="ops-schema-load-form">从 XML 载入表单</button>' +
          '</div>' +
          '<div class="hint" style="margin-top:6px">' + (formFields.length ? ("Schema 字段：" + formFields.length + " 个，必填：" + ((s.required || []).join(", ") || "见字段标记")) : "尚未加载 Schema 字段") + (s.baseXml ? " · 已有基准草稿，可做差异对比" : "") + '</div>' +
          formHtml +
          '<div class="row" style="gap:8px;flex-wrap:wrap"><input style="width:180px" data-field="ops.productId" value="' + esc(s.productId) + '" placeholder="product_id（更新用）" />' +
            '<input style="width:90px" data-field="ops.language" value="' + esc(s.language) + '" placeholder="en_US" />' +
            '<input style="width:100px" data-field="ops.publishType" value="' + esc(s.publishType) + '" placeholder="default" />' +
            '<input style="width:100px" data-field="ops.version" value="' + esc(s.version) + '" placeholder="trade.1.1" />' +
          '</div>' +
          '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">' +
            '<button class="btn small" data-action="ops-save-draft">保存本地草稿</button>' +
            '<button class="btn small primary" data-action="ops-create-draft">创建平台草稿</button>' +
            '<button class="btn small" data-action="ops-publish">发布（需确认）</button>' +
            '<button class="btn small" data-action="ops-update">更新（需确认）</button>' +
            '<button class="btn small" data-action="ops-diff">差异对比</button>' +
          '</div>' +
          diffHtml +
        '</div>' +
        '<div class="card" style="margin-bottom:12px"><h3>草稿箱（' + (ops.drafts.length || 0) + '）</h3>' +
          (ops.drafts.length ? ops.drafts.map(function (d) {
            return '<div class="list-row"><div class="grow"><div class="title">' + esc(d.title || "未命名") + ' <span class="pill">' + esc(d.status || "local") + '</span></div><div class="sub">类目 ' + esc(d.catId || "-") + (d.productId ? " · product_id=" + esc(d.productId) : "") + (d.lastError ? " · 错误：" + esc(d.lastError) : "") + '</div></div><button class="btn small" data-action="ops-load-draft" data-id="' + esc(d.id) + '">载入</button><button class="btn small" data-action="ops-enqueue" data-id="' + esc(d.id) + '">加入队列</button><button class="btn small" data-action="ops-publish-draft" data-id="' + esc(d.id) + '">发布</button><button class="btn small" data-action="ops-delete-draft" data-id="' + esc(d.id) + '">删除</button></div>';
          }).join("") : '<div class="empty" style="padding:20px">还没有草稿</div>') +
        '</div>' +
        '<div class="card" style="margin-bottom:12px"><h3>批量队列（' + (ops.queue.length || 0) + '）</h3>' +
          '<div class="row" style="margin-bottom:8px;flex-wrap:wrap"><button class="btn small" data-action="ops-queue-run">执行/重试队列（需确认 PUBLISH）</button><button class="btn small" data-action="ops-queue-retry-failed">重试失败项</button><button class="btn small" data-action="ops-queue-clear">清空已完成</button></div>' +
          (ops.queue.length ? ops.queue.map(function (q) { const labels = { auth: "授权", permission: "权限", validation: "参数/校验", network: "网络", rate_limit: "限流", unknown: "未知" }; return '<div class="list-row"><div class="grow"><div class="title">' + esc(q.action) + ' <span class="pill' + (q.status === "failed" ? " warn" : "") + '">' + esc(q.status) + '</span></div><div class="sub">draft=' + esc(q.draftId) + ' · 尝试 ' + esc(q.attempts || 0) + '/' + esc(q.maxRetries || 3) + (q.failureKind ? " · 类型 " + esc(labels[q.failureKind] || q.failureKind) : "") + (q.nextRetryAt ? " · 下次 " + esc(q.nextRetryAt) : "") + (q.productId ? " · product_id=" + esc(q.productId) : "") + (q.error ? " · " + esc(q.error) : "") + '</div>' + (q.userMessage ? '<div class="hint">' + esc(q.userMessage) + '</div>' : "") + '</div>' + (q.status === "failed" || q.status === "retrying" ? '<button class="btn small" data-action="ops-queue-retry" data-id="' + esc(q.id) + '">重试</button>' : "") + '</div>'; }).join("") : '<div class="empty" style="padding:20px">队列为空</div>') +
        '</div>' +
        '<div class="card"><h3>店铺看板 / 最近</h3><div class="split"><div><h3 style="font-size:12px">最近商品</h3>' +
          recent(dash.recentProducts, function (p) { return '<div class="artifact"><div class="name">' + esc(p.title || p.id) + ' <span class="pill">' + esc(p.status || "-") + '</span></div><div class="preview">id=' + esc(p.id) + '</div></div>'; }) +
          '</div><div><h3 style="font-size:12px">最近订单</h3>' +
          recent(dash.recentOrders, function (o) { return '<div class="artifact"><div class="name">' + esc(o.tradeId || "-") + ' <span class="pill">' + esc(o.status || "-") + '</span></div></div>'; }) +
          '</div></div><h3 style="font-size:12px;margin-top:10px">最近审计</h3>' +
          recent(dash.recentAudit, function (a) { return '<div class="artifact"><div class="name">' + esc(a.action || "") + '</div><div class="preview">' + esc(a.ts || "") + (a.productId ? " · product_id=" + esc(a.productId) : "") + '</div></div>'; }) +
        '</div></div>';
    }
    if (state.view === "team") {
      const t = state.team;
      const members = t.members || [];
      const tasks = t.tasks || [];
      const messages = t.messages || [];
      const stats = t.stats || {};
      const memberOptions = members.map(function (m) { return '<option value="' + esc(m.id) + '">' + esc(m.name || m.id) + ' · ' + esc(m.role || '') + '</option>'; }).join("");
      const dispatchCard = '<div class="card" style="margin-bottom:12px"><h3>自动派发执行</h3><div class="hint">输入目标 → 自动拆解子任务 → 每个专家用独立 DSH 会话顺序执行 → 汇总到团队群聊并通知已配置渠道。需要已配置 DeepSeek API Key 与运行时；执行过程中可在此查看进度。</div><div class="row" style="margin-top:8px;gap:8px;align-items:flex-start"><textarea class="grow" rows="2" data-field="team.goal" placeholder="例如：为新品不锈钢咖啡杯生成 Listing 并创建上架草稿">' + esc(t.goal || "") + '</textarea><button class="btn small primary" data-action="team-dispatch">派发执行</button></div>' + ((t.dispatchLog || []).length ? '<div style="margin-top:8px">' + t.dispatchLog.slice(-10).map(function (line) { return '<div class="hint">' + esc(line) + '</div>'; }).join("") + '</div>' : "") + '</div>';
      return '<div class="stage page">' + pageHead("团队", "多 Agent 团队名册、群聊、共享任务板与长期记忆；任务板与 accio_task_* 共用 .openaccio/tasks.json。") + dispatchCard +
        (t.error ? '<div class="alert">' + esc(t.error) + '</div>' : "") + (t.notice ? '<div class="alert ok">' + esc(t.notice) + '</div>' : "") +
        '<div class="card-grid four" style="margin-bottom:12px">' + statCard("成员", stats.members || members.length) + statCard("未完成任务", stats.openTasks || 0) + statCard("群聊消息", stats.messages || messages.length) + statCard("长期记忆", stats.memories || 0) + '</div>' +
        '<div class="card" style="margin-bottom:12px"><h3>团队名册</h3>' +
          (members.length ? members.map(function (m) { return '<div class="list-row"><div class="grow"><div class="title">' + esc(m.name) + ' <span class="pill">' + esc(m.role) + '</span></div><div class="sub">' + esc(m.description || "") + (Array.isArray(m.skills) && m.skills.length ? " · " + esc(m.skills.join(" / ")) : "") + '</div></div>' + (m.id === "lead" ? "" : '<button class="btn small" data-action="team-member-remove" data-id="' + esc(m.id) + '">移除</button>') + '</div>'; }).join("") : '<div class="empty" style="padding:18px">还没有成员</div>') +
          '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><input style="width:150px" data-field="team.memberDraft.name" value="' + esc(t.memberDraft.name) + '" placeholder="成员名" /><input style="width:150px" data-field="team.memberDraft.role" value="' + esc(t.memberDraft.role) + '" placeholder="角色" /><input class="grow" data-field="team.memberDraft.description" value="' + esc(t.memberDraft.description) + '" placeholder="职责" /><button class="btn small primary" data-action="team-member-add">添加成员</button></div>' +
        '</div>' +
        '<div class="split" style="align-items:start">' +
          '<div class="card"><h3>群聊</h3><div style="max-height:280px;overflow:auto;margin:8px 0">' + (messages.length ? messages.map(function (m) { return '<div class="artifact"><div class="name">' + esc(m.author || "lead") + (m.role ? ' <span class="pill">' + esc(m.role) + '</span>' : "") + '</div><div class="preview">' + esc(m.text) + '</div></div>'; }).join("") : '<div class="empty" style="padding:16px">还没有群聊消息</div>') + '</div><textarea data-field="team.chatText" rows="2" placeholder="发消息；用 @角色 提任务">' + esc(t.chatText || "") + '</textarea><div class="row" style="margin-top:6px"><button class="btn small primary" data-action="team-post">发送</button></div></div>' +
          '<div class="card"><h3>共享任务板</h3>' +
            '<div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0"><input class="grow" data-field="team.taskDraft.title" value="' + esc(t.taskDraft.title) + '" placeholder="任务标题" /><select data-field="team.taskDraft.assignee" style="width:150px">' + memberOptions + '</select><select data-field="team.taskDraft.priority" style="width:80px"><option value="p1"' + (t.taskDraft.priority === "p1" ? " selected" : "") + '>P1</option><option value="p2"' + (t.taskDraft.priority === "p2" ? " selected" : "") + '>P2</option><option value="p3"' + (t.taskDraft.priority === "p3" ? " selected" : "") + '>P3</option></select><button class="btn small primary" data-action="team-task-add">添加任务</button></div>' +
            (tasks.length ? tasks.map(function (task) { return '<div class="list-row"><div class="grow"><div class="title">' + esc(task.title) + ' <span class="pill' + (task.status === "done" ? "" : " warn") + '">' + esc(task.status) + '</span></div><div class="sub">' + esc(task.assignee || "lead") + " · " + esc(task.priority || "p2") + (task.description ? " · " + esc(task.description) : "") + '</div></div><button class="btn small" data-action="team-task-status" data-id="' + esc(task.id) + '" data-status="' + (task.status === "done" ? "todo" : "doing") + '">' + (task.status === "done" ? "重开" : "进行中") + '</button><button class="btn small" data-action="team-task-status" data-id="' + esc(task.id) + '" data-status="done">完成</button></div>'; }).join("") : '<div class="empty" style="padding:16px">还没有任务</div>') +
          '</div>' +
        '</div>' +
        '<div class="card" style="margin-top:12px"><h3>长期记忆（MEMORY.md）</h3><div class="row" style="gap:6px;flex-wrap:wrap"><input class="grow" data-field="team.memoryText" value="' + esc(t.memoryText || "") + '" placeholder="写入一条长期记忆" /><input style="width:160px" data-field="team.memoryTags" value="' + esc(t.memoryTags || "") + '" placeholder="标签，逗号分隔" /><button class="btn small primary" data-action="team-memory-save">保存记忆</button></div>' +
          '<div class="row" style="gap:6px;margin-top:8px"><input class="grow" data-field="team.memoryQuery" value="' + esc(t.memoryQuery || "") + '" placeholder="检索记忆" /><button class="btn small" data-action="team-memory-search">检索</button></div>' +
          (t.memoryResults && t.memoryResults.length ? '<div style="margin-top:8px">' + t.memoryResults.map(function (m) { return '<div class="artifact"><div class="name">得分 ' + esc(m.score) + (m.tags && m.tags.length ? " · " + esc(m.tags.join(", ")) : "") + '</div><div class="preview">' + esc(m.text) + '</div></div>'; }).join("") + '</div>' : "") +
          (t.memory && t.memory.length ? '<div style="margin-top:8px">' + t.memory.slice(0, 8).map(function (m) { return '<div class="artifact"><div class="name">' + esc(m.at || "") + (m.tags && m.tags.length ? " · " + esc(m.tags.join(", ")) : "") + '</div><div class="preview">' + esc(m.text) + '</div></div>'; }).join("") + '</div>' : '<div class="hint" style="margin-top:8px">尚无记忆</div>') +
        '</div></div>';
    }

    if (state.view === "channels") {
      const ch = state.channels || {}; const list = ch.list || []; const d = ch.draft || {};
      const kinds = [["telegram", "Telegram"], ["discord", "Discord"], ["feishu", "飞书"], ["dingtalk", "钉钉"], ["wecom", "企业微信"]];
      const kindOptions = kinds.map(function (k) { return '<option value="' + k[0] + '"' + (d.kind === k[0] ? " selected" : "") + '>' + k[1] + '</option>'; }).join("");
      const inboundOptions = '<select data-field="channels.draft.inbound" style="width:120px"><option value="false"' + (d.inbound === "true" ? "" : " selected") + '>仅出站</option><option value="true"' + (d.inbound === "true" ? " selected" : "") + '>接收消息</option></select>';
      const fields = d.kind === "telegram" ? '<input class="grow" data-field="channels.draft.token" value="' + esc(d.token || "") + '" placeholder="Bot Token" /><input style="width:150px" data-field="channels.draft.chatId" value="' + esc(d.chatId || "") + '" placeholder="chat_id" /><input class="grow" data-field="channels.draft.allowedChatIds" value="' + esc(d.allowedChatIds || "") + '" placeholder="允许的 chat_id（逗号分隔）" />' + inboundOptions : d.kind === "discord" ? '<input class="grow" data-field="channels.draft.webhookUrl" value="' + esc(d.webhookUrl || "") + '" placeholder="Webhook URL（优先）" /><input class="grow" data-field="channels.draft.botToken" value="' + esc(d.botToken || "") + '" placeholder="Bot Token（可选）" /><input style="width:150px" data-field="channels.draft.channelId" value="' + esc(d.channelId || "") + '" placeholder="channelId（可选）" />' : (d.kind === "feishu" || d.kind === "dingtalk") ? '<input class="grow" data-field="channels.draft.webhookUrl" value="' + esc(d.webhookUrl || "") + '" placeholder="Webhook URL" /><input class="grow" data-field="channels.draft.secret" value="' + esc(d.secret || "") + '" placeholder="签名密钥（可选）" />' : '<input class="grow" data-field="channels.draft.webhookUrl" value="' + esc(d.webhookUrl || "") + '" placeholder="企业微信机器人 Webhook URL" />';
      return '<div class="stage page">' + pageHead("消息渠道", "配置 Telegram / Discord / 飞书 / 钉钉 / 企业微信，用于团队派发结果通知；Telegram 支持入站消息自动派发（个人微信无官方个人号接口，使用企业微信机器人）。") +
        (ch.error ? '<div class="alert">' + esc(ch.error) + '</div>' : "") + (ch.notice ? '<div class="alert ok">' + esc(ch.notice) + '</div>' : "") +
        '<div class="card" style="margin-bottom:12px"><h3>添加渠道</h3><div class="row" style="gap:6px;flex-wrap:wrap"><select data-field="channels.draft.kind">' + kindOptions + '</select><input style="width:160px" data-field="channels.draft.name" value="' + esc(d.name || "") + '" placeholder="名称（可选）" /></div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">' + fields + '</div><div class="row" style="margin-top:8px"><button class="btn small primary" data-action="channel-add">保存渠道</button><span class="hint">密钥加密保存在本机 channels.json；保存后可发送测试消息。</span></div></div>' +
        '<div class="card"><h3>已配置渠道（' + list.length + '）</h3>' + (list.length ? list.map(function (c) { const res = ch.testResults && ch.testResults[c.id]; const cfg = c.config || {}; return '<div class="list-row"><div class="grow"><div class="title">' + esc(c.name || c.kind) + ' <span class="pill' + (c.enabled ? "" : " off") + '">' + (c.enabled ? "启用" : "停用") + '</span></div><div class="sub">' + esc(c.kind) + (cfg.chatId ? " · chat " + esc(cfg.chatId) : "") + (c.has && c.has.token ? " · token 已保存" : "") + (cfg.inbound === true ? " · 入站轮询" : "") + (res ? " · " + esc(res.ok ? "测试成功" : (res.error || "测试失败")) : "") + '</div></div><button class="btn small" data-action="channel-test" data-id="' + esc(c.id) + '">发送测试</button><button class="btn small" data-action="channel-toggle" data-id="' + esc(c.id) + '" data-enabled="' + (c.enabled ? "false" : "true") + '">' + (c.enabled ? "停用" : "启用") + '</button><button class="btn small" data-action="channel-delete" data-id="' + esc(c.id) + '">删除</button></div>'; }).join("") : '<div class="empty" style="padding:16px">还没有配置渠道</div>') + '</div></div>';
    }
    // more
    return '<div class="stage page">' + pageHead("更多", "设置与关于。") + '<div class="card-grid"><button class="card clickable" data-action="open-settings"><h3>设置</h3><p>DeepSeek API Key、工作目录、运行模式与 AI 运行时状态。</p><div class="meta"><span class="pill">打开</span></div></button><div class="card"><h3>OpenAccio ' + esc(state.version) + '</h3><p>基于 DeepSeek Harness 的开源电商 AI 团队。桌面端仅面向 Windows 10/11 x64。</p><div class="meta"><span class="pill">本地数据</span></div></div></div></div>';
  }

  function settingsModalHtml() {
    const isSetup = state.modal === "setup";
    const runtime = state.runtime || {};
    const ready = runtime.ready === true;
    const statusText = ready ? (runtime.kind === "embedded" ? "内嵌运行时已就绪" : runtime.kind === "system" ? "使用系统已安装的 dsh" : "已就绪") : "尚未安装 AI 运行时";
    return '<div class="overlay"><div class="modal">' +
      '<h2>' + (isSetup ? "开始使用 OpenAccio" : "设置") + '</h2>' +
      '<div class="sub">' + (isSetup ? "三步完成：填 DeepSeek API Key、确认工作目录、安装 AI 运行时。全程不需要 PowerShell。" : "配置会保存在本机用户目录，API Key 只用于调用 DeepSeek。") + '</div>' +
      (state.modalError ? '<div class="alert">' + esc(state.modalError) + '</div>' : "") +
      '<div class="field"><label>DeepSeek API Key</label><input type="password" data-field="apiKey" placeholder="sk-..." value="' + esc(state.config.apiKey) + '" /></div>' +
      '<div class="field"><label>工作目录</label><div class="row"><input class="grow" data-field="workspace" value="' + esc(state.config.workspace) + '" /><button class="btn small" data-action="choose-workspace">选择</button></div><div class="hint">所有会话与 .openaccio 数据都保存在这个目录。</div></div>' +
      '<div class="field"><label>权限模式</label><select data-field="permission"><option value="full"' + (state.config.permission === "full" ? " selected" : "") + '>完全访问（可运行命令与写文件）</option><option value="workspace"' + (state.config.permission === "workspace" ? " selected" : "") + '>仅工作区写入</option></select></div>' +
      '<div class="field"><label>版本与更新</label><div class="row"><div class="grow"><div class="status-line">当前版本 v' + esc(state.version) + '</div><div class="hint">' + (state.update.info ? "发现新版本 v" + esc(state.update.info.latestVersion) : state.update.error ? esc(state.update.error) : "已是最新（或尚未检查）") + '</div></div><button class="btn small" data-action="update-check">检查更新</button>' + (state.update.downloaded ? '<button class="btn small primary" data-action="update-install">重启更新</button>' : state.update.info ? '<button class="btn small primary" data-action="update-download">下载</button>' : '') + '</div></div>' +
        (state.update.lastUpdate ? '<div class="hint" style="margin:4px 0 8px">上次更新（v' + esc(state.update.lastUpdate.version) + '）：' + esc(state.update.lastUpdate.status === "ok" ? "成功" : String(state.update.lastUpdate.status || "").indexOf("failed") === 0 ? "失败（" + state.update.lastUpdate.status.replace(/^failed:?/, "") + "），日志：" + state.update.lastUpdate.log : "状态未知，日志：" + state.update.lastUpdate.log) + '</div>' : "") +
      '<div class="field"><label>AI 运行时</label><div class="row"><div class="grow"><div class="status-line"><span class="status-dot ' + (ready ? "ok" : "bad") + '"></span>' + statusText + '</div><div class="hint">' + (ready ? "DSH 已可用。" : "首次安装会下载约 800MB 依赖，需要网络，通常 1-3 分钟。") + '</div></div><button class="btn small' + (ready ? "" : " primary") + '" data-action="install-runtime"' + (state.runtimeInstalling ? " disabled" : "") + '>' + (state.runtimeInstalling ? "安装中…" : ready ? "重新安装" : "一键安装运行时") + '</button></div>' +
      (state.runtimeLog ? '<div class="log" id="runtime-log">' + esc(state.runtimeLog) + '</div>' : "") + '</div>' +
      '<div class="modal-actions"><button class="btn" data-action="close-modal">稍后</button><button class="btn primary" data-action="save-settings">' + (isSetup ? "保存并开始" : "保存") + '</button></div>' +
      '</div></div>';
  }

  function linesToArray(text) {
    return String(text || "").split(/\r?\n/).map(function (s) { return s.trim(); }).filter(function (s) { return s !== ""; });
  }
  function linesToMap(text) {
    const out = {};
    for (const line of linesToArray(text)) {
      const i = line.indexOf("=");
      if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    return out;
  }
  function headersToMap(text) {
    const out = {};
    for (const line of linesToArray(text)) {
      const i = line.indexOf(":");
      if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    return out;
  }
  function newMcpDraft() {
    return { id: "", name: "", transport: "stdio", command: "", argsText: "", envText: "", urlText: "", headersText: "", enabled: true };
  }
  function mcpDraftFrom(server) {
    return {
      id: server.id, name: server.name, transport: server.transport,
      command: server.command || "", argsText: (server.args || []).join("\n"),
      envText: Object.entries(server.env || {}).map(function (e) { return e[0] + "=" + e[1]; }).join("\n"),
      urlText: server.url || "",
      headersText: Object.entries(server.headers || {}).map(function (e) { return e[0] + ": " + e[1]; }).join("\n"),
      enabled: server.enabled !== false,
    };
  }

  function mcpModalHtml() {
    const d = state.mcpDraft || newMcpDraft();
    return '<div class="overlay"><div class="modal"><h2>' + (d.id ? "编辑 MCP 连接器" : "添加 MCP 连接器") + '</h2>' +
      '<div class="sub">stdio 本地程序或 streamable-http 远端服务。保存后写入 DSH profile，下一轮对话生效。</div>' +
      (state.modalError ? '<div class="alert">' + esc(state.modalError) + '</div>' : "") +
      '<div class="field"><label>名称（serverName）</label><input data-field="mcp.name" value="' + esc(d.name) + '" placeholder="filesystem / github" /></div>' +
      '<div class="field"><label>传输方式</label><select data-field="mcp.transport"><option value="stdio"' + (d.transport === "stdio" ? " selected" : "") + '>stdio（本地命令）</option><option value="streamable-http"' + (d.transport === "streamable-http" ? " selected" : "") + '>streamable-http（远端 URL）</option></select></div>' +
      (d.transport === "stdio"
        ? '<div class="field"><label>命令</label><input data-field="mcp.command" value="' + esc(d.command) + '" placeholder="npx / python / node" /></div>' +
          '<div class="field"><label>参数（每行一个）</label><textarea data-field="mcp.args" rows="3" placeholder="-y&#10;@modelcontextprotocol/server-filesystem&#10;C:\\workspace">' + esc(d.argsText) + '</textarea></div>' +
          '<div class="field"><label>环境变量（每行 KEY=VALUE）</label><textarea data-field="mcp.env" rows="3">' + esc(d.envText) + '</textarea></div>'
        : '<div class="field"><label>URL</label><input data-field="mcp.url" value="' + esc(d.urlText) + '" placeholder="https://example.com/mcp" /></div>' +
          '<div class="field"><label>Headers（每行 Key: Value）</label><textarea data-field="mcp.headers" rows="3">' + esc(d.headersText) + '</textarea></div>') +
      '<div class="field"><label>状态</label><select data-field="mcp.enabled"><option value="true"' + (d.enabled !== false ? " selected" : "") + '>启用</option><option value="false"' + (d.enabled === false ? " selected" : "") + '>停用</option></select></div>' +
      '<div class="modal-actions"><button class="btn" data-action="close-modal">取消</button><button class="btn primary" data-action="mcp-save">保存并生效</button></div></div></div>';
  }

  function alibabaModalHtml() {
    const d = state.alibabaDraft || {};
    const st = state.alibaba || {};
    const authInfo = state.alibabaAuthInfo;
    return '<div class="overlay"><div class="modal"><h2>阿里国际站连接器</h2>' +
      '<div class="sub">先在开放平台申请应用并拿到 AppKey/AppSecret；填写后打开授权页，用店铺主账号完成 OAuth。密钥保存后加密，不回显。</div>' +
      (state.modalError ? '<div class="alert">' + esc(state.modalError) + '</div>' : "") +
      (state.alibabaNotice ? '<div class="alert ok">' + esc(state.alibabaNotice) + '</div>' : "") +
      '<div class="field"><label>AppKey</label><input data-field="alibaba.appKey" value="' + esc(d.appKey) + '" placeholder="' + esc(st.appKey || "AppKey") + '" /></div>' +
      '<div class="field"><label>AppSecret（留空则不修改）</label><input type="password" data-field="alibaba.appSecret" value="' + esc(d.appSecret) + '" placeholder="' + (st.configured ? "已保存" : "AppSecret") + '" /></div>' +
      '<div class="field"><label>回调地址 redirect_uri</label><input data-field="alibaba.redirectUri" value="' + esc(d.redirectUri) + '" placeholder="http://127.0.0.1:4317/oauth/alibaba/callback" /></div>' +
      '<div class="field"><label>网关 / 授权页（可留默认）</label>' +
        '<input data-field="alibaba.apiBase" value="' + esc(d.apiBase) + '" placeholder="https://open-api.alibaba.com/rest" />' +
        '<input data-field="alibaba.syncBase" value="' + esc(d.syncBase) + '" placeholder="https://open-api.alibaba.com/sync" style="margin-top:6px" />' +
        '<input data-field="alibaba.authBase" value="' + esc(d.authBase) + '" placeholder="https://open-api.alibaba.com/oauth/authorize" style="margin-top:6px" />' +
      '</div>' +
      '<div class="field"><label>授权状态</label><div class="status-line"><span class="status-dot ' + (st.authorized ? "ok" : "bad") + '"></span>' + (st.authorized ? "已授权" + (st.account ? "：" + esc(st.account) : "") : (st.configured ? "未授权" : "未配置应用")) + '</div>' +
        (st.redirectUri ? '<div class="hint">回调：' + esc(st.redirectUri) + '（' + (st.callbackMode === "local" ? "本地监听" : "需手动粘贴 code") + '）</div>' : "") + '</div>' +
      (st.configured ? '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small primary" data-action="alibaba-authorize">打开授权页</button><button class="btn small" data-action="alibaba-test">测试连接</button><button class="btn small" data-action="alibaba-refresh">刷新令牌</button><button class="btn small" data-action="alibaba-disconnect">断开</button></div>' : "") +
      (authInfo ? '<div class="field" style="margin-top:12px"><label>授权链接（如未自动打开可复制）</label><input value="' + esc(authInfo.authUrl) + '" readonly /><div class="hint">' + (authInfo.mode === "local" ? "已监听本地回调，授权后自动完成。" : "授权后把跳转 URL 里的 code 粘贴到下面。") + '</div></div>' : "") +
      (authInfo && authInfo.mode === "manual" ? '<div class="field"><label>授权 code</label><div class="row"><input class="grow" data-field="alibaba.code" value="' + esc(d.code || "") + '" placeholder="粘贴回调 URL 中的 code" /><button class="btn small primary" data-action="alibaba-complete">完成授权</button></div></div>' : "") +
      '<div class="modal-actions"><button class="btn" data-action="close-modal">关闭</button><button class="btn primary" data-action="alibaba-save">保存配置</button></div></div></div>';
  }

  function confirmModalHtml() {
    const c = state.confirm || { title: "确认写操作", message: "", phrase: "PUBLISH" };
    return '<div class="overlay"><div class="modal"><h2>' + esc(c.title) + '</h2>' +
      '<div class="sub">' + esc(c.message || "") + '</div>' +
      (state.modalError ? '<div class="alert">' + esc(state.modalError) + '</div>' : "") +
      '<div class="field"><label>请输入 <b>' + esc(c.phrase) + '</b> 确认</label><input data-field="confirm.text" value="' + esc(c.text || "") + '" placeholder="' + esc(c.phrase) + '" /></div>' +
      '<div class="modal-actions"><button class="btn" data-action="close-modal">取消</button><button class="btn primary" data-action="confirm-run">确认执行</button></div></div></div>';
  }

  function updateBannerHtml() {
    const u = state.update;
    if (!u.info && u.error) return '<div class="update-banner err">更新检查失败：' + esc(u.error) + '</div>';
    if (!u.info) return "";
    return '<div class="update-banner"><div class="grow"><b>发现新版本 v' + esc(u.info.latestVersion) + '</b>（当前 v' + esc(state.version) + '）' + (u.downloaded ? " 已下载并通过 SHA-256 校验。" : "") + (u.error ? " " + esc(u.error) : "") + '</div>' +
      (u.downloading ? '<span class="pill">下载中 <span id="update-progress">' + (u.progress || 0) + '%</span></span>' :
        u.downloaded ? '<button class="btn small primary" data-action="update-install">立即重启更新</button>' :
        '<button class="btn small primary" data-action="update-download">下载并更新</button>') +
      '<button class="btn small" data-action="update-dismiss">忽略</button></div>';
  }

  function render() {
    const appRoot = document.getElementById("app");
    appRoot.innerHTML = sidebarHtml() + '<main class="main">' + topbarHtml() + '<div class="content" id="content">' + viewHtml() + '</div></main>' + updateBannerHtml();
    const modalRoot = document.getElementById("modal-root");
    modalRoot.innerHTML = state.modal === "mcp" ? mcpModalHtml() : state.modal === "alibaba" ? alibabaModalHtml() : state.modal === "confirm" ? confirmModalHtml() : state.modal ? settingsModalHtml() : "";
    const ta = document.querySelector(".composer textarea");
    if (ta) { ta.value = state.draft; autoGrow(ta); }
    if (state.runtimeInstalling || state.runtimeLog) {
      const logEl = document.getElementById("runtime-log");
      if (logEl) logEl.scrollTop = logEl.scrollHeight;
    }
    if (state.view === "chat") {
      const content = document.getElementById("content");
      if (content) content.scrollTop = content.scrollHeight;
    }
  }

  function autoGrow(ta) {
    ta.style.height = "auto";
    ta.style.height = Math.min(180, Math.max(46, ta.scrollHeight)) + "px";
  }

  function buildRolePrompt(agent, mode) {
    const parts = [];
    if (mode === "team") {
      const team = currentTeam();
      if (team) {
        const members = (team.members || []).map(function (id) { const m = agentById(id); return m.name + "（" + (m.badge || m.id) + "）"; });
        parts.push("你现在是专家团「" + team.name + "」的协作负责人（当前角色：" + agent.name + "），负责拆解任务、派发与汇总。");
        parts.push("团队成员：" + members.join("、") + "；协作方式：" + (team.mode === "parallel" ? "先并行拆分各自产出，再统一汇总" : "按顺序推进，前一步结论作为后一步输入") + "。");
        if (team.description) parts.push("团队目标：" + team.description + "。");
        if (String(team.prompt || "").trim()) parts.push("团队指令：" + String(team.prompt).trim());
      }
      parts.push("以专家团协作模式工作：先拆解任务并创建任务卡，再按角色推进；需要时使用子智能体。");
    }
    const custom = String(agent.prompt || "").trim();
    if (custom) parts.push(custom);
    else if (agent.id === "lead") parts.push("你现在是团队负责人（Team Lead），先读取业务档案与任务板，再拆解与派发任务。");
    else if (agent.id === "sourcing") parts.push("你现在是选品专家，优先使用 accio_product_score 与 accio_supplier_compare 工具。");
    else if (agent.id === "content") parts.push("你现在是内容与上架专家，优先使用 accio_listing_draft 工具，不编造商品参数。");
    else if (agent.id === "service") parts.push("你现在是客服与运营专家，先查看任务板与档案，再给出可执行动作。");
    return parts.join("\n");
  }

  async function sendMessage() {
    const text = state.draft.trim();
    if (text === "" || isCurrentBusy()) return;
    if (!state.config.apiKey || state.config.apiKey.trim() === "") { state.modal = "setup"; state.modalError = "请先填写 DeepSeek API Key"; render(); return; }
    if (!state.runtime.ready) { state.modal = "setup"; state.modalError = "请先安装 AI 运行时"; render(); return; }
    const session = currentSession() || createSession();
    session.agent = state.config.agent;
    session.messages.push({ id: uid("m"), role: "user", content: text, ts: nowIso() });
    session.updatedAt = nowIso();
    if (!session.title || session.title === "新任务") session.title = text.length > 22 ? text.slice(0, 22) + "…" : text;
    state.draft = "";
    state.runningSessions.add(session.id);
    state.thinkingSessions.set(session.id, "");
    state.view = "chat";
    render();
    try {
      await api.chatSend({
        sessionId: session.id,
        dshSessionId: session.dshSessionId || "",
        agent: session.agent || state.config.agent,
        task: text,
        rolePrompt: buildRolePrompt(agentById(state.config.agent), state.config.agentMode),
        permission: state.config.permission,
      });
    } catch (error) {
      state.runningSessions.delete(session.id);
      state.thinkingSessions.delete(session.id);
      const msg = String(error && error.message ? error.message : error);
      if (msg.includes("missing-api-key")) { state.modal = "setup"; state.modalError = "请先填写 DeepSeek API Key"; }
      else if (msg.includes("runtime-not-ready")) { state.modal = "setup"; state.modalError = "请先安装 AI 运行时"; }
      else {
        session.messages.push({ id: uid("m"), role: "assistant", content: "启动失败：" + msg, ts: nowIso(), tools: [] });
      }
      render();
    }
  }

  function ensureAssistant(session) {
    let msg = session.messages[session.messages.length - 1];
    if (!msg || msg.role !== "assistant" || msg.status === "done") {
      msg = { id: uid("m"), role: "assistant", content: "", tools: [], status: "streaming", ts: nowIso() };
      session.messages.push(msg);
    }
    return msg;
  }

  api.onChatEvent(({ sessionId, event }) => {
    const session = state.sessions.find((s) => s.id === sessionId);
    if (!session || !event) return;
    if (event.type === "session" && event.sessionId) { session.dshSessionId = event.sessionId; return; }
    if (event.type === "thinking") { state.thinkingSessions.set(sessionId, event.text ? "思考中…" : ""); return; }
    if (event.type === "status") {
      if (event.phase === "step_end" && event.usage) {
        state.config.totalTokens += Number(event.usage.totalTokens || 0);
        api.setConfig({ totalTokens: state.config.totalTokens }).catch(function () {});
      }
      return;
    }
    const msg = ensureAssistant(session);
    if (event.type === "text") { msg.content = event.text || msg.content; }
    else if (event.type === "tool_call") { msg.tools.push({ name: event.tool, status: "running", result: "" }); }
    else if (event.type === "tool_result") {
      const t = msg.tools.find((x) => x.status === "running") || msg.tools[msg.tools.length - 1];
      if (t) { t.status = event.status === "completed" ? "done" : "failed"; t.result = String(event.result || "").slice(0, 200); }
    }
    else if (event.type === "final") { msg.content = event.text || msg.content; msg.status = "done"; state.thinkingSessions.delete(sessionId); }
    session.updatedAt = nowIso();
    render();
  });

  api.onChatDone(async ({ sessionId, code, error, stderr }) => {
    const session = state.sessions.find((s) => s.id === sessionId);
    state.runningSessions.delete(sessionId); state.thinkingSessions.delete(sessionId);
    if (session) {
      let msg = session.messages[session.messages.length - 1];
      if (!msg || msg.role !== "assistant") { msg = ensureAssistant(session); }
      msg.status = "done";
      if (!msg.content) {
        msg.content = code === 0 ? "（已完成）" : "运行失败：" + (error || (stderr || "").trim().split(/\r?\n/).slice(-3).join(" ") || ("退出码 " + code));
      }
      session.updatedAt = nowIso();
    }
    await persist();
    try { state.workspaceInfo = await api.workspaceInfo(); } catch { /* ignore */ }
    render();
  });

  if (api.onTeamDispatch) {
    api.onTeamDispatch(function (payload) {
      const line = !payload ? "" : payload.phase === "plan" ? "已拆解 " + ((payload.tasks || []).length) + " 个子任务：" + (payload.tasks || []).map(function (t) { return t.assignee; }).join("、") : payload.phase === "start" ? "开始执行：" + payload.assignee + " · " + payload.title : payload.phase === "done" ? "完成：" + payload.assignee + " · " + String(payload.result || "").slice(0, 60) : payload.phase === "failed" ? "失败：" + payload.assignee + " · " + (payload.error || "") : payload.phase === "complete" ? String(payload.summary || "团队任务完成") : payload.phase === "error" ? "派发失败：" + (payload.error || "") : "";
      if (line) state.team.dispatchLog = [...(state.team.dispatchLog || []), line].slice(-40);
      if (payload && (payload.phase === "done" || payload.phase === "failed" || payload.phase === "complete" || payload.phase === "error")) { loadTeam().then(function () { render(); }).catch(function () { render(); }); }
      render();
    });
  }
  if (api.onAccioAuth) {
    api.onAccioAuth(function (payload) {
      state.accioWork.pending = false;
      if (payload && payload.status) state.accioWork.status = payload.status;
      if (payload && payload.ok) { state.accioWork.notice = "Accio Work 登录成功"; state.accioWork.error = ""; }
      else if (payload) { state.accioWork.error = String(payload.error || "Accio Work 登录失败"); }
      render();
    });
  }
  if (api.onAlibabaAuth) {
    api.onAlibabaAuth(function (payload) {
      if (payload && payload.status) state.alibaba = payload.status;
      if (payload && payload.ok) { state.alibabaAuthInfo = null; state.modalError = ""; state.alibabaNotice = "授权成功，已连接阿里国际站。"; }
      else if (payload) { state.modalError = "授权失败：" + (payload.error || ""); }
      render();
    });
  }
  if (api.onUpdateProgress) {
    api.onUpdateProgress(function (payload) {
      state.update.progress = payload && payload.total ? Math.round(payload.received / payload.total * 100) : 0;
      const el = document.getElementById("update-progress");
      if (el) el.textContent = state.update.progress + "%";
    });
  }
  api.onChatLog(({ line }) => { if (line) console.log("[dsh]", line); });
  api.onRuntimeLog((line) => {
    state.runtimeLog = (state.runtimeLog + String(line || "")).slice(-12000);
    const logEl = document.getElementById("runtime-log");
    if (logEl) { logEl.textContent = state.runtimeLog; logEl.scrollTop = logEl.scrollHeight; }
  });
  api.onRuntimeDone(async (result) => {
    state.runtimeInstalling = false;
    try { state.runtime = await api.runtimeStatus(); } catch { /* ignore */ }
    if (!result.ok) state.modalError = "安装失败：" + (result.error || "请检查网络后重试");
    else state.modalError = "";
    render();
  });

  async function installRuntime() {
    if (state.runtimeInstalling) return;
    state.runtimeInstalling = true; state.runtimeLog = ""; state.modalError = "";
    render();
    try { await api.installRuntime(); } catch (error) { state.runtimeInstalling = false; state.modalError = "安装失败：" + String(error && error.message ? error.message : error); render(); }
  }

  async function saveSettings() {
    const key = (state.config.apiKey || "").trim();
    if (key === "") { state.modalError = "请填写 DeepSeek API Key"; render(); return; }
    if (!state.runtime.ready) { state.modalError = "请先点击“一键安装运行时”"; render(); return; }
    const res = await api.setConfig({ apiKey: key, workspace: state.config.workspace, permission: state.config.permission });
    state.config = res.config;
    if (res.workspaceInfo) state.workspaceInfo = res.workspaceInfo;
    state.modal = null; state.modalError = "";
    await persist();
    render();
  }

  async function setView(view) {
    if (view === "new") { await newTask(); return; }
    state.view = view;
    state.modalError = "";
    if (view === "automations" || view === "library") {
      try { state.workspaceInfo = await api.workspaceInfo(); } catch { /* ignore */ }
    }
    if (view === "operations") { await loadOps(); }
    if (view === "team") { await loadTeam(); }
    if (view === "channels") { await loadChannels(); }
    if (view === "plugins") { await loadMarket(); }
    if (view === "connectors") { await loadAccioWorkStatus(); await loadMcpPolicy(); }
    if (view === "design") { await loadMedia(); }
    render();
  }

  async function saveMcpDraft() {
    const d = state.mcpDraft;
    if (!d || !/^[A-Za-z0-9_-]{1,32}$/.test(String(d.name || "").trim())) { state.modalError = "名称只能包含字母/数字/_/-，1-32 个字符"; return false; }
    const name = String(d.name).trim();
    if ((state.mcpServers || []).some(function (s) { return s.name === name && s.id !== d.id; })) { state.modalError = "已存在同名 MCP 连接器"; return false; }
    const server = {
      id: d.id || ("mcp-" + name + "-" + Date.now().toString(36)),
      name: name,
      transport: d.transport === "streamable-http" ? "streamable-http" : "stdio",
      enabled: d.enabled !== false,
      command: String(d.command || "").trim(),
      args: linesToArray(d.argsText),
      env: linesToMap(d.envText),
      url: String(d.urlText || "").trim(),
      headers: headersToMap(d.headersText),
    };
    if (server.transport === "stdio" && server.command === "") { state.modalError = "stdio 需要填写命令"; return false; }
    if (server.transport === "streamable-http" && !/^https?:\/\//i.test(server.url)) { state.modalError = "streamable-http 需要 http(s) URL"; return false; }
    const next = (state.mcpServers || []).filter(function (s) { return s.id !== server.id; }).concat([server]);
    try {
      const res = await api.mcpSave(next);
      state.mcpServers = res.servers || next;
      state.modal = null; state.modalError = ""; state.mcpDraft = null;
      const saved = state.mcpServers.find(function (s) { return s.name === name; });
      if (saved) await testMcp(saved);
      return true;
    } catch (error) {
      state.modalError = "保存失败：" + String(error && error.message ? error.message : error);
      return false;
    }
  }

  async function saveAlibabaDraft() {
    const d = state.alibabaDraft || {};
    const patch = {};
    for (const key of ["appKey", "appSecret", "redirectUri", "apiBase", "syncBase", "authBase"]) {
      if (typeof d[key] === "string" && d[key].trim() !== "") patch[key] = d[key].trim();
    }
    try {
      state.alibaba = await api.saveAlibabaConfig(patch);
      state.alibabaDraft.appSecret = "";
      state.alibabaNotice = "配置已保存";
      state.modalError = "";
      return true;
    } catch (error) {
      state.modalError = "保存失败：" + String(error && error.message ? error.message : error);
      return false;
    }
  }

  async function loadOps() {
    try {
      const results = await Promise.all([api.draftsList(), api.queueList(), api.opsDashboard()]);
      state.ops.drafts = results[0] || [];
      state.ops.queue = results[1] || [];
      state.ops.dashboard = results[2] || null;
    } catch (error) { state.ops.error = String(error && error.message ? error.message : error); }
  }

  async function loadTeam() {
    try { const data = await api.teamState(); state.team = { ...state.team, ...data, loaded: true, error: "" }; }
    catch (error) { state.team.error = String(error && error.message ? error.message : error); }
  }
  async function loadMarket() {
    try {
      const data = await api.marketState(); state.market = { ...state.market, ...data, loaded: true, error: "" };
      if (api.marketRemoteState) { const rs = await api.marketRemoteState(); state.market.remoteUrl = (rs && rs.indexUrl) || state.market.remoteUrl; state.market.remoteInstalled = (rs && rs.installed) || state.market.remoteInstalled; }
    } catch (error) { state.market.error = String(error && error.message ? error.message : error); }
  }
  async function loadExperts() {
    try {
      const st = await api.expertsState();
      state.experts = (st && st.experts) || []; state.teams = (st && st.teams) || [];
      if (!state.teams.some(function (t) { return t.id === state.config.teamId; })) { const first = state.teams[0]; if (first) state.config.teamId = first.id; }
      state.expertsError = "";
    } catch (error) { state.expertsError = String(error && error.message ? error.message : error); }
  }
  async function loadChannels() {
    try { if (api.channelsList) state.channels.list = (await api.channelsList()) || []; state.channels.error = ""; } catch (error) { state.channels.error = String(error && error.message ? error.message : error); }
  }
  async function loadMcpPolicy() { try { if (api.mcpPolicyGet) state.mcpPolicy = await api.mcpPolicyGet(); } catch (error) { /* ignore */ } }
  async function loadAccioWorkStatus() {
    try { state.accioWork.status = await api.accioStatus(); state.accioWork.error = ""; } catch (error) { state.accioWork.error = String(error && error.message ? error.message : error); }
  }
  async function loadMedia() {
    try {
      const results = await Promise.all([api.mediaAssets({ sessionId: state.currentSessionId }), api.mediaTemplates()]);
      state.media.assets = results[0] || []; state.media.templates = results[1] || []; state.media.error = "";
    } catch (error) { state.media.error = String(error && error.message ? error.message : error); }
  }
  function mediaApplyTemplate(template) {
    if (!template) return;
    state.media.templateId = template.id;
    state.media.tab = template.kind === "video" ? "video" : "image";
    const facts = state.media.facts || {};
    state.media.prompt = String(template.prompt || "").split("{product}").join(facts.product || "").split("{scene}").join(facts.scene || "").split("{feature}").join(facts.feature || "");
    if (template.aspectRatio) state.media.aspectRatio = template.aspectRatio;
    if (template.resolution) state.media.resolution = template.resolution;
    if (template.duration) state.media.duration = template.duration;
    if (template.ratio) state.media.ratio = template.ratio;
    if (template.mode) state.media.mode = template.mode;
  }
  async function pollVideoTask(taskId, attempt) {
    const n = Number(attempt || 0);
    try {
      const res = await api.accioVideoQuery({ taskId: taskId, sessionId: state.currentSessionId });
      const data = res && res.data ? res.data : {};
      const status = String(data.status || data.state || data.taskStatus || data.task_status || (res && res.asset ? "SUCCEEDED" : "处理中"));
      state.media.videoStatus = status;
      if (res && res.asset) { state.media.assets.unshift(res.asset); state.media.notice = "视频生成完成"; state.media.error = ""; state.media.videoTaskId = ""; }
      else if (/fail|error|cancel|reject/i.test(status)) { state.media.error = "视频任务失败：" + status; state.media.videoTaskId = ""; }
      else if (n < 40) { setTimeout(function () { pollVideoTask(taskId, n + 1); }, 5000); }
      else { state.media.error = "视频生成超时，可稍后点击“查询视频”"; }
      render();
    } catch (error) { state.media.error = "查询视频失败：" + String(error && error.message ? error.message : error); render(); }
  }

  async function syncSchemaXml() {
    const s = state.ops.schema;
    if (!s.fields || s.fields.length === 0) return s.xml || "";
    try { const res = await api.alibabaSchemaBuild({ fields: s.fields, values: s.values || {} }); s.xml = res.xml || ""; } catch (error) { state.ops.error = "生成 XML 失败：" + String(error && error.message ? error.message : error); }
    return s.xml || "";
  }
  function updateSchemaFromInput(t) {
    if (!t.dataset || !t.dataset.schemaPath) return false;
    const path = parseSchemaPath(t.dataset.schemaPath);
    let value = t.value;
    if (t.dataset.schemaMulti) {
      value = Array.from(document.querySelectorAll('[data-schema-multi="true"]')).filter(function (x) { return x.dataset.schemaPath === t.dataset.schemaPath && x.checked; }).map(function (x) { return x.value; });
    } else if (t.dataset.schemaAttributed) {
      const parts = String(t.value || "").split("|");
      value = { __value__: String(parts[0] || "").trim(), __attrs__: { fileId: String(parts[1] || "").trim() } };
    } else if (t.dataset.schemaList) {
      value = String(t.value || "").split(/[\n,]/).map(function (x) { return x.trim(); }).filter(Boolean);
    }
    setDeep(state.ops.schema.values, path, value);
    syncSchemaXml();
    return true;
  }

  function openConfirm(action, title, message, phrase, payload) {
    state.confirm = { action: action, title: title, message: message, phrase: phrase, payload: payload || null, text: "" };
    state.modal = "confirm"; state.modalError = ""; render();
  }

  async function runConfirm() {
    const c = state.confirm;
    if (!c) return;
    if (String((c.text || "")).trim() !== c.phrase) { state.modalError = "确认文本不匹配"; render(); return; }
    state.modal = null; state.modalError = "";
    const s = state.ops.schema;
    try {
      if (c.action === "publish-current") {
        const res = await api.alibabaSchemaAdd({ catId: s.catId, xml: s.xml, language: s.language, publishType: s.publishType, version: s.version, draft: false, confirm: true, confirmationText: "PUBLISH" });
        const pid = String(res.product_id ?? res.data?.product_id ?? "");
        await api.draftsSave({ title: s.title || ("类目 " + s.catId), catId: s.catId, xml: s.xml, language: s.language, publishType: s.publishType, version: s.version, productId: pid, status: "submitted" });
        state.ops.notice = "已提交发布：" + (pid || "已提交");
      } else if (c.action === "update-current") {
        const res = await api.alibabaSchemaUpdate({ catId: s.catId, xml: s.xml, productId: s.productId, language: s.language, publishType: s.publishType, version: s.version, confirm: true, confirmationText: "UPDATE" });
        state.ops.notice = "已提交更新：" + String(res.product_id ?? res.data?.product_id ?? s.productId ?? "");
      } else if (c.action === "publish-draft") {
        const draft = state.ops.drafts.find(function (d) { return d.id === c.payload; });
        if (!draft) throw new Error("草稿不存在");
        const res = await api.alibabaSchemaAdd({ catId: draft.catId, xml: draft.xml, language: draft.language || "en_US", publishType: draft.publishType || "default", version: draft.version || "trade.1.1", draft: false, confirm: true, confirmationText: "PUBLISH" });
        const pid = String(res.product_id ?? res.data?.product_id ?? draft.productId ?? "");
        await api.draftsSave(Object.assign({}, draft, { productId: pid, status: "submitted" }));
        state.ops.notice = "草稿已提交发布：" + (pid || draft.title);
      } else if (c.action === "queue-run") {
        const res = await api.queueRun({ confirmationText: c.phrase });
        state.ops.notice = res.ok ? "队列执行完成" : ("队列执行失败：" + (res.error || ""));
      }
    } catch (error) { state.ops.error = String(error && error.message ? error.message : error); }
    await loadOps();
    render();
  }

  async function checkUpdate(silent) {
    try {
      const info = await api.updateCheck();
      if (info && info.error) { if (!silent) { state.update.error = info.error; render(); } return; }
      state.update.info = info && info.available ? info : null;
      if (!state.update.info) state.update.downloaded = false;
      if (!silent) { state.update.error = ""; render(); }
    } catch (error) { if (!silent) { state.update.error = String(error && error.message ? error.message : error); render(); } }
  }

  async function downloadUpdate() {
    if (state.update.downloading) return;
    state.update.downloading = true; state.update.progress = 0; state.update.error = ""; render();
    try {
      const res = await api.updateDownload();
      state.update.downloading = false;
      if (res && res.ok) { state.update.downloaded = true; state.update.progress = 100; }
      else { state.update.error = (res && res.error) || "下载失败"; }
    } catch (error) { state.update.downloading = false; state.update.error = String(error && error.message ? error.message : error); }
    render();
  }

  async function installUpdate() {
    try {
      const res = await api.updateInstall();
      if (!res || !res.ok) { state.update.error = (res && res.error) || "安装失败"; render(); }
    } catch (error) { state.update.error = String(error && error.message ? error.message : error); render(); }
  }

  async function loadLibraryItem(kind, id) {
    try {
      const res = await api.libraryRead(kind, id);
      if (!res || res.ok === false) { state.library.error = (res && res.error) || "读取失败"; render(); return; }
      const item = res.item;
      state.library = { kind: item.kind, id: item.id, title: item.title, content: item.content, revision: item.revision, editing: true, conflict: false, error: "", notice: "" };
    } catch (error) { state.library.error = String(error && error.message ? error.message : error); }
    render();
  }

  async function saveLibrary(force) {
    const lib = state.library;
    try {
      const res = await api.librarySave({ kind: lib.kind, id: lib.id || undefined, title: lib.title, content: lib.content, expectedRevision: force ? undefined : (lib.revision || undefined) });
      if (res && res.conflict) { state.library.conflict = true; state.library.error = "保存冲突：文件已被其他窗口/进程修改"; render(); return; }
      if (!res || res.ok === false) { state.library.error = (res && res.error) || "保存失败"; render(); return; }
      const item = res.item;
      state.library = { kind: item.kind, id: item.id, title: item.title, content: item.content, revision: item.revision, editing: true, conflict: false, error: "", notice: "已保存" };
      state.workspaceInfo = await api.workspaceInfo();
    } catch (error) { state.library.error = String(error && error.message ? error.message : error); }
    render();
  }

  async function deleteLibrary() {
    const lib = state.library;
    if (!lib.id) return;
    try {
      await api.libraryDelete(lib.kind, lib.id);
      state.library = { kind: lib.kind, id: "", title: "", content: "", revision: "", editing: false, conflict: false, error: "", notice: "已删除" };
      state.workspaceInfo = await api.workspaceInfo();
    } catch (error) { state.library.error = String(error && error.message ? error.message : error); }
    render();
  }

  async function testMcp(server) {
    if (!server) return;
    state.mcpStatus[server.id] = { status: "testing" }; render();
    const res = await api.mcpTest(server);
    state.mcpStatus[server.id] = res && res.ok ? { status: "ok", tools: res.tools || [] } : { status: "error", error: (res && res.error) || "连接失败" };
    render();
  }

  async function addMcpServer(server, test) {
    const next = (state.mcpServers || []).filter(function (s) { return s.name !== server.name; }).concat([server]);
    try {
      const res = await api.mcpSave(next);
      state.mcpServers = res.servers || next;
      state.modal = null; state.modalError = "";
      if (test !== false) { const saved = state.mcpServers.find(function (s) { return s.name === server.name; }); if (saved) await testMcp(saved); }
      render();
    } catch (error) { state.modalError = "保存失败：" + String(error && error.message ? error.message : error); render(); }
  }

  async function checkMcpStatus() {
    for (const server of state.mcpServers || []) {
      if (server.enabled === false) continue;
      await testMcp(server);
    }
  }

  document.addEventListener("click", async function (event) {
    const el = event.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;
    if (action === "noop") return;
    if (action === "nav") { await setView(el.dataset.view); return; }
    if (action === "new-task") { await newTask(); return; }
    if (action === "session") { state.currentSessionId = el.dataset.id; state.sessionNotice = ""; state.view = "chat"; render(); return; }
    if (action === "session-delete") {
      const id = el.dataset.id;
      const target = state.sessions.find(function (x) { return x.id === id; });
      if (!target) return;
      if (typeof window.confirm === "function" && !window.confirm("删除会话“" + (target.title || "新任务") + "”？\n删除前会把对话重点整理并写入长期记忆（MEMORY.md）。")) return;
      try {
        if (isSessionRunning(id) && api.chatCancel) { try { await api.chatCancel({ sessionId: id }); } catch (e) { /* ignore */ } }
        const res = await api.deleteSession({ id: id });
        state.sessions = (res && Array.isArray(res.sessions)) ? res.sessions : state.sessions.filter(function (x) { return x.id !== id; });
        state.runningSessions.delete(id); state.thinkingSessions.delete(id);
        if (state.currentSessionId === id) {
          state.currentSessionId = state.sessions.length ? state.sessions[0].id : "";
          if (!state.currentSessionId) createSession();
        }
        state.sessionNotice = res && res.memorySaved ? "会话已删除，重点已写入长期记忆（MEMORY.md）" : (res && res.memoryError ? "会话已删除，但写入记忆失败：" + res.memoryError : "会话已删除");
        state.view = "chat";
      } catch (error) { state.sessionNotice = "删除会话失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "toggle-sessions") { state.showAllSessions = !state.showAllSessions; render(); return; }
    if (action === "expert-new") { state.expertDraft = { isNew: true, id: "", name: "", badge: "", desc: "", prompt: "", skillsText: "" }; state.teamDraft = null; state.expertsNotice = ""; render(); return; }
    if (action === "expert-edit") { const e = expertList().find(function (x) { return x.id === el.dataset.id; }); if (e) { state.expertDraft = { isNew: false, id: e.id, name: e.name, badge: e.badge || "", desc: e.desc || "", prompt: e.prompt || "", skillsText: (e.skills || []).join(", "), builtin: Boolean(e.builtin) }; state.teamDraft = null; state.expertsNotice = ""; render(); } return; }
    if (action === "expert-cancel") { state.expertDraft = null; render(); return; }
    if (action === "expert-save") {
      try {
        const d = state.expertDraft; if (!d) return;
        const payload = { name: d.name, badge: d.badge, desc: d.desc, prompt: d.prompt, skills: d.skillsText };
        if (!d.isNew) payload.id = d.id;
        const res = await api.expertsSave(payload);
        state.experts = res.experts || state.experts; state.teams = res.teams || state.teams; state.expertDraft = null; state.expertsNotice = "专家已保存"; state.expertsError = "";
      } catch (e) { state.expertsError = "保存专家失败：" + String(e && e.message ? e.message : e); }
      render(); return;
    }
    if (action === "expert-delete") {
      try {
        if (typeof window.confirm === "function" && !window.confirm("删除这个专家？它在专家团中的成员资格也会被移除。")) return;
        const id = el.dataset.id; const res = await api.expertsDelete({ id: id });
        state.experts = res.experts || state.experts; state.teams = res.teams || state.teams;
        if (state.config.agent === id) { state.config.agent = "general"; await saveConfig({ agent: "general" }); }
        state.expertsNotice = "专家已删除"; state.expertsError = "";
      } catch (e) { state.expertsError = "删除专家失败：" + String(e && e.message ? e.message : e); }
      render(); return;
    }
    if (action === "team-new") { state.teamDraft = { isNew: true, id: "", name: "", description: "", lead: "lead", mode: "sequential", prompt: "", members: ["lead"] }; state.expertDraft = null; state.expertsNotice = ""; render(); return; }
    if (action === "team-edit") { const t = (state.teams || []).find(function (x) { return x.id === el.dataset.id; }); if (t) { state.teamDraft = { isNew: false, id: t.id, name: t.name, description: t.description || "", lead: t.lead || "lead", mode: t.mode || "sequential", prompt: t.prompt || "", members: (t.members || []).slice() }; state.expertDraft = null; state.expertsNotice = ""; render(); } return; }
    if (action === "team-cancel") { state.teamDraft = null; render(); return; }
    if (action === "team-save") {
      try {
        const d = state.teamDraft; if (!d) return;
        const members = Array.from(document.querySelectorAll("[data-team-member]:checked")).map(function (x) { return x.dataset.teamMember; });
        const payload = { name: d.name, description: d.description, lead: d.lead, mode: d.mode, prompt: d.prompt, members: members };
        if (!d.isNew) payload.id = d.id;
        const res = await api.teamsSave(payload);
        state.teams = res.teams || state.teams; state.experts = res.experts || state.experts; state.teamDraft = null; state.expertsNotice = "专家团已保存"; state.expertsError = "";
        if (!state.config.teamId || !state.teams.some(function (x) { return x.id === state.config.teamId; })) { const t = (res.team && res.team.id ? state.teams.find(function (x) { return x.id === res.team.id; }) : null) || state.teams[0]; if (t) await saveConfig({ teamId: t.id }); }
      } catch (e) { state.expertsError = "保存专家团失败：" + String(e && e.message ? e.message : e); }
      render(); return;
    }
    if (action === "team-delete") {
      try {
        if (typeof window.confirm === "function" && !window.confirm("删除这个专家团？")) return;
        const id = el.dataset.id; const res = await api.teamsDelete({ id: id });
        state.teams = res.teams || state.teams;
        if (state.config.teamId === id) { const t = state.teams[0]; await saveConfig({ teamId: t ? t.id : "" }); }
        state.expertsNotice = "专家团已删除"; state.expertsError = "";
      } catch (e) { state.expertsError = "删除专家团失败：" + String(e && e.message ? e.message : e); }
      render(); return;
    }
    if (action === "team-select") {
      try { await saveConfig({ teamId: el.dataset.id, agentMode: "team" }); state.expertsNotice = "已切换到专家团：" + ((state.teams.find(function (t) { return t.id === el.dataset.id; }) || {}).name || el.dataset.id); state.expertsError = ""; }
      catch (e) { state.expertsError = String(e && e.message ? e.message : e); }
      render(); return;
    }
    if (action === "mode") {
      const mode = el.dataset.mode === "team" ? "team" : "expert";
      await saveConfig({ agentMode: mode });
      if (mode === "team" && (!state.config.teamId || !state.teams.some(function (t) { return t.id === state.config.teamId; }))) { const t = state.teams[0]; if (t) await saveConfig({ teamId: t.id }); }
      state.view = "agents"; state.expertDraft = null; state.teamDraft = null; render(); return;
    }
    if (action === "tab") { state.activeTab = el.dataset.tab; render(); return; }
    if (action === "agent") {
      await saveConfig({ agent: el.dataset.id });
      const s = currentSession();
      if (s && (!s.messages || s.messages.length === 0)) s.agent = el.dataset.id;
      state.view = "chat";
      render();
      return;
    }
    if (action === "suggestion") { state.draft = el.dataset.text || ""; state.view = "chat"; render(); focusComposer(); return; }
    if (action === "quick") { state.draft = el.dataset.text || ""; state.view = "chat"; render(); focusComposer(); return; }
    if (action === "send") { await sendMessage(); return; }
    if (action === "cancel") { const sid = state.currentSessionId; try { await api.chatCancel({ sessionId: sid }); } catch { /* ignore */ } state.runningSessions.delete(sid); state.thinkingSessions.delete(sid); render(); return; }
    if (action === "toggle-permission") { await saveConfig({ permission: state.config.permission === "full" ? "workspace" : "full" }); render(); return; }
    if (action === "open-settings") { state.modal = "settings"; state.modalError = ""; render(); return; }
    if (action === "close-modal") { state.modal = null; state.modalError = ""; render(); return; }
    if (action === "save-settings") { await saveSettings(); return; }
    if (action === "install-runtime") { await installRuntime(); return; }
    if (action === "choose-workspace") {
      try {
        const res = await api.chooseWorkspace();
        if (!res.canceled) { state.config = res.config; state.workspaceInfo = res.workspaceInfo; render(); }
      } catch (error) { state.modalError = String(error && error.message ? error.message : error); render(); }
      return;
    }
    if (action === "automation") {
      const enabled = el.dataset.enabled !== "true";
      try { state.workspaceInfo = await api.toggleAutomation(el.dataset.id, enabled); render(); } catch { /* ignore */ }
      return;
    }
    if (action === "mcp-new") { state.mcpDraft = newMcpDraft(); state.modalError = ""; state.modal = "mcp"; render(); return; }
    if (action === "mcp-edit") {
      const server = (state.mcpServers || []).find(function (s) { return s.id === el.dataset.id; });
      if (server) { state.mcpDraft = mcpDraftFrom(server); state.modalError = ""; state.modal = "mcp"; render(); }
      return;
    }
    if (action === "mcp-delete") {
      const next = (state.mcpServers || []).filter(function (s) { return s.id !== el.dataset.id; });
      try { const res = await api.mcpSave(next); state.mcpServers = res.servers || next; } catch (error) { state.modalError = String(error && error.message ? error.message : error); }
      render();
      return;
    }
    if (action === "mcp-toggle") {
      const list = (state.mcpServers || []).map(function (s) { return s.id === el.dataset.id ? Object.assign({}, s, { enabled: !(s.enabled !== false) }) : s; });
      try { const res = await api.mcpSave(list); state.mcpServers = res.servers || list; } catch (error) { state.modalError = String(error && error.message ? error.message : error); }
      render();
      return;
    }
    if (action === "mcp-save") { await saveMcpDraft(); render(); return; }
    if (action === "alibaba-open") {
      const st = state.alibaba || {};
      state.alibabaDraft = { appKey: "", appSecret: "", redirectUri: st.redirectUri || "", apiBase: st.apiBase || "", syncBase: st.syncBase || "", authBase: st.authBase || "", code: "" };
      state.modalError = ""; state.alibabaNotice = ""; state.alibabaAuthInfo = null; state.modal = "alibaba"; render(); return;
    }
    if (action === "alibaba-save") { await saveAlibabaDraft(); render(); return; }
    if (action === "alibaba-authorize") {
      await saveAlibabaDraft();
      if (!state.alibaba.configured) { state.modalError = "请先填写 AppKey 和 AppSecret 并保存"; render(); return; }
      try {
        const info = await api.alibabaAuthorize();
        state.alibabaAuthInfo = info;
        await api.openExternal(info.authUrl);
      } catch (error) { state.modalError = String(error && error.message ? error.message : error); }
      render();
      return;
    }
    if (action === "alibaba-complete") {
      try {
        state.alibaba = await api.alibabaComplete({ code: (state.alibabaDraft && state.alibabaDraft.code) || "" });
        state.alibabaAuthInfo = null; state.modalError = ""; state.alibabaNotice = "授权成功";
      } catch (error) { state.modalError = "授权失败：" + String(error && error.message ? error.message : error); }
      render();
      return;
    }
    if (action === "alibaba-refresh") {
      try { state.alibaba = await api.alibabaRefresh(); state.alibabaNotice = "令牌已刷新"; } catch (error) { state.modalError = "刷新失败：" + String(error && error.message ? error.message : error); }
      render();
      return;
    }
    if (action === "alibaba-disconnect") {
      try { state.alibaba = await api.alibabaDisconnect(); state.alibabaNotice = "已断开"; } catch (error) { state.modalError = String(error && error.message ? error.message : error); }
      render();
      return;
    }
    if (action === "alibaba-test") {
      try {
        const res = await api.alibabaTest();
        if (res.ok) { state.alibabaNotice = "连接成功：" + String(res.sample || "").slice(0, 160); state.modalError = ""; }
        else { state.modalError = "连接失败：" + (res.error || ""); state.alibabaNotice = ""; }
      } catch (error) { state.modalError = "连接失败：" + String(error && error.message ? error.message : error); }
      render();
      return;
    }
    if (action === "mcp-test") { const server = (state.mcpServers || []).find(function (s) { return s.id === el.dataset.id; }); if (server) await testMcp(server); return; }
    if (action === "mcp-install-sbroenne") {
      try {
        const res = await api.mcpInstallSbroenne();
        if (!res || !res.ok) { state.modalError = "安装失败：" + ((res && res.error) || ""); render(); return; }
        await addMcpServer(res.server, true);
      } catch (error) { state.modalError = "安装失败：" + String(error && error.message ? error.message : error); render(); }
      return;
    }
    if (action === "mcp-add-cursortouch") {
      await addMcpServer({ id: "mcp-cursortouch", name: "cursortouch", transport: "stdio", command: "uvx", args: ["windows-mcp", "serve"], env: {}, enabled: true }, true);
      return;
    }
    if (action === "lib-open") { await loadLibraryItem(el.dataset.kind, el.dataset.id); return; }
    if (action === "lib-new") { state.library = { kind: "artifact", id: "", title: "", content: "", revision: "", editing: true, conflict: false, error: "", notice: "" }; render(); return; }
    if (action === "lib-new-skill") { state.library = { kind: "skill", id: "", title: "new-skill", content: "---\nname: new-skill\ndescription: 描述\n---\n\n# 新技能\n", revision: "", editing: true, conflict: false, error: "", notice: "" }; render(); return; }
    if (action === "lib-refresh") { try { state.workspaceInfo = await api.workspaceInfo(); } catch (error) { /* ignore */ } render(); return; }
    if (action === "lib-save") { await saveLibrary(false); return; }
    if (action === "lib-force-save") { await saveLibrary(true); return; }
    if (action === "lib-reload") { if (state.library.id) await loadLibraryItem(state.library.kind, state.library.id); return; }
    if (action === "lib-delete") { await deleteLibrary(); return; }
    if (action === "ops-refresh") { await loadOps(); render(); return; }
    if (action === "ops-schema-get") {
      const s = state.ops.schema;
      try {
        const res = await api.alibabaSchemaGet({ catId: s.catId, language: s.language, publishType: s.publishType, version: s.version });
        state.ops.schema.xml = (res && res.data) || "";
        state.ops.schema.fields = (res && res.fields) || [];
        state.ops.schema.required = (res && res.required) || [];
        state.ops.schema.values = {};
        state.ops.schema.diff = null;
        state.ops.notice = "已获取 Schema：" + state.ops.schema.fields.length + " 个字段"; state.ops.error = "";
      } catch (error) { state.ops.error = "获取 Schema 失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "ops-save-draft") {
      const s = state.ops.schema;
      await syncSchemaXml();
      try {
        await api.draftsSave({ title: s.title || ("类目 " + s.catId), catId: s.catId, language: s.language, publishType: s.publishType, version: s.version, xml: s.xml, productId: s.productId });
        state.ops.notice = "草稿已保存"; state.ops.error = ""; await loadOps();
      } catch (error) { state.ops.error = "保存草稿失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "ops-create-draft") {
      const s = state.ops.schema;
      await syncSchemaXml();
      try {
        const res = await api.alibabaSchemaAdd({ catId: s.catId, xml: s.xml, language: s.language, publishType: s.publishType, version: s.version, draft: true });
        const pid = String((res && (res.product_id || (res.data && res.data.product_id))) || "");
        state.ops.schema.productId = pid;
        state.ops.notice = "平台草稿已创建：" + (pid || "已创建"); state.ops.error = "";
        await api.draftsSave({ title: s.title || ("类目 " + s.catId), catId: s.catId, language: s.language, publishType: s.publishType, version: s.version, xml: s.xml, productId: pid, status: "draft" });
        await loadOps();
      } catch (error) { state.ops.error = "创建草稿失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "ops-schema-mode") { state.ops.schema.mode = el.dataset.mode === "form" ? "form" : "xml"; if (state.ops.schema.mode === "form" && (!state.ops.schema.fields || !state.ops.schema.fields.length)) { state.ops.error = "请先获取 Schema，再使用字段表单"; } render(); return; }
    if (action === "ops-schema-load-form") { try { const res = await api.alibabaSchemaValues({ xml: state.ops.schema.xml || "", fields: state.ops.schema.fields || [] }); state.ops.schema.values = res.values || {}; state.ops.schema.mode = "form"; state.ops.notice = "已从 XML 载入表单"; state.ops.error = ""; } catch (error) { state.ops.error = "载入表单失败：" + String(error && error.message ? error.message : error); } render(); return; }
    if (action === "ops-diff") { try { await syncSchemaXml(); const diff = await api.alibabaSchemaDiff({ oldXml: state.ops.schema.baseXml || "", newXml: state.ops.schema.xml || "" }); state.ops.schema.diff = diff; state.ops.notice = state.ops.schema.baseXml ? "已生成差异" : "没有基准草稿；显示当前 XML 内容"; state.ops.error = ""; } catch (error) { state.ops.error = "差异对比失败：" + String(error && error.message ? error.message : error); } render(); return; }
    if (action === "schema-add-item") { const path = parseSchemaPath(el.dataset.path); let arr = getPath(state.ops.schema.values, path); if (!Array.isArray(arr)) { arr = []; setDeep(state.ops.schema.values, path, arr); } arr.push({}); await syncSchemaXml(); render(); return; }
    if (action === "schema-remove-item") { const path = parseSchemaPath(el.dataset.path); const index = Number(path.pop()); let arr = getPath(state.ops.schema.values, path); if (Array.isArray(arr) && Number.isFinite(index)) { arr.splice(index, 1); await syncSchemaXml(); render(); } return; }
    if (action === "ops-publish") { await syncSchemaXml(); openConfirm("publish-current", "确认发布", "这会将商品正式提交到阿里国际站审核，请确认 XML、类目与价格。", "PUBLISH"); return; }
    if (action === "ops-update") { await syncSchemaXml(); openConfirm("update-current", "确认更新", "这会更新已有商品，请输入 UPDATE 确认。", "UPDATE"); return; }
    if (action === "ops-load-draft") {
      const d = (state.ops.drafts || []).find(function (x) { return x.id === el.dataset.id; });
      if (d) {
        const prev = state.ops.schema || {};
        state.ops.schema = { title: d.title || "", catId: d.catId || "", language: d.language || "en_US", publishType: d.publishType || "default", version: d.version || "trade.1.1", xml: d.xml || "", productId: d.productId || "", fields: prev.fields || [], required: prev.required || [], values: {}, baseXml: d.xml || "", diff: null, mode: (prev.fields || []).length ? "form" : "xml" };
        try {
          if (!(state.ops.schema.fields || []).length && d.catId) {
            const res = await api.alibabaSchemaGet({ catId: d.catId, language: d.language || "en_US", publishType: d.publishType || "default", version: d.version || "trade.1.1" });
            state.ops.schema.fields = (res && res.fields) || []; state.ops.schema.required = (res && res.required) || []; state.ops.schema.mode = "form";
          }
          if ((state.ops.schema.fields || []).length && d.xml) { const values = await api.alibabaSchemaValues({ xml: d.xml, fields: state.ops.schema.fields }); state.ops.schema.values = values.values || {}; state.ops.schema.mode = "form"; }
        } catch (error) { state.ops.error = "载入草稿表单失败：" + String(error && error.message ? error.message : error); }
        state.ops.notice = "已载入草稿"; render();
      }
      return;
    }
    if (action === "ops-delete-draft") { await api.draftsDelete(el.dataset.id); await loadOps(); render(); return; }
    if (action === "ops-enqueue") { await api.queueEnqueue({ draftId: el.dataset.id, action: "draft" }); await loadOps(); render(); return; }
    if (action === "ops-publish-draft") { openConfirm("publish-draft", "确认发布草稿", "将草稿正式提交到阿里国际站，请输入 PUBLISH 确认。", "PUBLISH", el.dataset.id); return; }
    if (action === "ops-queue-run") { openConfirm("queue-run", "确认执行队列", "队列中的 publish 动作会正式提交发布；draft 动作创建草稿。请输入 PUBLISH 确认。", "PUBLISH"); return; }
    if (action === "ops-queue-clear") { await api.queueClear(); await loadOps(); render(); return; }
    if (action === "ops-queue-retry-failed") { try { const failed = (state.ops.queue || []).filter(function (q) { return q.status === "failed" || q.status === "retrying"; }); for (const q of failed) await api.queueRetry(q.id); state.ops.notice = "已重置 " + failed.length + " 个失败项为待处理"; state.ops.error = ""; } catch (error) { state.ops.error = String(error && error.message ? error.message : error); } await loadOps(); render(); return; }
    if (action === "ops-sync") {
      try { const snap = await api.opsSync(); state.ops.notice = "同步完成：商品 " + (snap.products || []).length + "，订单 " + (snap.orders || []).length; state.ops.error = (snap.errors || []).join("；"); } catch (error) { state.ops.error = "同步失败：" + String(error && error.message ? error.message : error); }
      await loadOps(); render(); return;
    }
    if (action === "ops-sync-status") {
      try { const res = await api.opsSyncStatus(); if (res && res.ok === false) state.ops.error = res.error || "同步失败"; else state.ops.notice = "审核状态已同步"; } catch (error) { state.ops.error = "同步失败：" + String(error && error.message ? error.message : error); }
      await loadOps(); render(); return;
    }
    if (action === "ops-daily") {
      try { const res = await api.opsDailyReport(); state.ops.notice = "日报已生成：" + (res && res.path ? res.path : ""); } catch (error) { state.ops.error = "生成日报失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "market-remote-refresh") {
      state.market.remoteLoading = true; state.market.error = ""; render();
      try {
        const url = String(state.market.remoteUrl || "").trim();
        await api.marketRemoteSetUrl({ indexUrl: url });
        const res = await api.marketRemoteFetch({ indexUrl: url });
        state.market.remoteIndex = (res && res.index) || null; state.market.notice = "已拉取远程市场：技能 " + (((res && res.index && res.index.skills) || []).length) + "，插件 " + (((res && res.index && res.index.plugins) || []).length);
      } catch (error) { state.market.error = "拉取远程市场失败：" + String(error && error.message ? error.message : error); }
      state.market.remoteLoading = false; render(); return;
    }
    if (action === "market-remote-install") {
      try { const res = await api.marketRemoteInstall({ kind: el.dataset.kind, id: el.dataset.id, indexUrl: state.market.remoteUrl }); if (res && res.state && res.state.installed) state.market.remoteInstalled = res.state.installed; state.market.notice = "已安装：" + el.dataset.id + (res && res.version ? " v" + res.version : ""); state.market.error = ""; }
      catch (error) { state.market.error = "安装失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "market-remote-uninstall") {
      try { const res = await api.marketRemoteUninstall({ kind: el.dataset.kind, id: el.dataset.id }); if (res && res.state && res.state.installed) state.market.remoteInstalled = res.state.installed; state.market.notice = "已卸载：" + el.dataset.id; state.market.error = ""; }
      catch (error) { state.market.error = "卸载失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "market-install-skill") {
      try { await api.marketInstallSkill(el.dataset.id); state.market.notice = "技能已安装，可在资料库/技能中查看"; state.market.error = ""; await loadMarket(); } catch (error) { state.market.error = "安装技能失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "market-uninstall-skill") {
      try { await api.marketUninstallSkill(el.dataset.id); state.market.notice = "技能已卸载"; await loadMarket(); } catch (error) { state.market.error = "卸载技能失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "market-save-connector") {
      try {
        const id = el.dataset.id; const payload = { id: id };
        document.querySelectorAll('[data-connector-field^="' + id + '."]').forEach(function (input) { payload[input.dataset.connectorField.slice(id.length + 1)] = input.value; });
        await api.marketSaveConnector(payload); state.market.notice = "连接器配置已保存（仅非敏感字段）"; state.market.error = ""; await loadMarket();
      } catch (error) { state.market.error = "保存连接器失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "market-test-connector") {
      try {
        const id = el.dataset.id; const payload = { id: id };
        document.querySelectorAll('[data-connector-field^="' + id + '."]').forEach(function (input) { payload[input.dataset.connectorField.slice(id.length + 1)] = input.value; });
        await api.marketSaveConnector(payload);
        const res = await api.marketTestConnector({ id: id }); state.market.testResults = { ...state.market.testResults, [id]: res }; state.market.notice = res.ok ? "连接测试通过" : (res.planned ? "该连接器尚未实现实时 API" : "连接测试失败");
      } catch (error) { state.market.error = "测试连接失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "market-save-secret") {
      try {
        const id = el.dataset.id; const fields = {};
        document.querySelectorAll('[data-connector-secret^="' + id + '."]').forEach(function (input) { fields[input.dataset.connectorSecret.slice(id.length + 1)] = input.value; });
        await api.connectorSaveSecret({ id: id, fields: fields });
        document.querySelectorAll('[data-connector-secret^="' + id + '."]').forEach(function (input) { input.value = ""; });
        state.market.notice = "连接器密钥已加密保存"; state.market.error = "";
      } catch (error) { state.market.error = "保存密钥失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "market-fetch-products") {
      try { const res = await api.connectorProducts({ id: el.dataset.id, limit: 5 }); state.market.testResults = { ...(state.market.testResults || {}), [el.dataset.id]: res }; state.market.notice = "读取商品 " + ((res && res.items) || []).length + " 条"; state.market.error = ""; }
      catch (error) { state.market.error = "读取商品失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "market-fetch-orders") {
      try { const res = await api.connectorOrders({ id: el.dataset.id, limit: 5 }); state.market.testResults = { ...(state.market.testResults || {}), [el.dataset.id]: res }; state.market.notice = "读取订单 " + ((res && res.items) || []).length + " 条"; state.market.error = ""; }
      catch (error) { state.market.error = "读取订单失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "market-create-draft") {
      try { const res = await api.connectorCreateDraft({ id: el.dataset.id, title: "OpenAccio 测试草稿" }); state.market.testResults = { ...(state.market.testResults || {}), [el.dataset.id]: res }; state.market.notice = "草稿已创建：" + ((res && res.product && res.product.id) || ""); state.market.error = ""; }
      catch (error) { state.market.error = "创建草稿失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "mcp-policy-save") {
      try {
        const agents = {};
        for (const a of expertList()) {
          const restrictEl = document.querySelector('[data-mcp-restrict="' + a.id + '"]');
          if (!restrictEl || !restrictEl.checked) continue;
          const servers = Array.from(document.querySelectorAll('[data-mcp-agent="' + a.id + '"]:checked')).map(function (x) { return x.dataset.mcpServer; });
          let allowTools = {};
          const ta = document.querySelector('[data-mcp-allow="' + a.id + '"]');
          if (ta && ta.value.trim()) { try { allowTools = JSON.parse(ta.value); } catch (e) { throw new Error(a.name + " 的工具白名单不是合法 JSON"); } }
          agents[a.id] = { servers: servers, allowTools: allowTools };
        }
        state.mcpPolicy = await api.mcpPolicySave({ agents: agents });
        state.mcpNotice = "MCP 绑定已保存，下一轮对话生效"; state.market.error = "";
      } catch (error) { state.mcpNotice = "保存失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "account-accio") {
      const loggedIn = Boolean((state.accioWork.status || {}).loggedIn);
      if (loggedIn) { await setView("connectors"); return; }
      try { state.accioWork.pending = true; state.accioWork.error = ""; state.accioWork.notice = "正在打开 Accio 登录页…"; const res = await api.accioLogin(); state.accioWork.loginUrl = (res && res.loginUrl) || ""; state.accioWork.notice = "浏览器已打开 Accio 登录页，请完成登录"; }
      catch (error) { state.accioWork.pending = false; state.accioWork.error = "启动 Accio 登录失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "accio-status") { await loadAccioWorkStatus(); render(); return; }
    if (action === "accio-login") {
      try { state.accioWork.pending = true; state.accioWork.error = ""; state.accioWork.notice = "正在打开 Accio 登录页…"; const res = await api.accioLogin(); state.accioWork.loginUrl = (res && res.loginUrl) || ""; state.accioWork.notice = "浏览器已打开 Accio 登录页，请完成登录"; }
      catch (error) { state.accioWork.pending = false; state.accioWork.error = "启动 Accio 登录失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "accio-logout") {
      try { state.accioWork.pending = false; await api.accioLogout(); state.accioWork.gatewayTools = []; state.accioWork.gatewayResult = ""; await loadAccioWorkStatus(); state.accioWork.notice = "已退出 Accio Work"; } catch (error) { state.accioWork.error = String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "accio-refresh") {
      try { await api.accioRefresh(); await loadAccioWorkStatus(); state.accioWork.notice = "Accio token 已刷新"; } catch (error) { state.accioWork.error = String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "accio-gateway-tools") {
      state.accioWork.gatewayBusy = true; render();
      try { const res = await api.accioGatewayTools(); state.accioWork.gatewayTools = (res && res.tools) || []; if (res && res.gateway) state.accioWork.status = { ...(state.accioWork.status || {}), gateway: res.gateway }; if (!state.accioWork.gatewayToolName && state.accioWork.gatewayTools[0]) state.accioWork.gatewayToolName = state.accioWork.gatewayTools[0].name; state.accioWork.notice = "已加载 " + state.accioWork.gatewayTools.length + " 个 Accio 网关工具"; state.accioWork.error = ""; }
      catch (error) { state.accioWork.error = String(error && error.message ? error.message : error); }
      state.accioWork.gatewayBusy = false; render(); return;
    }
    if (action === "accio-gateway-call") {
      state.accioWork.gatewayBusy = true; render();
      try {
        const name = state.accioWork.gatewayToolName || (state.accioWork.gatewayTools[0] && state.accioWork.gatewayTools[0].name) || ""; if (!name) throw new Error("请先加载并选择网关工具");
        const args = JSON.parse(state.accioWork.gatewayArgs || "{}"); const res = await api.accioGatewayCall({ name, arguments: args }); state.accioWork.gatewayResult = JSON.stringify(res, null, 2); state.accioWork.error = ""; state.accioWork.notice = "网关工具已返回结果";
      } catch (error) { state.accioWork.error = "调用网关工具失败：" + String(error && error.message ? error.message : error); }
      state.accioWork.gatewayBusy = false; render(); return;
    }
    if (action === "media-tab") { state.media.tab = el.dataset.tab === "video" ? "video" : "image"; render(); return; }
    if (action === "media-apply-template") { const t = (state.media.templates || []).find(function (x) { return x.id === state.media.templateId; }); if (t) mediaApplyTemplate(t); render(); return; }
    if (action === "media-save-template") {
      const p = String(state.media.prompt || "").trim(); if (!p) { state.media.error = "先生成或填写 Prompt，再保存为模板"; render(); return; }
      const t = { id: "custom-" + Date.now().toString(36), name: "自定义 · " + p.slice(0, 24), kind: state.media.tab, prompt: p, aspectRatio: state.media.aspectRatio, resolution: state.media.resolution, duration: Number(state.media.duration || 8), ratio: state.media.ratio, mode: state.media.tab === "video" ? "t2v" : undefined };
      try { const next = [...(state.media.templates || []), t]; await api.mediaSaveTemplates(next); state.media.templates = next; state.media.notice = "模板已保存"; state.media.error = ""; } catch (error) { state.media.error = "保存模板失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "media-generate") {
      if (!(state.accioWork.status || {}).loggedIn) { state.media.error = "请先在连接器页登录 Accio Work"; render(); return; }
      const p = String(state.media.prompt || "").trim(); if (!p) { state.media.error = "请填写生成 Prompt"; render(); return; }
      state.media.busy = true; state.media.error = ""; state.media.notice = "正在生成图片…"; render();
      try {
        const count = Math.min(Math.max(Number(state.media.count) || 1, 1), 4);
        const res = await api.accioMediaGenerate({ prompt: p, modelCode: state.media.model, aspectRatio: state.media.aspectRatio, resolution: state.media.resolution, count: count, sessionId: state.currentSessionId });
        const list = (res && res.assets) || (res && res.asset ? [res.asset] : []);
        for (let i = list.length - 1; i >= 0; i -= 1) state.media.assets.unshift(list[i]);
        state.media.notice = "已生成 " + list.length + " 张图片" + (res && res.model ? "（" + res.model + "）" : "") + (res && res.errors && res.errors.length ? "；有 " + res.errors.length + " 次失败" : "");
      } catch (error) { state.media.error = "图片生成失败：" + String(error && error.message ? error.message : error); }
      state.media.busy = false; render(); return;
    }
    if (action === "media-edit-generate") {
      if (!(state.accioWork.status || {}).loggedIn) { state.media.error = "请先登录 Accio Work（左下角或连接器页）"; render(); return; }
      if (!state.media.ref || !state.media.ref.dataUri) { state.media.error = "请先选择参考图"; render(); return; }
      const p = String(state.media.prompt || "").trim(); if (!p) { state.media.error = "请填写生成提示词"; render(); return; }
      state.media.busy = true; state.media.error = ""; state.media.notice = "正在上传参考图并生成…"; render();
      try {
        const count = Math.min(Math.max(Number(state.media.count) || 1, 1), 4);
        const res = await api.accioMediaEdit({ prompt: p, modelCode: state.media.model, aspectRatio: state.media.aspectRatio, resolution: state.media.resolution, dataUri: state.media.ref.dataUri, count: count, sessionId: state.currentSessionId });
        if (res && res.source) state.media.assets.unshift(res.source);
        const list = (res && res.assets) || (res && res.asset ? [res.asset] : []);
        for (let i = list.length - 1; i >= 0; i -= 1) state.media.assets.unshift(list[i]);
        state.media.notice = "已基于参考图生成 " + list.length + " 张新图" + (res && res.model ? "（" + res.model + "）" : "") + (res && res.via === "local-gateway" ? " · 本地网关生成" : "") + (res && res.errors && res.errors.length ? "；有 " + res.errors.length + " 次失败" : "");
      } catch (error) { state.media.error = "参考图生成失败：" + String(error && error.message ? error.message : error); }
      state.media.busy = false; render(); return;
    }
    if (action === "media-clear-ref") { state.media.ref = null; state.media.notice = "已清除参考图"; render(); return; }
    if (action === "media-video-generate") {
      if (!(state.accioWork.status || {}).loggedIn) { state.media.error = "请先在连接器页登录 Accio Work"; render(); return; }
      const p = String(state.media.prompt || "").trim(); if (!p) { state.media.error = "请填写生成 Prompt"; render(); return; }
      state.media.busy = true; state.media.error = ""; state.media.notice = "正在提交视频任务…"; render();
      try {
        const res = await api.accioVideoGenerate({ modelCode: state.media.videoModel, mode: String(state.media.videoModel || "").indexOf("i2v") >= 0 ? "i2v" : "t2v", prompt: p, duration: Number(state.media.duration || 8), ratio: state.media.ratio, resolution: state.media.videoResolution });
        state.media.videoTaskId = String((res && res.taskId) || ""); state.media.videoStatus = state.media.videoTaskId ? "已提交，等待生成" : "未返回任务 ID"; state.media.notice = "视频任务已提交"; if (state.media.videoTaskId) setTimeout(function () { pollVideoTask(state.media.videoTaskId, 0); }, 6000);
      } catch (error) { state.media.error = "视频提交失败：" + String(error && error.message ? error.message : error); }
      state.media.busy = false; render(); return;
    }
    if (action === "media-video-query") { if (!state.media.videoTaskId) { state.media.error = "没有可查询的视频任务"; render(); return; } state.media.notice = "正在查询视频任务…"; render(); await pollVideoTask(state.media.videoTaskId, 0); return; }
    if (action === "media-select") { const name = el.dataset.name; const list = state.media.selected || []; const i = list.indexOf(name); if (i >= 0) list.splice(i, 1); else list.push(name); state.media.selected = list; render(); return; }
    if (action === "media-clear-selection") { state.media.selected = []; render(); return; }
    if (action === "media-refresh") { await loadMedia(); render(); return; }
    if (action === "media-upload") {
      const selected = (state.media.assets || []).filter(function (a) { return a.kind === "image" && (state.media.selected || []).indexOf(a.name) >= 0; });
      if (!selected.length) { state.media.error = "请先选择图片"; render(); return; }
      state.media.busy = true; state.media.error = ""; state.media.notice = "正在上传到阿里图片银行…"; render();
      try { let done = 0; for (const a of selected) { const res = await api.alibabaUploadImage({ path: a.path, fileName: a.name }); state.media.uploaded = { ...(state.media.uploaded || {}), [a.name]: { file_id: String(res.file_id || ""), url: String(res.url || "") } }; done += 1; } state.media.notice = "已上传 " + done + " 张图片到阿里图片银行"; }
      catch (error) { state.media.error = "上传失败：" + String(error && error.message ? error.message : error); }
      state.media.busy = false; render(); return;
    }
    if (action === "media-apply-schema") {
      const selected = (state.media.assets || []).filter(function (a) { return a.kind === "image" && (state.media.selected || []).indexOf(a.name) >= 0; });
      if (!selected.length) { state.media.error = "请先选择图片"; render(); return; }
      if (selected.some(function (a) { return !(state.media.uploaded || {})[a.name]; })) { state.media.error = "请先把所选图片上传到阿里图片银行"; render(); return; }
      try {
        let s = state.ops.schema;
        if (!s.fields || !s.fields.length) {
          const catId = String(s.catId || state.media.catId || "").trim();
          if (!catId) throw new Error("请填写类目 cat_id（或先在运营页获取 Schema）");
          s.catId = catId;
          const res = await api.alibabaSchemaGet({ catId: catId, language: s.language, publishType: s.publishType, version: s.version }); s.fields = (res && res.fields) || []; s.required = (res && res.required) || []; s.xml = (res && res.data) || s.xml || "";
        }
        if (!s.fields.some(function (f) { return f.id === "scImages"; })) throw new Error("当前 Schema 不包含 scImages 字段，无法回填主图");
        const scImages = {}; selected.slice(0, 6).forEach(function (a, i) { const u = state.media.uploaded[a.name]; scImages["scImages_" + i] = { __value__: u.url, __attrs__: { fileId: u.file_id } }; });
        s.values = { ...(s.values || {}), scImages };
        s.mode = "form"; s.diff = null;
        state.view = "operations"; await syncSchemaXml();
        state.media.notice = "已把所选图片填入 Schema 主图（scImages）并生成 XML；详情图请按类目 Schema 手动补充";
        state.ops.notice = "已回填主图 scImages，可继续编辑并创建草稿";
        render();
      } catch (error) { state.media.error = "回填 Schema 失败：" + String(error && error.message ? error.message : error); render(); }
      return;
    }
    if (action === "team-dispatch") {
      try { const goal = String(state.team.goal || "").trim(); if (!goal) throw new Error("请输入团队目标"); await api.teamDispatch({ goal: goal, teamId: state.config.teamId || "" }); state.team.notice = "已派发，正在后台执行"; state.team.error = ""; }
      catch (error) { state.team.error = "派发失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "channel-add") {
      try {
        const d = state.channels.draft || {};
        const config = { token: d.token || "", chatId: d.chatId || "", webhookUrl: d.webhookUrl || "", secret: d.secret || "", botToken: d.botToken || "", channelId: d.channelId || "", allowedChatIds: d.allowedChatIds || "", inbound: d.inbound || "false" };
        const res = await api.channelsAdd({ kind: d.kind, name: d.name || "", config: config });
        state.channels.list = (res && res.channels) || (await api.channelsList()) || []; state.channels.notice = "渠道已保存"; state.channels.error = "";
        state.channels.draft = { kind: d.kind, name: "", token: "", chatId: "", webhookUrl: "", secret: "", botToken: "", channelId: "", allowedChatIds: "", inbound: "false" };
      } catch (error) { state.channels.error = "保存渠道失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "channel-test") {
      const id = el.dataset.id; state.channels.notice = "正在发送测试消息…"; render();
      try { const res = await api.channelsTest({ id: id }); state.channels.testResults = { ...(state.channels.testResults || {}), [id]: res || { ok: false, error: "无返回" } }; state.channels.notice = res && res.ok ? "测试消息已发送" : "测试失败："; state.channels.error = res && res.ok ? "" : String((res && res.error) || "测试失败"); }
      catch (error) { state.channels.error = "测试失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "channel-toggle") {
      try { const res = await api.channelsToggle({ id: el.dataset.id, enabled: el.dataset.enabled === "true" }); state.channels.list = (res && res.channels) || []; state.channels.notice = "渠道状态已更新"; } catch (error) { state.channels.error = String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "channel-delete") {
      try { const res = await api.channelsDelete({ id: el.dataset.id }); state.channels.list = (res && res.channels) || []; state.channels.notice = "渠道已删除"; } catch (error) { state.channels.error = String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "team-member-add") {
      try { await api.teamAddMember(state.team.memberDraft || {}); state.team.memberDraft = { name: "", role: "", description: "" }; state.team.notice = "成员已添加"; state.team.error = ""; await loadTeam(); }
      catch (error) { state.team.error = "添加成员失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "team-member-remove") {
      try { await api.teamRemoveMember(el.dataset.id); state.team.notice = "成员已移除"; await loadTeam(); } catch (error) { state.team.error = String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "team-post") {
      try { await api.teamPost({ author: "lead", role: "团队", text: state.team.chatText || "" }); state.team.chatText = ""; state.team.notice = "消息已发送"; state.team.error = ""; await loadTeam(); }
      catch (error) { state.team.error = "发送失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "team-task-add") {
      try { await api.teamTaskCreate(state.team.taskDraft || {}); state.team.taskDraft = { title: "", assignee: state.team.taskDraft.assignee || "lead", priority: state.team.taskDraft.priority || "p2", description: "" }; state.team.notice = "任务已创建"; state.team.error = ""; await loadTeam(); }
      catch (error) { state.team.error = "创建任务失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "team-task-status") {
      try { await api.teamTaskUpdate({ id: el.dataset.id, status: el.dataset.status }); await loadTeam(); } catch (error) { state.team.error = String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "team-memory-save") {
      try { await api.teamMemorySave({ text: state.team.memoryText || "", tags: String(state.team.memoryTags || "").split(/[,，]/).map(function (t) { return t.trim(); }).filter(Boolean) }); state.team.memoryText = ""; state.team.memoryTags = ""; state.team.notice = "记忆已保存"; state.team.error = ""; await loadTeam(); }
      catch (error) { state.team.error = "保存记忆失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "team-memory-search") {
      try { state.team.memoryResults = await api.teamMemorySearch({ query: state.team.memoryQuery || "" }); state.team.error = ""; } catch (error) { state.team.error = "检索失败：" + String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "ops-queue-retry") {
      try { await api.queueRetry(el.dataset.id); await loadOps(); } catch (error) { state.ops.error = String(error && error.message ? error.message : error); }
      render(); return;
    }
    if (action === "confirm-run") { await runConfirm(); return; }
    if (action === "update-check") { await checkUpdate(false); return; }
    if (action === "update-download") { await downloadUpdate(); return; }
    if (action === "update-install") { await installUpdate(); return; }
    if (action === "update-dismiss") { state.update.info = null; state.update.error = ""; render(); return; }
    if (action === "minimize") { api.minimize(); return; }
    if (action === "maximize") { api.maximize(); return; }
    if (action === "close") { api.close(); return; }
  });

  document.addEventListener("input", function (event) {
    const t = event.target;
    if (t.matches && t.matches(".composer textarea")) { state.draft = t.value; autoGrow(t); const btn = document.querySelector(".send-btn[data-action='send']"); if (btn) btn.disabled = state.draft.trim() === ""; return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("mcp.") === 0) {
      if (!state.mcpDraft) state.mcpDraft = newMcpDraft();
      const key = t.dataset.field.slice(4);
      state.mcpDraft[key] = key === "enabled" ? t.value === "true" : t.value;
      return;
    }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("alibaba.") === 0) {
      state.alibabaDraft[t.dataset.field.slice(8)] = t.value;
      return;
    }
    if (updateSchemaFromInput(t)) return;
    if (t.dataset && t.dataset.field === "library.title") { state.library.title = t.value; return; }
    if (t.dataset && t.dataset.field === "library.content") { state.library.content = t.value; state.library.dirty = true; return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("ops.") === 0) { state.ops.schema[t.dataset.field.slice(4)] = t.value; return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("team.") === 0) { setDeep(state.team, t.dataset.field.slice(5).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("accioWork.") === 0) { setDeep(state.accioWork, t.dataset.field.slice(10).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("media.") === 0) { setDeep(state.media, t.dataset.field.slice(6).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("market.") === 0) { setDeep(state.market, t.dataset.field.slice(7).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("channels.") === 0) { setDeep(state.channels, t.dataset.field.slice(9).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("expertDraft.") === 0) { if (state.expertDraft) setDeep(state.expertDraft, t.dataset.field.slice(12).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("teamDraft.") === 0) { if (state.teamDraft) setDeep(state.teamDraft, t.dataset.field.slice(10).split("."), t.value); return; }
    if (t.dataset && t.dataset.field === "confirm.text") { if (state.confirm) state.confirm.text = t.value; return; }
    if (t.dataset && t.dataset.field === "apiKey") state.config.apiKey = t.value;
    if (t.dataset && t.dataset.field === "workspace") state.config.workspace = t.value;
  });
  document.addEventListener("change", function (event) {
    const t = event.target;
    if (t.dataset && t.dataset.mediaRef) {
      const file = t.files && t.files[0];
      if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { state.media.error = "只支持 PNG/JPEG/WebP 图片"; render(); return; }
      if (file.size > 18 * 1024 * 1024) { state.media.error = "图片过大，请选择 18MB 以内的图片"; render(); return; }
      const reader = new FileReader();
      reader.onload = function () { state.media.ref = { name: file.name, size: file.size, dataUri: String(reader.result || "") }; state.media.error = ""; state.media.notice = "已选择参考图：" + file.name; render(); };
      reader.onerror = function () { state.media.error = "读取图片失败"; render(); };
      reader.readAsDataURL(file);
      return;
    }
    if (updateSchemaFromInput(t)) return;
    if (t.dataset && t.dataset.field === "permission") state.config.permission = t.value;
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("team.") === 0) { setDeep(state.team, t.dataset.field.slice(5).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("accioWork.") === 0) { setDeep(state.accioWork, t.dataset.field.slice(10).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("media.") === 0) { setDeep(state.media, t.dataset.field.slice(6).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("market.") === 0) { setDeep(state.market, t.dataset.field.slice(7).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("channels.") === 0) { setDeep(state.channels, t.dataset.field.slice(9).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("expertDraft.") === 0) { if (state.expertDraft) setDeep(state.expertDraft, t.dataset.field.slice(12).split("."), t.value); return; }
    if (t.dataset && t.dataset.field && t.dataset.field.indexOf("teamDraft.") === 0) { if (state.teamDraft) setDeep(state.teamDraft, t.dataset.field.slice(10).split("."), t.value); return; }
    if (t.dataset && t.dataset.field === "mcp.transport") { render(); }
  });
  document.addEventListener("keydown", function (event) {
    if (event.target.matches && event.target.matches(".composer textarea") && event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  async function init() {
    try {
      const info = await api.init();
      state.version = info.version || state.version;
      state.platform = info.platform || state.platform;
      state.config = { ...state.config, ...(info.config || {}) };
      state.runtime = info.runtime || state.runtime;
      state.workspaceInfo = info.workspaceInfo || state.workspaceInfo;
      state.sessions = (info.sessions && Array.isArray(info.sessions.sessions)) ? info.sessions.sessions : [];
      state.mcpServers = Array.isArray(info.mcpServers) ? info.mcpServers : [];
      state.alibaba = info.alibaba || state.alibaba;
    } catch (error) {
      console.error("init failed", error);
    }
    if (state.sessions.length === 0) {
      createSession();
    } else {
      const sorted = [...state.sessions].sort((a, b) => Date.parse(b.updatedAt || 0) - Date.parse(a.updatedAt || 0));
      state.currentSessionId = (sorted.find((s) => (s.messages || []).length === 0) || sorted[0]).id;
    }
    await loadExperts();
    if (!state.config.apiKey || !state.runtime.ready) { state.modal = "setup"; }
    render();
    loadAccioWorkStatus().then(function () { render(); }).catch(function () {});
    api.updateStatus().then(function (s) { if (s && s.lastUpdate) { state.update.lastUpdate = s.lastUpdate; render(); } }).catch(function () {});
    checkUpdate(true).then(function () { if (state.update.info) render(); }).catch(function () {});
    setInterval(function () { checkUpdate(true).then(function () { if (state.update.info) render(); }).catch(function () {}); }, 6 * 60 * 60 * 1000);
  }

  // ------------------------------------------------------------- preview mock
  function createMockApi() {
    const listeners = { event: [], done: [], log: [], rtlog: [], rtdone: [], auth: [], accio: [], team: [], uprogress: [] };
    const iso = nowIso();
    const mockDrafts = [{ id: "d1", title: "咖啡杯草稿", catId: "55", xml: "<itemSchema/>", status: "local", productId: "", updatedAt: iso }];
    const mockQueue = [{ id: "q1", draftId: "d1", action: "draft", status: "pending", attempts: 0, productId: "", error: "", createdAt: iso, updatedAt: iso }];
    const mockTeam = { members: [{ id: "lead", name: "Team Lead", role: "团队负责人", description: "统筹" }, { id: "content", name: "Content", role: "内容与 Listing", description: "文案" }], messages: [{ id: "m1", author: "lead", role: "团队", text: "欢迎使用团队群聊", at: iso, tags: [] }], tasks: [{ id: "t1", title: "优化主图", status: "todo", priority: "p2", assignee: "content", description: "示例任务" }], memory: [{ id: "1", at: iso, tags: ["demo"], text: "示例长期记忆" }] };
    const mockAccio = { loggedIn: false, user: null, expiresAt: 0, gateway: { available: false, reason: "预览模式无本地 Accio 网关" } };
    const mockMedia = { templates: [{ id: "main-white", name: "主图 · 白底", kind: "image", prompt: "Professional e-commerce product photo of {product}, pure white background, soft studio lighting", aspectRatio: "1:1", resolution: "2K" }], assets: [] };
    const mockExperts = [
      { id: "general", name: "国际站生意助手", badge: "国际站生意助手", desc: "通用电商任务：选品、运营、客服、数据整理", prompt: "", skills: [], builtin: true },
      { id: "lead", name: "团队负责人", badge: "团队负责人", desc: "拆解任务、创建任务卡、指挥专家团协作", prompt: "", skills: [], builtin: true },
      { id: "sourcing", name: "选品专家", badge: "选品专家", desc: "商品评分、供应商对比、选品结论", prompt: "", skills: [], builtin: true },
      { id: "content", name: "内容与上架专家", badge: "内容与上架专家", desc: "Listing 草稿、卖点提炼、关键词", prompt: "", skills: [], builtin: true },
      { id: "service", name: "客服与运营专家", badge: "客服与运营专家", desc: "任务跟进、店铺检查、日常简报", prompt: "", skills: [], builtin: true },
    ];
    const mockTeams = [{ id: "team-full", name: "国际站全链路专家团", description: "负责人统筹，内容、选品、客服协作推进上架与运营任务", lead: "lead", members: ["lead", "content", "sourcing", "service"], mode: "sequential", prompt: "" }];
    const mockConfig = { apiKey: "sk-preview", workspace: "C:\\Users\\Demo\\Documents\\OpenAccio", permission: "full", agent: "general", agentMode: "expert", totalTokens: 3500, model: "auto", teamId: "" };
    const mockMarket = { skills: [{ id: "listing-optimizer", name: "Alibaba Listing Optimizer", description: "优化标题与详情", installed: false }], mcp: [{ id: "sbroenne-windows", name: "sbroenne Windows MCP", action: "sbroenne", description: "桌面自动化", installed: false }], connectors: [{ id: "alibaba", name: "阿里国际站（ICBU）", status: "implemented", note: "在连接器页配置" }, { id: "shopify", name: "Shopify", status: "config", note: "仅配置/测试", fields: [{ key: "shopDomain", label: "店铺域名" }], config: {} }, { id: "amazon", name: "Amazon Seller", status: "planned", note: "规划中", fields: [{ key: "sellerId", label: "Seller ID" }], config: {} }] };
    const mockDashboard = { syncedAt: iso, products: 3, orders: 0, drafts: 1, published: 0, queuePending: 1, queueFailed: 0, errors: [], auditCount: 0, recentAudit: [], recentDrafts: mockDrafts, recentProducts: [{ id: "1001", title: "Mock Product", status: "approved" }], recentOrders: [] };
    const demo = { sessions: [
      { id: "s-current", title: "新任务", dshSessionId: "", agent: "general", createdAt: iso, updatedAt: iso, messages: [] },
      { id: "s-1", title: "产品描述生成器技能介绍", agent: "general", createdAt: "2026-12-14T08:00:00Z", updatedAt: "2026-12-14T08:00:00Z", messages: [] },
      { id: "s-2", title: "更新 jack 技能处理全能精选…", agent: "general", createdAt: "2026-12-12T08:00:00Z", updatedAt: "2026-12-12T08:00:00Z", messages: [] },
      { id: "s-3", title: "Bridge task task_mxit3fo0_4…", agent: "general", createdAt: "2026-12-11T08:00:00Z", updatedAt: "2026-12-11T08:00:00Z", messages: [] },
      { id: "s-4", title: "Bridge task task_mxisdl7_2…", agent: "general", createdAt: "2026-12-09T08:00:00Z", updatedAt: "2026-12-09T08:00:00Z", messages: [] },
      { id: "s-5", title: "Bridge task task_mxlgp45i_…", agent: "general", createdAt: "2026-07-01T08:00:00Z", updatedAt: "2026-07-01T08:00:00Z", messages: [] },
      { id: "s-6", title: "国际站发品保证5分技巧", agent: "general", createdAt: "2026-12-01T08:00:00Z", updatedAt: "2026-12-01T08:00:00Z", messages: [] },
    ] };
    return {
      init: async () => ({
        version: "0.4.0", platform: "win32",
        config: mockConfig,
        runtime: { ready: true, kind: "mock" },
        workspaceInfo: { brandName: "Dongguan Jiaxi Office", workspace: "C:\\Users\\Demo\\Documents\\OpenAccio", automations: [{ id: "a1", name: "Icbu 经营数据采集", schedule: { kind: "daily", time: "09:00" }, enabled: true, nextRunAt: "2026-12-31T01:00:00.000Z", runCount: 3 }], artifacts: [{ name: "note-1.md", title: "选品结论", preview: "# 选品结论\n\n咖啡杯机会评分 78" }], skills: [], stores: 2, tasks: 3 },
        sessions: demo,
        mcpServers: [{ id: "mcp-filesystem", name: "filesystem", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem", "C:\\workspace"], env: {}, cwd: "", url: "", headers: {}, enabled: true }],
        alibaba: { configured: true, authorized: true, appKey: "demo…key", redirectUri: "http://127.0.0.1:4317/oauth/alibaba/callback", apiBase: "https://open-api.alibaba.com/rest", syncBase: "https://open-api.alibaba.com/sync", authBase: "https://open-api.alibaba.com/oauth/authorize", account: "demo-store", sellerId: "123456", expiresAt: Date.now() + 86400000, hasRefreshToken: true, callbackMode: "local" },
      }),
      setConfig: async (patch) => { Object.assign(mockConfig, patch || {}); return { config: mockConfig, workspaceInfo: null }; },
      saveSessions: async () => ({ ok: true }),
      deleteSession: async (payload) => ({ ok: true, id: payload && payload.id, memorySaved: true, memoryFile: "preview-memory" }),
      workspaceInfo: async () => ({ brandName: "Dongguan Jiaxi Office", workspace: "C:\\Users\\Demo\\Documents\\OpenAccio", automations: [], artifacts: [{ name: "note-1.md", title: "选品结论", preview: "# 选品结论" }], skills: [{ id: "merchant-daily-brief", name: "merchant-daily-brief", description: "店铺每日简报" }], stores: 2, tasks: 3 }),
      chooseWorkspace: async () => ({ canceled: true }),
      installRuntime: async () => ({ started: true }),
      runtimeStatus: async () => ({ ready: true, kind: "mock" }),
      chatCancel: async () => ({ ok: true }),
      toggleAutomation: async () => ({ brandName: "Dongguan Jiaxi Office", automations: [], artifacts: [], skills: [], stores: 2, tasks: 3 }),
      mcpSave: async (servers) => ({ servers: servers }),
      saveAlibabaConfig: async (patch) => ({ configured: true, authorized: true, appKey: "demo…key", redirectUri: "http://127.0.0.1:4317/oauth/alibaba/callback", apiBase: "https://open-api.alibaba.com/rest", syncBase: "https://open-api.alibaba.com/sync", authBase: "https://open-api.alibaba.com/oauth/authorize", account: "demo-store", sellerId: "123456", hasRefreshToken: true, callbackMode: "local", ...patch }),
      alibabaAuthorize: async () => ({ authUrl: "https://open-api.alibaba.com/oauth/authorize?response_type=code&client_id=demo&state=demo", mode: "manual", state: "demo" }),
      alibabaComplete: async () => ({ configured: true, authorized: true, appKey: "demo…key", redirectUri: "http://127.0.0.1:4317/oauth/alibaba/callback", apiBase: "https://open-api.alibaba.com/rest", syncBase: "https://open-api.alibaba.com/sync", authBase: "https://open-api.alibaba.com/oauth/authorize", account: "demo-store", sellerId: "123456", hasRefreshToken: true, callbackMode: "local" }),
      alibabaRefresh: async () => ({ configured: true, authorized: true, appKey: "demo…key", redirectUri: "http://127.0.0.1:4317/oauth/alibaba/callback", apiBase: "https://open-api.alibaba.com/rest", syncBase: "https://open-api.alibaba.com/sync", authBase: "https://open-api.alibaba.com/oauth/authorize", account: "demo-store", sellerId: "123456", hasRefreshToken: true, callbackMode: "local" }),
      alibabaDisconnect: async () => ({ configured: true, authorized: false, appKey: "demo…key", redirectUri: "http://127.0.0.1:4317/oauth/alibaba/callback", apiBase: "https://open-api.alibaba.com/rest", syncBase: "https://open-api.alibaba.com/sync", authBase: "https://open-api.alibaba.com/oauth/authorize", callbackMode: "local" }),
      alibabaTest: async () => ({ ok: true, sample: "{\"result\":{\"total_item\":3}}" }),
      libraryRead: async (kind, id) => ({ ok: true, item: { kind: kind, id: id, title: "选品结论", content: "# 选品结论\n\n咖啡杯机会评分 78。", revision: "rev-preview", mtimeMs: Date.now(), path: "C:\\Users\\Demo\\Documents\\OpenAccio\\.openaccio\\artifacts\\" + id } }),
      librarySave: async (payload) => ({ conflict: false, item: { kind: payload.kind, id: payload.id || "artifact-preview.md", title: payload.title || "未命名", content: payload.content || "", revision: "rev-preview-2", mtimeMs: Date.now(), path: "C:\\Users\\Demo\\Documents\\OpenAccio\\.openaccio\\artifacts\\" + (payload.id || "artifact-preview.md") } }),
      libraryDelete: async () => ({ deleted: true }),
      updateCheck: async () => ({ available: false, currentVersion: "0.4.0", latestVersion: "0.4.0", releaseUrl: "", notes: "", asset: null }),
      updateDownload: async () => ({ ok: true }),
      updateInstall: async () => ({ ok: false, error: "预览模式不可安装" }),
      updateStatus: async () => ({ currentVersion: "0.4.0", downloaded: false }),
      mcpTest: async () => ({ ok: true, tools: ["ui_screenshot", "ui_click"] }),
      expertsState: async () => ({ experts: mockExperts.slice(), teams: mockTeams.slice() }),
      expertsSave: async (payload) => { const id = (payload && payload.id) || ("x-" + Date.now().toString(36)); const ex = { id: id, name: (payload && payload.name) || "未命名专家", badge: (payload && payload.badge) || (payload && payload.name) || "专家", desc: (payload && payload.desc) || "", prompt: (payload && payload.prompt) || "", skills: Array.isArray(payload && payload.skills) ? payload.skills : String((payload && payload.skills) || "").split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean), builtin: Boolean((mockExperts.find(function (e) { return e.id === id; }) || {}).builtin) }; const i = mockExperts.findIndex(function (e) { return e.id === id; }); if (i >= 0) mockExperts[i] = ex; else mockExperts.push(ex); return { ok: true, expert: ex, experts: mockExperts.slice(), teams: mockTeams.slice() }; },
      expertsDelete: async (payload) => { const i = mockExperts.findIndex(function (e) { return e.id === (payload && payload.id); }); if (i >= 0 && !mockExperts[i].builtin) mockExperts.splice(i, 1); mockTeams.forEach(function (t) { t.members = (t.members || []).filter(function (x) { return x !== (payload && payload.id); }); }); return { ok: true, experts: mockExperts.slice(), teams: mockTeams.slice() }; },
      teamsSave: async (payload) => { const id = (payload && payload.id) || ("team-" + Date.now().toString(36)); const lead = (payload && payload.lead) || "lead"; const members = Array.isArray(payload && payload.members) ? payload.members.slice() : []; if (members.indexOf(lead) < 0) members.unshift(lead); const tm = { id: id, name: (payload && payload.name) || "未命名专家团", description: (payload && payload.description) || "", lead: lead, members: members, mode: (payload && payload.mode) === "parallel" ? "parallel" : "sequential", prompt: (payload && payload.prompt) || "" }; const i = mockTeams.findIndex(function (t) { return t.id === id; }); if (i >= 0) mockTeams[i] = tm; else mockTeams.push(tm); return { ok: true, team: tm, experts: mockExperts.slice(), teams: mockTeams.slice() }; },
      teamsDelete: async (payload) => { const i = mockTeams.findIndex(function (t) { return t.id === (payload && payload.id); }); if (i >= 0) mockTeams.splice(i, 1); return { ok: true, experts: mockExperts.slice(), teams: mockTeams.slice() }; },
      teamDispatch: async () => { setTimeout(function () { listeners.team.forEach(function (fn) { fn({ phase: "plan", goal: "预览", tasks: [{ id: "t1", assignee: "content" }, { id: "t2", assignee: "lead" }] }); }); }, 150); setTimeout(function () { listeners.team.forEach(function (fn) { fn({ phase: "complete", summary: "预览：团队任务执行完成（mock）" }); }); }, 800); return { ok: true, started: true }; },
      onTeamDispatch: (cb) => listeners.team.push(cb),
      channelsList: async () => [],
      channelsAdd: async (payload) => ({ ok: true, channels: [{ id: "ch-mock", kind: payload && payload.kind, name: (payload && payload.name) || "Demo 渠道", enabled: true, events: ["team.dispatch"], config: { chatId: "123" }, has: { token: true } }] }),
      channelsDelete: async () => ({ ok: true, channels: [] }),
      channelsToggle: async (payload) => ({ ok: true, channels: [] }),
      channelsTest: async () => ({ ok: true }),
      mcpPolicyGet: async () => ({ agents: {} }),
      mcpPolicySave: async (payload) => ({ agents: (payload && payload.agents) || {} }),
      mcpInstallSbroenne: async () => ({ ok: true, server: { id: "mcp-sbroenne-windows", name: "sbroenne-windows", transport: "stdio", command: "C:\\Tools\\windows-mcp\\Sbroenne.WindowsMcp.exe", args: [], env: {}, enabled: true } }),
      alibabaSchemaGet: async () => ({"ok":true,"data":"<itemSchema><field id=\"productTitle\" type=\"input\"><rules><rule name=\"requiredRule\" value=\"true\"/></rules></field></itemSchema>","fields":[{"id":"productTitle","name":"Product name","type":"input","required":true},{"id":"power","name":"Power","type":"singleCheck","required":true,"options":[{"value":"1","displayName":"Electricity"},{"value":"2","displayName":"Manual"}]},{"id":"ladderPrice","name":"Price","type":"multiComplex","children":[{"id":"quantity","name":"MOQ","type":"input","required":true},{"id":"price","name":"Price","type":"input","required":true}]},{"id":"scImages","name":"Product images","type":"complex","children":[{"id":"scImages_0","name":"Product images","type":"input"}]}],"required":["productTitle","power"]}),
      alibabaSchemaAdd: async () => ({ product_id: "P-DRAFT-MOCK", biz_success: true }),
      alibabaSchemaUpdate: async () => ({ product_id: "P-MOCK", biz_success: true }),
      alibabaProductList: async () => ({ result: { total_item: 3, products: [{ id: "1001", subject: "Mock Product", status: "approved", category_id: "55" }] } }),
      alibabaProductGet: async () => ({ product_info: { basic_info: { product_id: "1001", title: "Mock Product", status: "approved", audit_status: "passed" } } }),
      alibabaOrderList: async () => ({ value: { total_count: 0, order_list: [] } }),
      opsDashboard: async () => mockDashboard,
      opsSync: async () => ({ syncedAt: new Date().toISOString(), products: [{ id: "1001", title: "Mock Product", status: "approved" }], orders: [], errors: [] }),
      opsSyncStatus: async () => ({ ok: true, drafts: mockDrafts }),
      opsDailyReport: async () => ({ date: "2026-12-31", path: "C:\\Users\\Demo\\Documents\\OpenAccio\\.openaccio\\artifacts\\daily-2026-12-31.md", content: "# 店铺日报" }),
      opsAudit: async () => [],
      draftsList: async () => mockDrafts,
      draftsSave: async (draft) => { const existing = mockDrafts.find((d) => d.id === draft.id); if (existing) Object.assign(existing, draft, { updatedAt: new Date().toISOString() }); else mockDrafts.unshift(Object.assign({ id: "d-" + Date.now(), status: "local", updatedAt: new Date().toISOString() }, draft)); return existing || mockDrafts[0]; },
      draftsDelete: async (id) => { const i = mockDrafts.findIndex((d) => d.id === id); if (i >= 0) mockDrafts.splice(i, 1); return { ok: true }; },
      queueList: async () => mockQueue,
      queueEnqueue: async (payload) => { const item = { id: "q-" + Date.now(), draftId: payload.draftId, action: payload.action || "draft", status: "pending", attempts: 0, productId: "", error: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }; mockQueue.push(item); return item; },
      queueClear: async () => mockQueue.splice(0, mockQueue.length),
      queueRun: async () => ({ ok: true, items: mockQueue }),
      queueRetry: async (id) => { const q = mockQueue.find(function (x) { return x.id === id; }); if (q) { q.status = "pending"; q.error = ""; q.failureKind = ""; q.attempts = 0; } return q || {}; },
      alibabaSchemaBuild: async (args) => { let xml = "<itemSchema>"; for (const id of Object.keys((args && args.values) || {})) { const v = args.values[id]; if (v && typeof v === "object" && !Array.isArray(v)) { xml += '<field id="' + id + '" type="complex">'; for (const k of Object.keys(v)) { const x = v[k]; if (x && typeof x === "object") { xml += '<field id="' + k + '" type="input"><value fileId="' + ((x.__attrs__ && x.__attrs__.fileId) || "") + '">' + ((x.__value__) || "") + '</value></field>'; } else { xml += '<field id="' + k + '"><value>' + (x == null ? "" : x) + '</value></field>'; } } xml += "</field>"; } else if (Array.isArray(v)) { xml += '<field id="' + id + '" type="multiComplex">' + v.map(function (it) { return '<complex-values>' + Object.keys(it || {}).map(function (k) { return '<field id="' + k + '"><value>' + (it[k] == null ? "" : it[k]) + '</value></field>'; }).join("") + '</complex-values>'; }).join("") + '</field>'; } else { xml += '<field id="' + id + '"><value>' + (v == null ? "" : v) + '</value></field>'; } } return { ok: true, xml: xml + "</itemSchema>" }; },
      alibabaSchemaValues: async () => ({ ok: true, values: {} }),
      alibabaSchemaDiff: async () => ({ ok: true, changed: false, added: 0, removed: 0, ops: [{ type: "same", text: "<itemSchema/>" }] }),
      teamState: async () => ({ members: mockTeam.members, messages: mockTeam.messages, tasks: mockTeam.tasks, memory: mockTeam.memory, stats: { members: mockTeam.members.length, messages: mockTeam.messages.length, openTasks: mockTeam.tasks.filter(function (t) { return t.status !== "done"; }).length, doneTasks: 0, memories: mockTeam.memory.length } }),
      teamAddMember: async (m) => { mockTeam.members.push(Object.assign({ id: "m" + Date.now(), skills: [] }, m)); return mockTeam.members[mockTeam.members.length - 1]; },
      teamRemoveMember: async (id) => { mockTeam.members = mockTeam.members.filter(function (m) { return m.id !== id || m.id === "lead"; }); return mockTeam.members; },
      teamPost: async (payload) => { mockTeam.messages.push({ id: "m" + Date.now(), author: payload.author || "lead", role: payload.role || "团队", text: payload.text, at: new Date().toISOString() }); return mockTeam.messages[mockTeam.messages.length - 1]; },
      teamTaskCreate: async (payload) => { mockTeam.tasks.unshift(Object.assign({ id: "t" + Date.now(), status: "todo" }, payload)); return mockTeam.tasks[0]; },
      teamTaskUpdate: async (payload) => { const t = mockTeam.tasks.find(function (x) { return x.id === payload.id; }); if (t) Object.assign(t, payload); return t || {}; },
      teamMemorySave: async (payload) => { mockTeam.memory.unshift({ id: String(Date.now()), at: new Date().toISOString(), tags: payload.tags || [], text: payload.text }); return { ok: true }; },
      teamMemorySearch: async (payload) => mockTeam.memory.filter(function (m) { return m.text.indexOf(payload.query) >= 0; }).map(function (m) { return Object.assign({ score: 1 }, m); }),
      marketState: async () => mockMarket,
      marketInstallSkill: async (id) => { const s = mockMarket.skills.find(function (x) { return x.id === id; }); if (s) s.installed = true; return s; },
      marketUninstallSkill: async (id) => { const s = mockMarket.skills.find(function (x) { return x.id === id; }); if (s) s.installed = false; return s; },
      marketSaveConnector: async (payload) => { const c = mockMarket.connectors.find(function (x) { return x.id === payload.id; }); if (c) c.config = payload; return c; },
      marketRemoteState: async () => ({ indexUrl: "preview://marketplace/index.json", installed: { skills: {}, plugins: {} } }),
      marketRemoteSetUrl: async (payload) => ({ indexUrl: (payload && payload.indexUrl) || "preview://marketplace/index.json" }),
      marketRemoteFetch: async () => ({ ok: true, index: { version: "1", skills: [{ id: "listing-optimizer", name: "Alibaba Listing Optimizer", version: "1.1.0", description: "预览技能" }], plugins: [{ id: "openaccio-listing-pack", name: "Listing 提示词包", version: "1.0.0", description: "预览插件包" }] } }),
      marketRemoteInstall: async (payload) => ({ ok: true, kind: payload && payload.kind, id: payload && payload.id, version: "1.0.0", state: { installed: { skills: payload && payload.kind === "skills" ? { [payload.id]: { version: "1.0.0" } } : {}, plugins: payload && payload.kind === "plugins" ? { [payload.id]: { version: "1.0.0" } } : {} } } }),
      marketRemoteUninstall: async () => ({ ok: true, state: { installed: { skills: {}, plugins: {} } } }),
      marketTestConnector: async (payload) => (payload && payload.id === "shopify" ? { ok: true, shop: { name: "Demo Store", domain: "demo.myshopify.com", currency: "USD" } } : payload && payload.id === "woocommerce" ? { ok: true, shop: { name: "WooCommerce", products: 1 } } : { ok: false, planned: true, error: "预览模式不连接外网" }),
      connectorSaveSecret: async () => ({ ok: true, fields: ["accessToken"] }),
      connectorProducts: async (payload) => ({ ok: true, items: [{ id: "1001", title: "预览商品 · " + String(payload && payload.id || ""), status: "active", price: "9.90" }] }),
      connectorOrders: async () => ({ ok: true, items: [{ id: "2001", name: "#2001", status: "paid", total: "19.80", createdAt: "2027-01-01T00:00:00Z" }] }),
      connectorCreateDraft: async (payload) => ({ ok: true, product: { id: "9001", title: (payload && payload.title) || "草稿", status: "draft" } }),
      accioStatus: async () => mockAccio,
      accioLogin: async () => { setTimeout(function () { mockAccio.loggedIn = true; mockAccio.user = { name: "Demo Accio", email: "demo@example.com" }; mockAccio.expiresAt = Date.now() + 86400000; listeners.accio.forEach(function (fn) { fn({ ok: true, status: mockAccio }); }); }, 800); return { ok: true, loginUrl: "https://www.accio.com/login?client_id=accio-work", port: 4097 }; },
      accioLogout: async () => { mockAccio.loggedIn = false; mockAccio.user = null; listeners.accio.forEach(function (fn) { fn({ ok: true, status: mockAccio }); }); return mockAccio; },
      accioRefresh: async () => ({ ok: true, status: mockAccio }),
      accioGatewayStatus: async () => mockAccio.gateway,
      accioGatewayTools: async () => ({ gateway: mockAccio.gateway, tools: [] }),
      accioGatewayCall: async (args) => ({ ok: true, preview: true, name: args.name, arguments: args.arguments }),
      accioMediaGenerate: async (args) => { const n = Math.min(Math.max(Number(args && args.count) || 1, 1), 4); const list = []; for (let i = 0; i < n; i += 1) { const svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"640\" height=\"640\"><rect width=\"100%\" height=\"100%\" fill=\"#eef5ff\"/><text x=\"50%\" y=\"48%\" text-anchor=\"middle\" font-size=\"28\" fill=\"#2f5d8a\">OpenAccio preview</text><text x=\"50%\" y=\"56%\" text-anchor=\"middle\" font-size=\"18\" fill=\"#6b7c8f\">" + String((args && args.modelCode) || "image") + " #" + (i + 1) + "</text></svg>"; const asset = { name: "preview-" + Date.now() + "-" + i + ".svg", path: "", fileUrl: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg), kind: "image", size: svg.length }; list.push(asset); } return { ok: true, assets: list, asset: list[0], model: (args && args.modelCode) || "image" }; },
      accioMediaEdit: async (args) => { const n = Math.min(Math.max(Number(args && args.count) || 1, 1), 4); const list = []; for (let i = 0; i < n; i += 1) { const svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"640\" height=\"640\"><rect width=\"100%\" height=\"100%\" fill=\"#eef5ff\"/><text x=\"50%\" y=\"45%\" text-anchor=\"middle\" font-size=\"26\" fill=\"#2f5d8a\">OpenAccio edit preview #" + (i + 1) + "</text><text x=\"50%\" y=\"55%\" text-anchor=\"middle\" font-size=\"16\" fill=\"#6b7c8f\">" + String((args && args.prompt) || "").slice(0, 24).replace(/[<>&]/g, " ") + "</text></svg>"; const asset = { name: "edited-" + Date.now() + "-" + i + ".svg", path: "", fileUrl: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg), kind: "image", size: svg.length }; list.push(asset); } const source = { name: "ref-preview.png", path: "", fileUrl: (args && args.dataUri) || "", kind: "image", size: 1024 }; return { ok: true, assets: list, asset: list[0], source: source, model: (args && args.modelCode) || "gemini-3-pro-image" }; },
      accioVideoGenerate: async () => ({ ok: true, taskId: "preview-video-task" }),
      accioVideoQuery: async () => ({ ok: true, data: { status: "FAILED", message: "预览模式不执行视频生成" }, asset: null }),
      accioVideoModels: async () => ({ ok: true, models: [] }),
      mediaAssets: async () => mockMedia.assets,
      mediaTemplates: async () => mockMedia.templates,
      mediaSaveTemplates: async (templates) => { mockMedia.templates = templates; return templates; },
      alibabaUploadImage: async (args) => ({ ok: true, file_id: "preview-file", url: "https://img.example/preview.png", path: args.path }),
      onUpdateProgress: (cb) => listeners.uprogress.push(cb),
      onAlibabaAuth: (cb) => listeners.auth.push(cb),
      minimize: () => {}, maximize: () => {}, close: () => {},
      onChatEvent: (cb) => listeners.event.push(cb),
      onChatDone: (cb) => listeners.done.push(cb),
      onChatLog: (cb) => listeners.log.push(cb),
      onRuntimeLog: (cb) => listeners.rtlog.push(cb),
      onRuntimeDone: (cb) => listeners.rtdone.push(cb),
      onAccioAuth: (cb) => listeners.accio.push(cb),
      chatSend: async (payload) => {
        const send = (event) => listeners.event.forEach((fn) => fn({ sessionId: payload.sessionId, event }));
        setTimeout(() => send({ type: "session", sessionId: "session-mock-1" }), 30);
        setTimeout(() => send({ type: "tool_call", tool: "accio_profile_get", input: {} }), 250);
        setTimeout(() => send({ type: "tool_result", status: "completed", result: "{}" }), 500);
        const reply = "这是预览模式下的回复。在 Windows 桌面版里，这里会调用 DeepSeek Harness 执行真实任务，并把工具调用显示在消息下方。";
        setTimeout(() => send({ type: "text", text: reply }), 800);
        setTimeout(() => { send({ type: "final", text: reply }); listeners.done.forEach((fn) => fn({ sessionId: payload.sessionId, code: 0 })); }, 1000);
        return { started: true };
      },
    };
  }

  init();
})();
