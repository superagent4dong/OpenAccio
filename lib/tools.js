/**
 * OpenAccio Agent 工具（原始 JSON Schema，不依赖任何 @deepseek-ai/* 包）。
 * 工具族：profile / store / product / supplier / listing / task / automation / skill / memory / report / status。
 */
import fs from "node:fs";
import path from "node:path";
import { computeNextRun, clamp, round, nowIso } from "./store.js";
import alibaba from "./alibaba.cjs";

const { AlibabaClient, isExpiring, readSessionFile, writeSessionFile, DEFAULT_API_BASE, DEFAULT_SYNC_BASE } = alibaba;

const text = (value) => [{ type: "text", text: value }];

const PRIORITY = { type: "string", enum: ["p0", "p1", "p2", "p3"] };
const STATUS = { type: "string", enum: ["todo", "doing", "done"] };
const PLATFORMS = ["shopify", "amazon", "ebay", "tiktok_shop", "etsy", "walmart", "1688", "alibaba"];
const SCHEDULE = {
  type: "object",
  properties: {
    kind: { type: "string", enum: ["interval", "daily", "cron"], description: "interval=每 N 分钟；daily=每天固定本地时间；cron=5 段 cron 表达式。" },
    minutes: { type: "integer", description: "interval 的间隔分钟数（>=1）。" },
    time: { type: "string", description: "daily 的时间，HH:MM（本地时区）。" },
    expression: { type: "string", description: "cron 表达式：分 时 日 月 周。" },
  },
  required: ["kind"],
  additionalProperties: false,
};

const OFFER = {
  type: "object",
  properties: {
    supplier: { type: "string" },
    unitPrice: { type: "number", description: "单件报价（USD）。" },
    shippingCost: { type: "number", description: "单件分摊运费（USD），可选。" },
    moq: { type: "integer", description: "最小起订量。" },
    leadTimeDays: { type: "number", description: "交期（天）。" },
    rating: { type: "number", description: "供应商评分 0-5。" },
  },
  required: ["supplier", "unitPrice", "moq", "leadTimeDays", "rating"],
  additionalProperties: false,
};

