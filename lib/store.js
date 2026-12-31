/**
 * OpenAccio 数据层：本地 JSON/Markdown 存储，零依赖、可离线运行。
 * 数据目录默认 <cwd>/.openaccio，可用 OPENACCIO_DATA_DIR 覆盖。
 */
import fs from "node:fs";
import path from "node:path";

const nowIso = () => new Date().toISOString();
const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function resolveDataDir(override) {
  const raw = typeof override === "string" && override.trim() !== "" ? override.trim() : (process.env.OPENACCIO_DATA_DIR ?? "");
  return path.resolve(raw.trim() !== "" ? raw.trim() : path.join(process.cwd(), ".openaccio"));
}

const DEFAULTS = {
  "profile.json": { brandName: "", website: "", niche: "", targetMarkets: [], monthlyBudgetUsd: 0, currency: "USD", tone: "professional", updatedAt: "" },
  "stores.json": { stores: [] },
  "tasks.json": { tasks: [] },
  "automations.json": { automations: [] },
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round = (value, digits = 1) => Number(Number(value).toFixed(digits));

const CRON_RANGES = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]];

function parseCronField(spec, index) {
  const [min, max] = CRON_RANGES[index];
  const values = new Set();
  for (const rawPart of String(spec).split(",")) {
    const part = rawPart.trim();
    if (part === "") throw new Error(`cron 第 ${index + 1} 段为空`);
    const [rangePart, stepPart] = part.split("/");
    const step = stepPart === undefined ? 1 : Number(stepPart);
    if (!Number.isInteger(step) || step < 1) throw new Error(`cron 步长非法：${part}`);
    let start = min;
    let end = max;
    if (rangePart !== "*") {
      const bounds = rangePart.split("-");
      start = Number(bounds[0]);
      end = bounds.length > 1 ? Number(bounds[1]) : start;
      if (!Number.isInteger(start) || !Number.isInteger(end)) throw new Error(`cron 取值非法：${part}`);
      if (index === 4 && start === 7) start = 0;
      if (index === 4 && end === 7) end = 0;
      if (start < min || end > max || start > end) throw new Error(`cron 越界：${part}`);
    }
    for (let value = start; value <= end; value += step) values.add(value);
  }
  if (values.size === 0) throw new Error(`cron 第 ${index + 1} 段没有取值`);
  return values;
}

/** 计算 cron 表达式的下一次触发时间（本地时区）；找不到返回 null。 */
export function nextCronTime(expression, from = new Date()) {
  const parts = String(expression).trim().split(/\s+/);
  if (parts.length !== 5) throw new Error("cron 需要 5 段：分 时 日 月 周");
  const sets = parts.map((part, index) => parseCronField(part, index));
  const candidate = new Date(from.getTime());
  candidate.setSeconds(0, 0);
  candidate.setMinutes(candidate.getMinutes() + 1);
  const limit = 366 * 24 * 60;
  for (let i = 0; i < limit; i += 1) {
    const day = candidate.getDate();
    const month = candidate.getMonth() + 1;
    const week = candidate.getDay();
    const domOk = sets[2].has(day);
    const dowOk = sets[4].has(week);
    const domRestricted = parts[2] !== "*";
    const dowRestricted = parts[4] !== "*";
    const dayOk = domRestricted && dowRestricted ? (domOk || dowOk) : (domOk && dowOk);
    if (sets[0].has(candidate.getMinutes()) && sets[1].has(candidate.getHours()) && sets[3].has(month) && dayOk) {
      return candidate.toISOString();
    }
    candidate.setMinutes(candidate.getMinutes() + 1);
  }
  return null;
}

/** 计算下一次触发时间；schedule.kind 支持 interval / daily / cron。 */
export function computeNextRun(schedule, from = new Date()) {
  if (schedule === null || typeof schedule !== "object") throw new Error("schedule 必须是对象");
  if (schedule.kind === "interval") {
    const minutes = Number(schedule.minutes);
    if (!Number.isFinite(minutes) || minutes < 1) throw new Error("interval.minutes 必须 >= 1");
    return new Date(from.getTime() + minutes * 60000).toISOString();
  }
  if (schedule.kind === "daily") {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(schedule.time ?? ""));
    if (match === null) throw new Error("daily.time 必须是 HH:MM");
    const next = new Date(from.getTime());
    next.setSeconds(0, 0);
    next.setHours(Number(match[1]), Number(match[2]), 0, 0);
    if (next.getTime() <= from.getTime()) next.setDate(next.getDate() + 1);
    return next.toISOString();
  }
  if (schedule.kind === "cron") return nextCronTime(schedule.expression, from);
  throw new Error("schedule.kind 只能是 interval / daily / cron");
}

