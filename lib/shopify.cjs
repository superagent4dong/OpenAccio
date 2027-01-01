/**
 * Shopify Admin REST API 客户端（纯 Node / CommonJS）。
 * 只需要店铺域名 + Admin API access token（自定义应用）；默认 API 版本 2024-10。
 */
"use strict";
class ShopifyError extends Error {
  constructor(message, code = "SHOPIFY_ERROR", status = 0, body = null) { super(message); this.name = "ShopifyError"; this.code = String(code); this.status = status; this.body = body; }
}
class ShopifyClient {
  constructor({ shopDomain, accessToken, apiVersion = "2024-10", baseUrl = "", fetchImpl = fetch } = {}) {
    this.shopDomain = String(shopDomain || "").replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    this.accessToken = String(accessToken || "");
    this.apiVersion = String(apiVersion || "2024-10");
    this.baseUrl = String(baseUrl || "").replace(/\/+$/, "");
    this.fetchImpl = fetchImpl;
  }
  endpoint(pathname, query) {
    const root = this.baseUrl || ("https://" + this.shopDomain);
    const qs = query && Object.keys(query).length ? "?" + new URLSearchParams(query).toString() : "";
    return root + "/admin/api/" + this.apiVersion + "/" + String(pathname).replace(/^\/+/, "") + qs;
  }
  async request(method, pathname, body, options = {}) {
    if (!this.baseUrl && !this.shopDomain) throw new ShopifyError("缺少 Shopify 店铺域名", "MISSING_DOMAIN");
    if (!this.accessToken) throw new ShopifyError("缺少 Shopify Admin API access token", "MISSING_TOKEN");
    let res;
    try {
      res = await this.fetchImpl(this.endpoint(pathname, options.query), {
        method, headers: { "X-Shopify-Access-Token": this.accessToken, Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(options.timeoutMs || 30000),
      });
    } catch (error) { throw new ShopifyError("Shopify 网络请求失败：" + (error.message || error), "NETWORK", 0); }
    if (res.status === 429 && options.retry !== false) {
      const wait = Math.min(Math.max(Number(res.headers.get("retry-after") || 1), 1), 5) * 1000;
      await new Promise((r) => setTimeout(r, wait));
      return this.request(method, pathname, body, { ...options, retry: false });
    }
    const text = await res.text(); let json = null; try { json = text ? JSON.parse(text) : {}; } catch { /* non-json */ }
    if (!res.ok) {
      const message = json && (json.errors || json.error) ? (typeof json.errors === "string" ? json.errors : JSON.stringify(json.errors).slice(0, 300)) : (text.slice(0, 200) || ("HTTP " + res.status));
      throw new ShopifyError("Shopify HTTP " + res.status + "：" + message, "HTTP_" + res.status, res.status, json || text);
    }
    if (!json) throw new ShopifyError("Shopify 返回非 JSON", "BAD_JSON", res.status, text);
    return json;
  }
  async shop() { const json = await this.request("GET", "shop.json"); return json.shop || json; }
  async products({ limit = 50, status = "any" } = {}) { const json = await this.request("GET", "products.json", undefined, { query: { limit: String(limit), status } }); return Array.isArray(json.products) ? json.products : []; }
  async product(id) { const json = await this.request("GET", "products/" + encodeURIComponent(String(id)) + ".json"); return json.product || json; }
  async orders({ limit = 50, status = "any" } = {}) { const json = await this.request("GET", "orders.json", undefined, { query: { limit: String(limit), status } }); return Array.isArray(json.orders) ? json.orders : []; }
  async createDraftProduct(input = {}) {
    const title = String(input.title || "").trim(); if (!title) throw new ShopifyError("商品标题不能为空", "MISSING_TITLE");
    const product = {
      title, status: "draft", body_html: String(input.bodyHtml || ""), vendor: String(input.vendor || ""), product_type: String(input.productType || ""), tags: String(input.tags || ""),
      variants: Array.isArray(input.variants) && input.variants.length ? input.variants : [{ price: String(input.price == null ? "0.00" : input.price), sku: String(input.sku || "") }],
    };
    if (Array.isArray(input.images) && input.images.length) product.images = input.images.map((src) => (typeof src === "string" ? { src } : src));
    const json = await this.request("POST", "products.json", { product }); return json.product || json;
  }
}
module.exports = { ShopifyClient, ShopifyError };