function requireNumber(value, name, min, max) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${name} 必须是数字`);
  if (value < min || value > max) throw new Error(`${name} 必须在 ${min} 到 ${max} 之间`);
  return value;
}
function requireString(value, name) {
  if (typeof value !== "string" || value.trim() === "") throw new Error(`${name} 必须是非空字符串`);
  return value.trim();
}

function normalize(value, min, max, invert = false) {
  if (max === min) return 100;
  const ratio = (value - min) / (max - min);
  return round(clamp(invert ? 1 - ratio : ratio, 0, 1) * 100, 1);
}

/** 商品机会评分：0-100，权重 需求 25 / 毛利 30 / 竞争 20 / 趋势 15 / 供应 10。 */
export function scoreProduct(input) {
  const volume = requireNumber(input.monthlySearchVolume, "monthlySearchVolume", 0, 100000000);
  const competition = requireNumber(input.competition, "competition", 1, 10);
  const supplierCost = requireNumber(input.supplierCost, "supplierCost", 0, 1000000);
  const targetPrice = requireNumber(input.targetPrice, "targetPrice", 0.01, 1000000);
  const trendScore = input.trendScore === undefined ? 50 : requireNumber(input.trendScore, "trendScore", 0, 100);
  const supplierRating = input.supplierRating === undefined ? 4 : requireNumber(input.supplierRating, "supplierRating", 0, 5);
  const demand = round(clamp(Math.log10(volume + 1) / 5, 0, 1) * 100, 1);
  const marginPct = round(((targetPrice - supplierCost) / targetPrice) * 100, 1);
  const margin = round(clamp(marginPct / 60, 0, 1) * 100, 1);
  const competitionScore = round(((10 - competition) / 9) * 100, 1);
  const trend = round(trendScore, 1);
  const supplier = round((supplierRating / 5) * 100, 1);
  const score = round(demand * 0.25 + margin * 0.3 + competitionScore * 0.2 + trend * 0.15 + supplier * 0.1, 1);
  const verdict = score >= 70 ? "validate" : score >= 50 ? "test" : "skip";
  const reasons = [];
  reasons.push(`毛利率 ${marginPct}%（目标价 ${targetPrice} / 供货成本 ${supplierCost}）`);
  reasons.push(`月搜索量约 ${volume}，竞争度 ${competition}/10`);
  if (marginPct < 25) reasons.push("毛利偏薄：低于 25%，建议压价或换品");
  if (competition >= 8) reasons.push("竞争激烈：需要差异化卖点");
  if (trendScore < 40) reasons.push("趋势走弱：注意季节性风险");
  if (supplierRating < 3.5) reasons.push("供应评分偏低：建议备份供应商");
  return { name: requireString(input.name, "name"), category: input.category ?? "", score, verdict, marginPct, breakdown: { demand, margin, competition: competitionScore, trend, supplier }, reasons, monthlySearchVolume: volume };
}

/** 供应商横向对比：价格 35 / 交期 25 / 评分 25 / MOQ 15。 */
export function rankSuppliers(offers) {
  if (!Array.isArray(offers) || offers.length === 0) throw new Error("offers 至少包含一个供应商");
  const rows = offers.map((offer, index) => {
    const unitPrice = requireNumber(offer.unitPrice, `offers[${index}].unitPrice`, 0, 1000000);
    const shippingCost = offer.shippingCost === undefined ? 0 : requireNumber(offer.shippingCost, `offers[${index}].shippingCost`, 0, 1000000);
    const moq = requireNumber(offer.moq, `offers[${index}].moq`, 0, 100000000);
    const leadTimeDays = requireNumber(offer.leadTimeDays, `offers[${index}].leadTimeDays`, 0, 3650);
    const rating = requireNumber(offer.rating, `offers[${index}].rating`, 0, 5);
    return { supplier: requireString(offer.supplier, `offers[${index}].supplier`), unitPrice, shippingCost, landedUnitCost: round(unitPrice + shippingCost, 2), moq, leadTimeDays, rating };
  });
  const prices = rows.map((row) => row.landedUnitCost);
  const leads = rows.map((row) => row.leadTimeDays);
  const moqs = rows.map((row) => row.moq);
  const priceMin = Math.min(...prices); const priceMax = Math.max(...prices);
  const leadMin = Math.min(...leads); const leadMax = Math.max(...leads);
  const moqMin = Math.min(...moqs); const moqMax = Math.max(...moqs);
  const ranked = rows.map((row) => {
    const priceScore = normalize(row.landedUnitCost, priceMin, priceMax, true);
    const leadScore = normalize(row.leadTimeDays, leadMin, leadMax, true);
    const moqScore = normalize(row.moq, moqMin, moqMax, true);
    const ratingScore = round((row.rating / 5) * 100, 1);
    const score = round(priceScore * 0.35 + leadScore * 0.25 + ratingScore * 0.25 + moqScore * 0.15, 1);
    return { ...row, score, breakdown: { price: priceScore, leadTime: leadScore, rating: ratingScore, moq: moqScore } };
  }).sort((a, b) => b.score - a.score || a.landedUnitCost - b.landedUnitCost);
  ranked.forEach((row, index) => { row.rank = index + 1; });
  const notes = [];
  const best = ranked[0];
  notes.push(`首选 ${best.supplier}：到岸单价 ${best.landedUnitCost}，交期 ${best.leadTimeDays} 天；建议先小批量打样。`);
  const cheapest = [...rows].sort((a, b) => a.landedUnitCost - b.landedUnitCost)[0];
  if (cheapest.supplier !== best.supplier) notes.push(`最低价是 ${cheapest.supplier}（${cheapest.landedUnitCost}），但综合分不如首选。`);
  return { best: best.supplier, ranked, notes };
}

/** 生成上架草稿（标题/五点描述/详情/关键词），只基于输入信息，不编造参数。 */
export function buildListing(product, marketplace, tone) {
  const name = requireString(product?.name, "product.name");
  const category = typeof product.category === "string" ? product.category.trim() : "";
  const features = Array.isArray(product.features) ? product.features.filter((item) => typeof item === "string" && item.trim() !== "").map((item) => item.trim()) : [];
  const keywords = Array.isArray(product.keywords) ? product.keywords.filter((item) => typeof item === "string" && item.trim() !== "").map((item) => item.trim()) : [];
  const seed = [name, category, ...features].join(" ").toLowerCase();
  const derived = [...new Set(seed.match(/[a-z0-9]{3,}/g) ?? [])].slice(0, 8);
  const finalKeywords = [...new Set([...keywords, ...derived])].slice(0, 15);
  const titleBase = [name, category, features[0]].filter((item) => typeof item === "string" && item.trim() !== "").join(" - ");
  const title = titleBase.slice(0, 200);
  const bullets = features.slice(0, 5).map((feature) => feature.replace(/^[-*]\s*/, ""));
  while (bullets.length < 5) {
    const fallbacks = [`${name} 适用于 ${category || "日常使用"} 场景`, "按规格表核对尺寸与兼容性", "发货前逐件质检", `售后支持：${tone || "professional"} 风格沟通`, "包装加固，降低运输破损"];
    bullets.push(fallbacks[bullets.length]);
  }
  const description = [
    `${name}${category ? `（${category}）` : ""}，面向注重品质与稳定供货的买家。`,
    features.length > 0 ? `核心卖点：${features.join("；")}。` : "核心卖点：请在发布前补充材质、尺寸与认证信息。",
    `目标渠道：${marketplace}。上架前请核对平台类目、合规要求与物流方案。`,
  ].join("\n\n");
  return { title, bullets, description, keywords: finalKeywords };
}

function scheduleSummary(schedule) {
  if (schedule.kind === "interval") return `每 ${schedule.minutes} 分钟`;
  if (schedule.kind === "daily") return `每天 ${schedule.time}`;
  return `cron ${schedule.expression}`;
}

// ------------------------------------------------------------ Alibaba ICBU 辅助
function alibabaConfigFromEnv() {
  const env = process.env;
  return {
    appKey: env.OPENACCIO_ALIBABA_APP_KEY || "",
    appSecret: env.OPENACCIO_ALIBABA_APP_SECRET || "",
    accessToken: env.OPENACCIO_ALIBABA_ACCESS_TOKEN || "",
    refreshToken: env.OPENACCIO_ALIBABA_REFRESH_TOKEN || "",
    expiresAt: Number(env.OPENACCIO_ALIBABA_EXPIRES_AT || 0),
    refreshExpiresAt: Number(env.OPENACCIO_ALIBABA_REFRESH_EXPIRES_AT || 0),
    apiBase: env.OPENACCIO_ALIBABA_API_BASE || DEFAULT_API_BASE,
    syncBase: env.OPENACCIO_ALIBABA_SYNC_BASE || DEFAULT_SYNC_BASE,
    account: env.OPENACCIO_ALIBABA_ACCOUNT || "",
    sellerId: env.OPENACCIO_ALIBABA_SELLER_ID || "",
    workspace: env.OPENACCIO_WORKSPACE || process.cwd(),
  };
}

function alibabaTokenFrom(cfg) {
  const envTokens = { accessToken: cfg.accessToken, refreshToken: cfg.refreshToken, expiresAt: cfg.expiresAt, refreshExpiresAt: cfg.refreshExpiresAt, account: cfg.account, sellerId: cfg.sellerId };
  const fileTokens = readSessionFile(cfg.workspace);
  if (fileTokens && fileTokens.accessToken && Number(fileTokens.expiresAt || 0) > Number(envTokens.expiresAt || 0)) return { ...envTokens, ...fileTokens };
  return envTokens;
}

function isAlibabaAuthError(error) {
  const code = String(error?.code || "").toLowerCase();
  const message = String(error?.message || "").toLowerCase();
  return code.includes("401") || code.includes("token") || code.includes("session") || code.includes("auth") || message.includes("token") || message.includes("session");
}

async function withAlibaba(store, fn) {
  const cfg = alibabaConfigFromEnv();
  if (!cfg.appKey || !cfg.appSecret) {
    throw new Error("未配置阿里国际站：请在桌面端「插件 → 阿里国际站」填写 AppKey/AppSecret 并完成 OAuth 授权。");
  }
  let tokens = alibabaTokenFrom(cfg);
  if (!tokens.accessToken) throw new Error("阿里国际站未授权：请先在桌面端完成 OAuth 授权。");
  let client = new AlibabaClient({ appKey: cfg.appKey, appSecret: cfg.appSecret, accessToken: tokens.accessToken, apiBase: cfg.apiBase, syncBase: cfg.syncBase });
  try {
    return await fn(client, tokens);
  } catch (error) {
    if (isAlibabaAuthError(error) && tokens.refreshToken) {
      const fresh = await client.refreshToken(tokens.refreshToken);
      writeSessionFile(cfg.workspace, fresh);
      tokens = { ...tokens, ...fresh };
      client = new AlibabaClient({ appKey: cfg.appKey, appSecret: cfg.appSecret, accessToken: fresh.accessToken, apiBase: cfg.apiBase, syncBase: cfg.syncBase });
      return await fn(client, tokens);
    }
    throw error;
  }
}

function appendAudit(store, action, payload) {
  try {
    fs.mkdirSync(store.root, { recursive: true });
    const entry = { ts: nowIso(), action, ...payload };
    fs.appendFileSync(path.join(store.root, "audit.jsonl"), JSON.stringify(entry) + "\n", "utf8");
    return entry;
  } catch { return null; }
}

export function createTools(store) {
  const profileSchema = { type: "object", properties: { brandName: { type: "string" }, website: { type: "string" }, niche: { type: "string" }, targetMarkets: { type: "array", items: { type: "string" } }, monthlyBudgetUsd: { type: "number" }, currency: { type: "string" }, tone: { type: "string" }, updatedAt: { type: "string" } } };
  const taskSchema = { type: "object", properties: { id: { type: "string" }, title: { type: "string" }, description: { type: "string" }, status: { type: "string" }, priority: { type: "string" }, assignee: { type: "string" }, createdAt: { type: "string" }, updatedAt: { type: "string" } } };
  const automationSchema = { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, instruction: { type: "string" }, schedule: { type: "object" }, enabled: { type: "boolean" }, nextRunAt: { type: "string" }, lastRunAt: { type: "string" }, runCount: { type: "integer" }, createdAt: { type: "string" } } };

  return [
    // ------------------------------------------------------------------ profile
    {
      name: "accio_profile_get",
      description: "读取商家业务档案（品牌、品类、目标市场、预算、语气）。开始任何任务前先读一次，避免重复追问用户。",
      parameters: { type: "object", properties: {}, additionalProperties: false },
      output: { schema: { type: "object", properties: { profile: profileSchema }, required: ["profile"] }, render: (_args, value) => text(JSON.stringify(value.profile, null, 2)) },
      execute() { return { profile: store.getProfile() }; },
    },
    {
      name: "accio_profile_update",
      description: "更新商家业务档案；只传要改的字段，其余保持不变。",
      parameters: { type: "object", properties: { brandName: { type: "string" }, website: { type: "string" }, niche: { type: "string" }, targetMarkets: { type: "array", items: { type: "string" } }, monthlyBudgetUsd: { type: "number" }, currency: { type: "string", description: "ISO 货币码，如 USD / CNY。" }, tone: { type: "string" } }, additionalProperties: false },
      output: { schema: { type: "object", properties: { profile: profileSchema, updatedFields: { type: "array", items: { type: "string" } } }, required: ["profile", "updatedFields"] }, render: (_args, value) => text(`已更新档案字段：${value.updatedFields.join(", ") || "无"}\n${JSON.stringify(value.profile, null, 2)}`) },
      execute(args) { return store.updateProfile(args ?? {}); },
    },

    // ------------------------------------------------------------------ stores
    {
      name: "accio_store_list",
      description: "列出已登记的店铺（按平台筛选可选）。",
      parameters: { type: "object", properties: { platform: { type: "string", enum: PLATFORMS } }, additionalProperties: false },
      output: { schema: { type: "object", properties: { count: { type: "integer" }, stores: { type: "array", items: { type: "object" } } }, required: ["count", "stores"] }, render: (_args, value) => text(value.count === 0 ? "还没有登记店铺。" : value.stores.map((s) => `- ${s.platform} / ${s.name} (${s.status}) id=${s.id}${s.domain ? ` ${s.domain}` : ""}`).join("\n")) },
      execute(args) { const stores = store.listStores().filter((s) => typeof args?.platform !== "string" || s.platform === args.platform); return { count: stores.length, stores }; },
    },
    {
      name: "accio_store_add",
      description: "登记一个店铺（本地注册表；不会自动登录平台）。同平台同名去重。",
      parameters: { type: "object", properties: { platform: { type: "string", enum: PLATFORMS }, name: { type: "string" }, domain: { type: "string" }, status: { type: "string", enum: ["connected", "pending", "paused"] } }, required: ["platform", "name"], additionalProperties: false },
      output: { schema: { type: "object", properties: { store: { type: "object" }, created: { type: "boolean" } }, required: ["store", "created"] }, render: (_args, value) => text(value.created ? `已登记店铺 ${value.store.platform}/${value.store.name} id=${value.store.id}` : `店铺已存在：${value.store.platform}/${value.store.name} id=${value.store.id}`) },
      execute(args) { return store.addStore({ platform: requireString(args.platform, "platform"), name: requireString(args.name, "name"), domain: typeof args.domain === "string" ? args.domain.trim() : "", status: args.status }); },
    },

    // ------------------------------------------------------------------ product
    {
      name: "accio_product_score",
      description: "商品机会评分（0-100）：需求 25% / 毛利 30% / 竞争 20% / 趋势 15% / 供应 10%；输出 validate / test / skip 结论与原因。",
      parameters: { type: "object", properties: { name: { type: "string" }, category: { type: "string" }, monthlySearchVolume: { type: "integer", description: "月搜索量。" }, competition: { type: "number", description: "竞争度 1-10，10 最激烈。" }, supplierCost: { type: "number", description: "单件供货成本。" }, targetPrice: { type: "number", description: "目标售价。" }, trendScore: { type: "number", description: "趋势分 0-100，缺省 50。" }, supplierRating: { type: "number", description: "供应评分 0-5，缺省 4。" } }, required: ["name", "monthlySearchVolume", "competition", "supplierCost", "targetPrice"], additionalProperties: false },
      output: { schema: { type: "object", properties: { name: { type: "string" }, category: { type: "string" }, score: { type: "number" }, verdict: { type: "string" }, marginPct: { type: "number" }, breakdown: { type: "object" }, reasons: { type: "array", items: { type: "string" } }, monthlySearchVolume: { type: "integer" } }, required: ["name", "score", "verdict", "marginPct", "breakdown", "reasons"] }, render: (_args, value) => text(`商品：${value.name}\n评分：${value.score}/100 → ${value.verdict}（毛利率 ${value.marginPct}%）\n${value.reasons.map((r) => `- ${r}`).join("\n")}`) },
      execute(args) { return scoreProduct(args ?? {}); },
    },
    {
      name: "accio_supplier_compare",
      description: "供应商横向对比：到岸价 35% / 交期 25% / 评分 25% / MOQ 15%，输出排名、首选与注意事项。",
      parameters: { type: "object", properties: { offers: { type: "array", items: OFFER } }, required: ["offers"], additionalProperties: false },
      output: { schema: { type: "object", properties: { best: { type: "string" }, ranked: { type: "array", items: { type: "object" } }, notes: { type: "array", items: { type: "string" } } }, required: ["best", "ranked", "notes"] }, render: (_args, value) => text(`首选：${value.best}\n${value.ranked.map((r) => `${r.rank}. ${r.supplier} 得分 ${r.score} 到岸价 ${r.landedUnitCost} 交期 ${r.leadTimeDays}天 MOQ ${r.moq}`).join("\n")}\n${value.notes.join("\n")}`) },
      execute(args) { return rankSuppliers(args?.offers); },
    },
    {
      name: "accio_listing_draft",
      description: "根据商品信息生成上架草稿（标题/五点/详情/关键词）并保存为 artifact；不编造规格参数。",
      parameters: { type: "object", properties: { product: { type: "object", properties: { name: { type: "string" }, category: { type: "string" }, features: { type: "array", items: { type: "string" } }, keywords: { type: "array", items: { type: "string" } }, targetPrice: { type: "number" } }, required: ["name"], additionalProperties: true }, marketplace: { type: "string", enum: PLATFORMS }, tone: { type: "string", description: "文案语气，缺省取档案 tone。" } }, required: ["product", "marketplace"], additionalProperties: false },
      output: { schema: { type: "object", properties: { id: { type: "string" }, path: { type: "string" }, title: { type: "string" }, bullets: { type: "array", items: { type: "string" } }, description: { type: "string" }, keywords: { type: "array", items: { type: "string" } }, marketplace: { type: "string" } }, required: ["id", "path", "title", "bullets", "description", "keywords", "marketplace"] }, render: (_args, value) => text(`草稿已保存：${value.path}\n标题：${value.title}\n${value.bullets.map((b) => `- ${b}`).join("\n")}\n关键词：${value.keywords.join(", ")}`) },
      execute(args) { const profile = store.getProfile(); const tone = args?.tone || profile.tone; const draft = buildListing(args?.product, args?.marketplace, tone); const content = [`市场：${args.marketplace}`, "", "## 标题", draft.title, "", "## 五点描述", ...draft.bullets.map((b) => `- ${b}`), "", "## 详情", draft.description, "", "## 关键词", draft.keywords.join(", ")].join("\n"); const artifact = store.saveArtifact("listing", `${draft.title}`, content); return { ...artifact, ...draft, marketplace: args.marketplace }; },
    },

    // ------------------------------------------------------------------ tasks
    {
      name: "accio_task_create",
      description: "创建团队任务卡（支持批量）。assignee 可写 lead / sourcing / content / ops 等角色名。",
      parameters: { type: "object", properties: { items: { type: "array", items: { type: "object", properties: { title: { type: "string" }, description: { type: "string" }, priority: PRIORITY, assignee: { type: "string" } }, required: ["title"], additionalProperties: false } } }, required: ["items"], additionalProperties: false },
      output: { schema: { type: "object", properties: { created: { type: "array", items: taskSchema }, count: { type: "integer" } }, required: ["created", "count"] }, render: (_args, value) => text(`已创建 ${value.count} 条任务：\n${value.created.map((t) => `- ${t.title} [${t.status}] ${t.priority} → ${t.assignee} id=${t.id}`).join("\n")}`) },
      execute(args) { const items = Array.isArray(args?.items) ? args.items : []; if (items.length === 0) throw new Error("items 不能为空"); const created = items.map((item) => store.createTask({ title: requireString(item?.title, "items[].title"), description: typeof item.description === "string" ? item.description : "", priority: item.priority, assignee: typeof item.assignee === "string" && item.assignee.trim() !== "" ? item.assignee.trim() : "lead" })); return { created, count: created.length }; },
    },
    {
      name: "accio_task_list",
      description: "列出团队任务；可按状态（todo/doing/done/all）与负责人筛选。",
      parameters: { type: "object", properties: { status: { type: "string", enum: ["todo", "doing", "done", "all"] }, assignee: { type: "string" } }, additionalProperties: false },
      output: { schema: { type: "object", properties: { count: { type: "integer" }, tasks: { type: "array", items: taskSchema } }, required: ["count", "tasks"] }, render: (_args, value) => text(value.count === 0 ? "没有符合条件的任务。" : value.tasks.map((t) => `- [${t.status}] ${t.title} ${t.priority} → ${t.assignee} id=${t.id}`).join("\n")) },
      execute(args) { const tasks = store.listTasks({ status: args?.status ?? "all", assignee: args?.assignee }); return { count: tasks.length, tasks }; },
    },
    {
      name: "accio_task_update",
      description: "更新任务状态/标题/负责人等；只传要改的字段。",
      parameters: { type: "object", properties: { id: { type: "string" }, title: { type: "string" }, description: { type: "string" }, status: STATUS, priority: PRIORITY, assignee: { type: "string" } }, required: ["id"], additionalProperties: false },
      output: { schema: { type: "object", properties: { task: taskSchema }, required: ["task"] }, render: (_args, value) => text(`已更新任务 ${value.task.id}：${value.task.title} → [${value.task.status}] ${value.task.priority} → ${value.task.assignee}`) },
      execute(args) { const task = store.updateTask(requireString(args?.id, "id"), args ?? {}); if (task === null) throw new Error(`任务不存在：${args?.id}`); return { task }; },
    },

    // ------------------------------------------------------------- automations
    {
      name: "accio_automation_create",
      description: "创建定时任务（scheduled task）。支持 interval（每 N 分钟）、daily（每天 HH:MM）、cron（5 段表达式）。本地保存，需用 openaccio tick 或对接 DSH schedule 触发。",
      parameters: { type: "object", properties: { name: { type: "string" }, instruction: { type: "string", description: "到点要交给 Agent 执行的指令。" }, schedule: SCHEDULE, enabled: { type: "boolean" } }, required: ["name", "instruction", "schedule"], additionalProperties: false },
      output: { schema: { type: "object", properties: { automation: automationSchema }, required: ["automation"] }, render: (_args, value) => text(`已创建定时任务 ${value.automation.id}：${value.automation.name}（${scheduleSummary(value.automation.schedule)}），下次运行 ${value.automation.nextRunAt}`) },
      execute(args) { const input = { name: requireString(args?.name, "name"), instruction: requireString(args?.instruction, "instruction"), schedule: args?.schedule, enabled: args?.enabled }; if (input.schedule?.kind === "interval") requireNumber(input.schedule.minutes, "schedule.minutes", 1, 525600); if (!input.schedule || typeof input.schedule !== "object") throw new Error("schedule 必须是对象"); const automation = store.createAutomation(input); return { automation }; },
    },
    {
      name: "accio_automation_list",
      description: "列出定时任务及其下次运行时间。",
      parameters: { type: "object", properties: { enabledOnly: { type: "boolean" } }, additionalProperties: false },
      output: { schema: { type: "object", properties: { count: { type: "integer" }, automations: { type: "array", items: automationSchema } }, required: ["count", "automations"] }, render: (_args, value) => text(value.count === 0 ? "还没有定时任务。" : value.automations.map((a) => `- ${a.name}（${scheduleSummary(a.schedule)}）enabled=${a.enabled} next=${a.nextRunAt} id=${a.id}`).join("\n")) },
      execute(args) { const list = store.listAutomations().filter((a) => args?.enabledOnly !== true || a.enabled); return { count: list.length, automations: list }; },
    },
    {
      name: "accio_automation_run",
      description: "触发定时任务：传 id 立即运行该任务；不传 id 则运行所有已到期任务。返回待执行的指令列表。",
      parameters: { type: "object", properties: { id: { type: "string", description: "省略则运行所有到期任务。" } }, additionalProperties: false },
      output: { schema: { type: "object", properties: { count: { type: "integer" }, ran: { type: "array", items: { type: "object" } } }, required: ["count", "ran"] }, render: (_args, value) => text(value.count === 0 ? "没有到期的定时任务。" : value.ran.map((r) => `- ${r.name}: ${r.instruction}`).join("\n")) },
      execute(args) { const targets = typeof args?.id === "string" && args.id.trim() !== "" ? store.listAutomations().filter((a) => a.id === args.id.trim()) : store.dueAutomations(); if (targets.length === 0) return { count: 0, ran: [] }; const ran = targets.map((a) => { const updated = store.runAutomation(a.id); return { id: updated.id, name: updated.name, instruction: updated.instruction, nextRunAt: updated.nextRunAt, runCount: updated.runCount }; }); return { count: ran.length, ran }; },
    },
    {
      name: "accio_automation_toggle",
      description: "启用或暂停一个定时任务。",
      parameters: { type: "object", properties: { id: { type: "string" }, enabled: { type: "boolean" } }, required: ["id", "enabled"], additionalProperties: false },
      output: { schema: { type: "object", properties: { automation: automationSchema }, required: ["automation"] }, render: (_args, value) => text(`定时任务 ${value.automation.name} 现在 ${value.automation.enabled ? "已启用" : "已暂停"}，next=${value.automation.nextRunAt || "-"}`) },
      execute(args) { const automation = store.setAutomationEnabled(requireString(args?.id, "id"), args?.enabled === true); if (automation === null) throw new Error(`定时任务不存在：${args?.id}`); return { automation }; },
    },

    // ------------------------------------------------------------------ skills
    {
      name: "accio_skill_list",
      description: "列出本地安装的技能（.openaccio/skills/*/SKILL.md）。",
      parameters: { type: "object", properties: {}, additionalProperties: false },
      output: { schema: { type: "object", properties: { count: { type: "integer" }, skills: { type: "array", items: { type: "object" } } }, required: ["count", "skills"] }, render: (_args, value) => text(value.count === 0 ? "本地还没有技能。" : value.skills.map((s) => `- ${s.name}（${s.id}）：${s.description || "无描述"}`).join("\n")) },
      execute() { const skills = store.listSkills(); return { count: skills.length, skills }; },
    },
    {
      name: "accio_skill_read",
      description: "读取一个本地技能的 SKILL.md 全文。",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"], additionalProperties: false },
      output: { schema: { type: "object", properties: { id: { type: "string" }, path: { type: "string" }, content: { type: "string" } }, required: ["id", "path", "content"] }, render: (_args, value) => text(value.content.slice(0, 16000)) },
      execute(args) { const skill = store.readSkill(requireString(args?.id, "id")); if (skill === null) throw new Error(`技能不存在：${args?.id}`); return skill; },
    },

    // ------------------------------------------------------------------ memory
    {
      name: "accio_memory_save",
      description: "把一条长期记忆写入 MEMORY.md（带时间与标签），供后续任务检索。",
      parameters: { type: "object", properties: { text: { type: "string" }, tags: { type: "array", items: { type: "string" } } }, required: ["text"], additionalProperties: false },
      output: { schema: { type: "object", properties: { file: { type: "string" }, tags: { type: "array", items: { type: "string" } } }, required: ["file", "tags"] }, render: (_args, value) => text(`已写入记忆（${value.tags.join(", ") || "无标签"}）：${value.file}`) },
      execute(args) { return store.saveMemory(requireString(args?.text, "text"), Array.isArray(args?.tags) ? args.tags : []); },
    },
    {
      name: "accio_memory_search",
      description: "按关键词检索 MEMORY.md 中的历史记忆。",
      parameters: { type: "object", properties: { query: { type: "string" }, limit: { type: "integer" } }, required: ["query"], additionalProperties: false },
      output: { schema: { type: "object", properties: { count: { type: "integer" }, results: { type: "array", items: { type: "object" } } }, required: ["count", "results"] }, render: (_args, value) => text(value.count === 0 ? "没有找到相关记忆。" : value.results.map((r) => `- ${r.text.replace(/\n/g, " ")}`).join("\n")) },
      execute(args) { const results = store.searchMemory(requireString(args?.query, "query"), args?.limit ?? 5); return { count: results.length, results }; },
    },

    // ------------------------------------------------------------ Alibaba ICBU
    {
      name: "alibaba_status",
      description: "查看阿里国际站连接状态：是否配置 AppKey/AppSecret、是否已授权、账号、API 网关地址。不返回密钥。",
      parameters: { type: "object", properties: {}, additionalProperties: false },
      output: { schema: { type: "object", properties: { configured: { type: "boolean" }, authorized: { type: "boolean" }, account: { type: "string" }, sellerId: { type: "string" }, apiBase: { type: "string" }, syncBase: { type: "string" }, expiresAt: { type: "number" } }, required: ["configured", "authorized", "apiBase", "syncBase"] }, render: (_args, value) => text(`阿里国际站：${value.configured ? "已配置应用" : "未配置应用"} / ${value.authorized ? "已授权" : "未授权"}${value.account ? `（${value.account}）` : ""}\n网关：${value.apiBase}`) },
      execute() { const cfg = alibabaConfigFromEnv(); const tokens = alibabaTokenFrom(cfg); return { configured: Boolean(cfg.appKey && cfg.appSecret), authorized: Boolean(tokens.accessToken), account: tokens.account || cfg.account, sellerId: tokens.sellerId || cfg.sellerId, apiBase: cfg.apiBase, syncBase: cfg.syncBase, expiresAt: Number(tokens.expiresAt || 0) }; },
    },
    {
      name: "alibaba_product_list",
      description: "读取阿里国际站店铺商品列表（只读）。支持分页、关键词与状态筛选。",
      parameters: { type: "object", properties: { current_page: { type: "integer", description: "页码，从 1 开始。" }, page_size: { type: "integer", description: "每页数量 1-100。" }, subject: { type: "string", description: "标题关键词。" }, status: { type: "string", description: "商品状态（如 approved / draft）。" }, language: { type: "string", description: "语言，缺省 en_US。" } }, additionalProperties: false },
      output: { schema: { type: "object", properties: { total: { type: "number" }, page: { type: "number" }, pageSize: { type: "number" }, products: { type: "array", items: { type: "object" } } }, required: ["total", "products"] }, render: (_args, value) => text(value.products.length === 0 ? "没有查到商品。" : `共 ${value.total} 个商品，本页 ${value.products.length} 个：\n` + value.products.map((p) => `- ${p.id} | ${p.title || "-"} | ${p.status || "-"}`).join("\n")) },
      execute(args = {}) { return withAlibaba(store, async (client) => { const res = await client.productList({ current_page: String(args.current_page ?? 1), page_size: String(Math.min(100, Math.max(1, args.page_size ?? 20))), ...(args.subject ? { subject: args.subject } : {}), ...(args.status ? { status: args.status } : {}), language: args.language || "en_US" }); const result = res.result || (res.data && res.data.result) || res.data || res; const products = (result.products || result.product_list || []).map((p) => ({ id: p.id ?? p.product_id, productId: p.product_id ?? p.id, title: p.subject ?? p.title ?? "", status: p.status ?? "", categoryId: p.category_id ?? "", updatedAt: p.gmt_modified ?? "" })); return { total: Number(result.total_item ?? result.total ?? products.length), page: Number(result.curr_page ?? args.current_page ?? 1), pageSize: Number(result.page_size ?? args.page_size ?? 20), products }; }); },
    },
    {
      name: "alibaba_product_get",
      description: "读取单个阿里国际站商品详情（只读）。",
      parameters: { type: "object", properties: { product_id: { type: "string" }, language: { type: "string" } }, required: ["product_id"], additionalProperties: false },
      output: { schema: { type: "object", properties: { product: { type: "object" } }, required: ["product"] }, render: (_args, value) => text(JSON.stringify(value.product, null, 2).slice(0, 12000)) },
      execute(args = {}) { return withAlibaba(store, async (client) => { const res = await client.productGet(requireString(args.product_id, "product_id"), args.language || "en_US"); return { product: res.product || res.product_info || res.data?.product || res.data || res }; }); },
    },
    {
      name: "alibaba_product_status",
      description: "查询阿里国际站商品的上架/审核状态（只读）。",
      parameters: { type: "object", properties: { product_id: { type: "string" } }, required: ["product_id"], additionalProperties: false },
      output: { schema: { type: "object", properties: { status: { type: "object" } }, required: ["status"] }, render: (_args, value) => text(JSON.stringify(value.status, null, 2).slice(0, 6000)) },
      execute(args = {}) { return withAlibaba(store, async (client) => { const res = await client.productStatus(requireString(args.product_id, "product_id")); return { status: res.data || res }; }); },
    },
    {
      name: "alibaba_order_list",
      description: "读取阿里国际站订单列表（只读）。",
      parameters: { type: "object", properties: { page_size: { type: "integer", description: "每页数量。" }, current_page: { type: "integer" }, status: { type: "string" }, start_date: { type: "string", description: "起始日期（按接口格式）。" }, end_date: { type: "string" } }, additionalProperties: false },
      output: { schema: { type: "object", properties: { total: { type: "number" }, orders: { type: "array", items: { type: "object" } } }, required: ["total", "orders"] }, render: (_args, value) => text(value.orders.length === 0 ? "没有查到订单。" : `共 ${value.total} 个订单，本页 ${value.orders.length} 个：\n` + value.orders.map((o) => `- ${o.tradeId} | ${o.status || "-"} | ${o.createdAt || ""}`).join("\n")) },
      execute(args = {}) { return withAlibaba(store, async (client) => { const params = { page_size: String(Math.min(100, Math.max(1, args.page_size ?? 20))) }; if (args.current_page) params.current_page = String(args.current_page); if (args.status) params.status = args.status; if (args.start_date) params.start_date = args.start_date; if (args.end_date) params.end_date = args.end_date; const res = await client.orderList(params); const value = res.result?.value || res.value || res.data?.value || res.data || res.result || res; const list = value.order_list || value.orders || value.list || []; const orders = list.map((o) => ({ tradeId: o.trade_id ?? o.tradeId ?? o.id, status: o.trade_status ?? o.status ?? "", createdAt: o.create_date ?? o.gmt_create ?? "", modifiedAt: o.modify_date ?? o.gmt_modified ?? "" })); return { total: Number(value.total_count ?? value.total ?? orders.length), orders }; }); },
    },
    {
      name: "alibaba_order_get",
      description: "读取单个阿里国际站订单详情（只读）。",
      parameters: { type: "object", properties: { trade_id: { type: "string" } }, required: ["trade_id"], additionalProperties: false },
      output: { schema: { type: "object", properties: { order: { type: "object" } }, required: ["order"] }, render: (_args, value) => text(JSON.stringify(value.order, null, 2).slice(0, 12000)) },
      execute(args = {}) { return withAlibaba(store, async (client) => { const res = await client.orderGet(requireString(args.trade_id, "trade_id")); return { order: res.result?.value || res.value || res.data?.value || res.data || res.result || res }; }); },
    },
    {
      name: "alibaba_category_get",
      description: "读取阿里国际站类目树（只读）。传 cat_id（0 为一级类目）；parent_id 为兼容别名。",
      parameters: { type: "object", properties: { cat_id: { type: "string", description: "类目 ID，0 表示查询一级类目。" }, parent_id: { type: "string", description: "兼容别名，等同 cat_id。" }, language: { type: "string" } }, additionalProperties: false },
      output: { schema: { type: "object", properties: { categories: { type: "array", items: { type: "object" } } }, required: ["categories"] }, render: (_args, value) => text(value.categories.length === 0 ? "没有查到类目。" : value.categories.slice(0, 50).map((c) => `- ${c.category_id ?? c.id} | ${c.category_name ?? c.name} | level=${c.level ?? "-"}${c.leaf_category ?? c.is_leaf ? " | leaf" : ""}`).join("\n")) },
      execute(args = {}) { return withAlibaba(store, async (client) => { const res = await client.categoryGet({ catId: args.cat_id || args.parent_id || "0", language: args.language || "en_US" }); const list = res.data?.categories || res.data || res.value || res.categories || (res.category ? [res.category] : []); return { categories: Array.isArray(list) ? list : [] }; }); },
    },
    {
      name: "alibaba_category_attributes",
      description: "读取指定叶子类目的属性定义（只读）。用于发布前填写必填属性。",
      parameters: { type: "object", properties: { cat_id: { type: "string" } }, required: ["cat_id"], additionalProperties: false },
      output: { schema: { type: "object", properties: { attributes: { type: "array", items: { type: "object" } } }, required: ["attributes"] }, render: (_args, value) => text(value.attributes.length === 0 ? "没有查到类目属性。" : value.attributes.slice(0, 80).map((a) => `- ${a.id ?? a.attr_id ?? a.name} | ${a.name ?? a.display_name ?? ""} | required=${a.required ?? a.is_required ?? false}`).join("\n")) },
      execute(args = {}) { return withAlibaba(store, async (client) => { const res = await client.categoryAttributes(requireString(args.cat_id, "cat_id")); const list = res.data?.attributes || res.attributes || res.data || res; return { attributes: Array.isArray(list) ? list : [] }; }); },
    },
    {
      name: "alibaba_schema_get",
      description: "获取指定类目的商品发布 Schema（XML 规则）。用于了解必填属性、图片与价格字段，再填写后调用 alibaba_publish_product。",
      parameters: { type: "object", properties: { cat_id: { type: "string" }, language: { type: "string", description: "缺省 en_US。" }, publish_type: { type: "string", description: "缺省 default。" }, version: { type: "string", description: "缺省 trade.1.1。" } }, required: ["cat_id"], additionalProperties: false },
      output: { schema: { type: "object", properties: { schema: { type: "string" }, catId: { type: "string" } }, required: ["schema", "catId"] }, render: (_args, value) => text(value.schema.length > 12000 ? value.schema.slice(0, 12000) + "\n（schema 较长，已截断）" : value.schema) },
      execute(args = {}) { return withAlibaba(store, async (client) => { const res = await client.schemaGet({ catId: requireString(args.cat_id, "cat_id"), language: args.language || "en_US", publishType: args.publish_type || "default", version: args.version || "trade.1.1" }); const schema = typeof res.data === "string" ? res.data : (typeof res.data?.schema === "string" ? res.data.schema : JSON.stringify(res.data ?? res)); return { schema, catId: String(args.cat_id) }; }); },
    },
    {
      name: "alibaba_upload_image",
      description: "上传本地图片到阿里国际站图片银行（写操作，会记审计）。参数 file_path 为工作区内的本地路径。",
      parameters: { type: "object", properties: { file_path: { type: "string" }, file_name: { type: "string" }, content_type: { type: "string" } }, required: ["file_path"], additionalProperties: false },
      output: { schema: { type: "object", properties: { image: { type: "object" } }, required: ["image"] }, render: (_args, value) => text(`图片已上传：${JSON.stringify(value.image).slice(0, 1500)}`) },
      execute(args = {}) { return withAlibaba(store, async (client) => { const filePath = path.isAbsolute(args.file_path) ? args.file_path : path.resolve(process.env.OPENACCIO_WORKSPACE || process.cwd(), args.file_path); const res = await client.uploadImage({ filePath, fileName: args.file_name, contentType: args.content_type }); const image = res.upload_image_response || res; appendAudit(store, "alibaba.photobank.upload", { filePath, result: image }); return { image: { ...image, url: image.photobank_url || image.url || "", fileId: image.file_id || image.image_id || "" } }; }); },
    },
    {
      name: "alibaba_publish_product",
      description: "按类目 Schema 提交商品。默认 draft=true 只创建草稿；正式发布需 draft=false 且 confirm=true、confirmation_text=PUBLISH。写操作记审计。",
      parameters: { type: "object", properties: { cat_id: { type: "string" }, xml: { type: "string", description: "填写后的 itemSchema XML。" }, language: { type: "string" }, publish_type: { type: "string" }, version: { type: "string" }, draft: { type: "boolean", description: "缺省 true（草稿）。" }, confirm: { type: "boolean", description: "正式发布时必须为 true。" }, confirmation_text: { type: "string", description: "正式发布时必须是 PUBLISH。" } }, required: ["cat_id", "xml"], additionalProperties: false },
      output: { schema: { type: "object", properties: { productId: { type: "string" }, draft: { type: "boolean" }, response: { type: "object" } }, required: ["productId", "draft", "response"] }, render: (_args, value) => text(`${value.draft ? "草稿已创建" : "商品已提交发布"}：product_id=${value.productId || "(响应未返回)"}`) },
      execute(args = {}) { const draft = args.draft !== false; if (!draft && !(args.confirm === true && args.confirmation_text === "PUBLISH")) throw new Error("正式发布需要二次确认：请传 confirm=true 且 confirmation_text=\"PUBLISH\"，或先用 draft=true 存草稿。"); return withAlibaba(store, async (client) => { const res = await client.schemaAdd({ catId: requireString(args.cat_id, "cat_id"), xml: requireString(args.xml, "xml"), language: args.language || "en_US", publishType: args.publish_type || "default", version: args.version || "trade.1.1", draft }); const productId = String(res.product_id ?? res.data?.product_id ?? res.data?.productId ?? ""); appendAudit(store, draft ? "alibaba.schema.add.draft" : "alibaba.schema.add", { catId: args.cat_id, productId, draft, confirmed: !draft }); return { productId, draft, response: res }; }); },
    },
    {
      name: "alibaba_audit_log",
      description: "查看阿里国际站写操作审计日志（alibaba.upload_image / publish 等）。",
      parameters: { type: "object", properties: { limit: { type: "integer" } }, additionalProperties: false },
      output: { schema: { type: "object", properties: { entries: { type: "array", items: { type: "object" } } }, required: ["entries"] }, render: (_args, value) => text(value.entries.length === 0 ? "暂无审计记录。" : value.entries.map((e) => `- ${e.ts} ${e.action} ${e.productId ? "product=" + e.productId : ""}`).join("\n")) },
      execute(args = {}) { try { const file = path.join(store.root, "audit.jsonl"); if (!fs.existsSync(file)) return { entries: [] }; const lines = fs.readFileSync(file, "utf8").trim().split(/\r?\n/).filter(Boolean).slice(-Math.min(50, Math.max(1, args.limit ?? 10))); return { entries: lines.map((line) => { try { return JSON.parse(line); } catch { return { raw: line }; } }) }; } catch { return { entries: [] }; } },
    },
    // ------------------------------------------------------------------ report
    {
      name: "accio_report_save",
      description: "把一份报告/交付物保存为 Markdown artifact，返回路径。",
      parameters: { type: "object", properties: { title: { type: "string" }, content: { type: "string" } }, required: ["title", "content"], additionalProperties: false },
      output: { schema: { type: "object", properties: { id: { type: "string" }, path: { type: "string" } }, required: ["id", "path"] }, render: (_args, value) => text(`报告已保存：${value.path}`) },
      execute(args) { return store.saveArtifact("report", requireString(args?.title, "title"), requireString(args?.content, "content")); },
    },
    {
      name: "accio_workspace_status",
      description: "查看 OpenAccio 工作区概览：数据目录、档案、店铺数、任务数、定时任务数、到期数、技能数。",
      parameters: { type: "object", properties: {}, additionalProperties: false },
      output: { schema: { type: "object", properties: { dataDir: { type: "string" }, profile: profileSchema, stores: { type: "integer" }, tasks: { type: "integer" }, automations: { type: "integer" }, dueAutomations: { type: "integer" }, skills: { type: "integer" } }, required: ["dataDir", "stores", "tasks", "automations", "dueAutomations", "skills"] }, render: (_args, value) => text(`数据目录：${value.dataDir}\n档案：${value.profile.brandName || "未设置"} / ${value.profile.niche || "未设置品类"}\n店铺 ${value.stores} · 任务 ${value.tasks} · 定时任务 ${value.automations}（到期 ${value.dueAutomations}）· 技能 ${value.skills}`) },
      execute() { return store.status(); },
    },
  ];
}

export { scheduleSummary };