export function createStore({ dir }) {
  const root = path.resolve(dir);
  const memoryDir = path.join(root, "memory");
  const artifactsDir = path.join(root, "artifacts");
  const skillsDir = path.join(root, "skills");
  const fileOf = (name) => path.join(root, name);

  const writeRaw = (name, value) => {
    const file = fileOf(name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, "utf8");
    fs.renameSync(tmp, file);
  };
  const readRaw = (name) => {
    const file = fileOf(name);
    try {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
      if (error && error.code === "ENOENT") return structuredClone(DEFAULTS[name] ?? {});
      throw new Error(`OpenAccio 数据文件损坏：${file}（${error.message}）`);
    }
  };

  const ensure = () => {
    fs.mkdirSync(root, { recursive: true });
    fs.mkdirSync(memoryDir, { recursive: true });
    fs.mkdirSync(artifactsDir, { recursive: true });
    fs.mkdirSync(skillsDir, { recursive: true });
    const memoryFile = path.join(memoryDir, "MEMORY.md");
    if (!fs.existsSync(memoryFile)) fs.writeFileSync(memoryFile, "# OpenAccio Memory\n\n", "utf8");
    for (const [name, value] of Object.entries(DEFAULTS)) {
      if (!fs.existsSync(fileOf(name))) writeRaw(name, value);
    }
  };

  return {
    root,
    ensure,
    get dataDir() {
      return root;
    },

    // ---------------------------------------------------------- profile
    getProfile() {
      ensure();
      return readRaw("profile.json");
    },
    updateProfile(patch) {
      ensure();
      const current = readRaw("profile.json");
      const next = { ...current };
      const fields = ["brandName", "website", "niche", "currency", "tone"];
      const updatedFields = [];
      for (const field of fields) {
        if (typeof patch[field] === "string") {
          next[field] = patch[field].trim();
          updatedFields.push(field);
        }
      }
      if (Array.isArray(patch.targetMarkets)) {
        next.targetMarkets = patch.targetMarkets.filter((item) => typeof item === "string" && item.trim() !== "").map((item) => item.trim());
        updatedFields.push("targetMarkets");
      }
      if (Number.isFinite(patch.monthlyBudgetUsd)) {
        next.monthlyBudgetUsd = Math.max(0, Number(patch.monthlyBudgetUsd));
        updatedFields.push("monthlyBudgetUsd");
      }
      next.updatedAt = nowIso();
      writeRaw("profile.json", next);
      return { profile: next, updatedFields };
    },

    // ---------------------------------------------------------- stores
    listStores() {
      ensure();
      return readRaw("stores.json").stores;
    },
    addStore(input) {
      ensure();
      const state = readRaw("stores.json");
      const existing = state.stores.find((store) => store.platform === input.platform && store.name.toLowerCase() === input.name.toLowerCase());
      if (existing !== undefined) return { store: existing, created: false };
      const store = {
        id: uid("store"),
        platform: input.platform,
        name: input.name,
        domain: input.domain ?? "",
        status: input.status ?? "connected",
        createdAt: nowIso(),
      };
      state.stores.push(store);
      writeRaw("stores.json", state);
      return { store, created: true };
    },

    // ---------------------------------------------------------- tasks
    listTasks(filter = {}) {
      ensure();
      let tasks = readRaw("tasks.json").tasks;
      if (typeof filter.status === "string" && filter.status !== "all") tasks = tasks.filter((task) => task.status === filter.status);
      if (typeof filter.assignee === "string" && filter.assignee.trim() !== "") tasks = tasks.filter((task) => task.assignee.toLowerCase() === filter.assignee.trim().toLowerCase());
      return tasks;
    },
    createTask(input) {
      ensure();
      const state = readRaw("tasks.json");
      const task = {
        id: uid("task"),
        title: input.title,
        description: input.description ?? "",
        status: input.status ?? "todo",
        priority: input.priority ?? "p2",
        assignee: input.assignee ?? "lead",
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      state.tasks.push(task);
      writeRaw("tasks.json", state);
      return task;
    },
    updateTask(id, patch) {
      ensure();
      const state = readRaw("tasks.json");
      const task = state.tasks.find((item) => item.id === id);
      if (task === undefined) return null;
      for (const field of ["title", "description", "status", "priority", "assignee"]) {
        if (typeof patch[field] === "string" && patch[field].trim() !== "") task[field] = patch[field].trim();
      }
      task.updatedAt = nowIso();
      writeRaw("tasks.json", state);
      return task;
    },

    // ------------------------------------------------------ automations
    listAutomations() {
      ensure();
      return readRaw("automations.json").automations;
    },
    createAutomation(input, from = new Date()) {
      ensure();
      const state = readRaw("automations.json");
      const nextRunAt = computeNextRun(input.schedule, from);
      const automation = {
        id: uid("auto"),
        name: input.name,
        instruction: input.instruction,
        schedule: input.schedule,
        enabled: input.enabled !== false,
        nextRunAt: nextRunAt ?? "",
        lastRunAt: "",
        runCount: 0,
        createdAt: nowIso(),
      };
      state.automations.push(automation);
      writeRaw("automations.json", state);
      return automation;
    },
    dueAutomations(now = new Date()) {
      ensure();
      return readRaw("automations.json").automations.filter((item) => item.enabled && item.nextRunAt !== "" && Date.parse(item.nextRunAt) <= now.getTime());
    },
    runAutomation(id, now = new Date()) {
      ensure();
      const state = readRaw("automations.json");
      const automation = state.automations.find((item) => item.id === id);
      if (automation === undefined) return null;
      automation.lastRunAt = now.toISOString();
      automation.runCount += 1;
      automation.nextRunAt = automation.enabled ? (computeNextRun(automation.schedule, now) ?? "") : "";
      writeRaw("automations.json", state);
      return automation;
    },
    setAutomationEnabled(id, enabled, now = new Date()) {
      ensure();
      const state = readRaw("automations.json");
      const automation = state.automations.find((item) => item.id === id);
      if (automation === undefined) return null;
      automation.enabled = enabled === true;
      automation.nextRunAt = automation.enabled ? (computeNextRun(automation.schedule, now) ?? "") : "";
      writeRaw("automations.json", state);
      return automation;
    },

    // ---------------------------------------------------------- memory
    saveMemory(text, tags = []) {
      ensure();
      const file = path.join(memoryDir, "MEMORY.md");
      const cleanTags = tags.filter((tag) => typeof tag === "string" && tag.trim() !== "").map((tag) => tag.trim());
      const block = `\n## ${nowIso()}\n${cleanTags.length > 0 ? `tags: ${cleanTags.join(", ")}\n` : ""}${text.trim()}\n`;
      fs.appendFileSync(file, block, "utf8");
      return { file, tags: cleanTags };
    },
    searchMemory(query, limit = 5) {
      ensure();
      const file = path.join(memoryDir, "MEMORY.md");
      const content = fs.readFileSync(file, "utf8");
      const terms = String(query).toLowerCase().split(/\s+/).filter((term) => term !== "");
      if (terms.length === 0) return [];
      const blocks = content.split(/^## /m).slice(1);
      const scored = blocks.map((block, index) => {
        const lower = block.toLowerCase();
        const score = terms.reduce((sum, term) => sum + (lower.includes(term) ? 1 : 0), 0);
        return { block: block.trim(), score, index };
      }).filter((item) => item.score > 0);
      scored.sort((a, b) => b.score - a.score || b.index - a.index);
      return scored.slice(0, clamp(limit, 1, 20)).map((item) => ({ text: item.block, score: item.score }));
    },

    // ---------------------------------------------------------- skills
    listSkills() {
      ensure();
      const out = [];
      for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const file = path.join(skillsDir, entry.name, "SKILL.md");
        if (!fs.existsSync(file)) continue;
        const content = fs.readFileSync(file, "utf8");
        const front = /^---\s*\n([\s\S]*?)\n---/.exec(content);
        const field = (key) => {
          if (front === null) return "";
          const match = new RegExp(`^${key}:\\s*(.+)$`, "m").exec(front[1]);
          return match === null ? "" : match[1].trim().replace(/^["\x27]|["\x27]$/g, "");
        };
        out.push({ id: entry.name, name: field("name") || entry.name, description: field("description"), path: file });
      }
      return out;
    },
    readSkill(id) {
      ensure();
      if (/[\\/]|^\.\.?$/.test(String(id))) return null;
      const file = path.join(skillsDir, String(id), "SKILL.md");
      if (!fs.existsSync(file)) return null;
      return { id: String(id), path: file, content: fs.readFileSync(file, "utf8") };
    },

    // ------------------------------------------------------- artifacts
    saveArtifact(kind, title, content) {
      ensure();
      const id = uid(kind || "artifact");
      const file = path.join(artifactsDir, `${id}.md`);
      fs.writeFileSync(file, `# ${title}\n\n${content}\n`, "utf8");
      return { id, path: file };
    },

    status() {
      ensure();
      return {
        dataDir: root,
        profile: readRaw("profile.json"),
        stores: readRaw("stores.json").stores.length,
        tasks: readRaw("tasks.json").tasks.length,
        automations: readRaw("automations.json").automations.length,
        dueAutomations: this.dueAutomations().length,
        skills: this.listSkills().length,
        memoryFile: path.join(memoryDir, "MEMORY.md"),
      };
    },
  };
}

export { clamp, round, uid, nowIso };
