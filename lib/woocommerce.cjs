/** WooCommerce REST API v3 客户端（纯 Node / CommonJS）。
 * 需要店铺地址 + consumer key/secret（HTTPS Basic Auth）。
 */
"use strict";
class WooError extends Error { constructor(message, code = "WOO_ERROR", status = 0, body = null) { super(message); this.name = "WooError"; this.code = String(code); this.status = status; this.body = body; } }
class WooClient {
  constructor({ baseUrl, consumerKey, consumerSecret, fetchImpl = fetch } = {}) {
    this.baseUrl = String(baseUrl || "").replace(/\/+$/, ""); this.consumerKey = String(consumerKey || ""); this.consumerSecret = String(consumerSecret || ""); this.fetchImpl = fetchImpl;
  }
  async request(method, pathname, body, query) {
    if (!this.baseUrl) throw new WooError("缺少 WooCommerce 店铺地址", "MISSING_BASE_URL");
    if (!this.consumerKey || !this.consumerSecret) throw new WooError("缺少 WooCommerce consumer key/secret", "MISSING_KEYS");
    const qs = query && Object.keys(query).length ? "?" + new URLSearchParams(query).toString() : "";
    let res;
    try {
      res = await this.fetchImpl(this.baseUrl + "/wp-json/wc/v3/" + String(pathname).replace(/^\/+/, "") + qs, {
        method, headers: { Authorization: "Basic " + Buffer.from(this.consumerKey + ":" + this.consumerSecret).toString("base64"), Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(30000),
      });
    } catch (error) { throw new WooError("WooCommerce 网络请求失败：" + (error.message || error), "NETWORK"); }
    const text = await res.text(); let json = null; try { json = text ? JSON.parse(text) : []; } catch { /* non-json */ }
    if (!res.ok) throw new WooError("WooCommerce HTTP " + res.status + "：" + ((json && (json.message || json.code)) || text.slice(0, 200) || "HTTP " + res.status), "HTTP_" + res.status, res.status, json || text);
    return json;
  }
  async products({ limit = 50, status = "any" } = {}) { const json = await this.request("GET", "products", undefined, { per_page: String(limit), status }); return Array.isArray(json) ? json : []; }
  async orders({ limit = 50, status = "any" } = {}) { const json = await this.request("GET", "orders", undefined, { per_page: String(limit), status }); return Array.isArray(json) ? json : []; }
  async createDraftProduct(input = {}) {
    const title = String(input.title || "").trim(); if (!title) throw new WooError("商品标题不能为空", "MISSING_TITLE");
    const product = { name: title, type: "simple", status: "draft", description: String(input.bodyHtml || ""), sku: String(input.sku || ""), regular_price: String(input.price == null ? "" : input.price), ...(Array.isArray(input.images) && input.images.length ? { images: input.images.map((src) => (typeof src === "string" ? { src } : src)) } : {}) };
    return this.request("POST", "products", product);
  }
}
module.exports = { WooClient, WooError };
