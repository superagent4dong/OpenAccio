/**
 * OpenAccio DSH Host 插件入口。
 * 只依赖 Node 内置模块与自身代码：通过 ctx.inject 取可选的 tools / systemPrompt 服务，
 * 在缺少某个服务的 profile 中只减少对应能力，不抛错。
 */
import { createStore, resolveDataDir } from "./store.js";
import { createTools } from "./tools.js";

export const name = "openaccio";

const PROMPT = [
  "You are OpenAccio, an open-source AI business team for e-commerce sellers, built on DeepSeek Harness.",
  "Before acting, read the merchant profile with accio_profile_get. Save decisions and research with accio_memory_save and deliver results with accio_report_save.",
  "Use accio_task_create / accio_task_list / accio_task_update as the shared team task board; assign work to roles such as lead, sourcing, content, ops, ads.",
  "Use accio_product_score, accio_supplier_compare and accio_listing_draft for sourcing and listing work. Use accio_automation_* for recurring work.",
  "For Alibaba.com (ICBU) seller data, use alibaba_* tools: read before write, prefer alibaba_publish_product with draft=true; live publishing requires explicit confirmation (confirm + confirmation_text=PUBLISH) and is audited.",
  "Prefer evidence from the user and tools over assumptions; state what is verified vs inferred. Ask the user before any irreversible external action (publishing, ordering, paying).",
].join(" ");

/**
 * @param {object} ctx Cordis 上下文
 * @param {object} [config] patch 行 config（dataDir 可覆盖数据目录）
 */
export function apply(ctx, config) {
  const dataDir = resolveDataDir(config?.dataDir);
  const store = createStore({ dir: dataDir });
  store.ensure();

  ctx.inject(["tools"], (toolCtx) => {
    toolCtx.effect(() => {
      const definitions = createTools(store);
      const disposers = definitions.map((definition) => toolCtx.tools.register(definition));
      toolCtx.logger?.info?.(`openaccio: 已注册 ${definitions.length} 个 accio_* 工具（数据目录 ${dataDir}）`);
      return () => {
        for (const dispose of disposers) if (typeof dispose === "function") dispose();
      };
    }, "openaccio: agent tools");
  });

  ctx.inject(["systemPrompt"], (promptCtx) => {
    promptCtx.effect(
      () => promptCtx.systemPrompt.section({ name: "openaccio:business-context", order: 300, text: `${PROMPT}\nOpenAccio data directory: ${dataDir}` }),
      "openaccio: prompt",
    );
  });

  ctx.logger?.info?.(`openaccio: 宿主半已激活（数据目录 ${dataDir}）`);
}
