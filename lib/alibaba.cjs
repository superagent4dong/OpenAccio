/**
 * 阿里国际站（ICBU）OpenAPI 客户端：OAuth、签名、商品/订单/类目读取、图片上传、商品草稿发布。
 * 纯 Node（fetch/FormData/crypto），不依赖 Electron；bundle 工具与桌面主进程共用。
 * 网关/授权地址以控制台文档为准，可用参数覆盖。
 */
"use strict";
const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");

const DEFAULT_API_BASE = "https://open-api.alibaba.com/rest";
const DEFAULT_SYNC_BASE = "https://open-api.alibaba.com/sync";
const DEFAULT_AUTH_BASE = "https://open-api.alibaba.com/oauth/authorize";
const SESSION_FILE = ".alibaba-token.json";
const DSH_VERSION = "trade.1.1";

class AlibabaError extends Error {
  constructor(message, code, raw) {
    super(message);
    this.name = "AlibabaError";
    this.code = code || "ALIBABA_ERROR";
    this.raw = raw;
  }
}

function stringifyValue(value) {
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** REST 网关签名：api + 按 key 排序的 key+value 拼接，HMAC-SHA256 大写 hex。 */
function sign(api, appSecret, params) {
  const base = api + Object.keys(params).sort().map((key) => key + params[key]).join("");
  return crypto.createHmac("sha256", appSecret).update(base, "utf8").digest("hex").toUpperCase();
}

/** 旧版 sync 网关签名：不拼 api 前缀。 */
function signSync(appSecret, params) {
  const base = Object.keys(params).sort().map((key) => key + params[key]).join("");
  return crypto.createHmac("sha256", appSecret).update(base, "utf8").digest("hex").toUpperCase();
}

function buildAuthUrl({ authBase = DEFAULT_AUTH_BASE, appKey, redirectUri, state, forceAuth = true, sp = "" }) {
  if (!appKey) throw new AlibabaError("缺少 AppKey", "MISSING_APP_KEY");
  if (!redirectUri) throw new AlibabaError("缺少 redirect_uri", "MISSING_REDIRECT_URI");
  const url = new URL(authBase);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", appKey);
  url.searchParams.set("redirect_uri", redirectUri);
  if (state) url.searchParams.set("state", state);
  if (forceAuth) url.searchParams.set("force_auth", "true");
  if (sp) url.searchParams.set("sp", sp);
  return url.toString();
}

function normalizeToken(body) {
  if (!body || typeof body !== "object") throw new AlibabaError("token 响应为空", "BAD_TOKEN_RESPONSE");
  const accessToken = body.access_token || body.accessToken;
  if (!accessToken) throw new AlibabaError(`token 响应缺少 access_token：${JSON.stringify(body).slice(0, 200)}`, "BAD_TOKEN_RESPONSE", body);
  const expiresIn = Number(body.expires_in || body.expiresIn || 0);
  const refreshExpiresIn = Number(body.refresh_expires_in || body.refreshExpiresIn || 0);
  const expiresAt = expiresIn > 0 ? Date.now() + expiresIn * 1000 : 0;
  const refreshExpiresAt = refreshExpiresIn > 0 ? Date.now() + refreshExpiresIn * 1000 : 0;
  const userInfo = body.user_info || body.userInfo || {};
  return {
    accessToken,
    refreshToken: body.refresh_token || body.refreshToken || "",
    expiresAt,
    refreshExpiresAt,
    account: body.account || body.account_id || "",
    sellerId: userInfo.seller_id || body.seller_id || "",
    userLoginId: userInfo.loginId || body.login_id || "",
    country: body.country || "",
  };
}

function isExpiring(token, skewMs = 5 * 60 * 1000) {
  if (!token || !token.accessToken) return true;
  if (!token.expiresAt) return false;
  return Date.now() + skewMs >= token.expiresAt;
}

class AlibabaClient {
  constructor(options = {}) {
    this.appKey = options.appKey || "";
    this.appSecret = options.appSecret || "";
    this.accessToken = options.accessToken || "";
    this.apiBase = (options.apiBase || DEFAULT_API_BASE).replace(/\/+$/, "");
    this.syncBase = (options.syncBase || DEFAULT_SYNC_BASE).replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs || 30000;
    this.redirectUri = options.redirectUri || "";
  }

  requireCreds() {
    if (!this.appKey || !this.appSecret) {
      throw new AlibabaError("未配置阿里国际站 AppKey/AppSecret", "MISSING_CREDENTIALS");
    }
  }

  _throwIfError(body, status) {
    if (status >= 400) {
      const msg = body && (body.message || body.msg || body.error || JSON.stringify(body).slice(0, 200));
      throw new AlibabaError(`网关 HTTP ${status}：${msg}`, "HTTP_" + status, body);
    }
    if (!body || typeof body !== "object") return;
    if (body.error_response) {
      const err = body.error_response;
      throw new AlibabaError(`阿里接口错误 [${err.code || "?"}]：${err.msg || err.message || "未知错误"}${err.sub_msg ? " / " + err.sub_msg : ""}`, String(err.code || "ERROR"), body);
    }
    if (body.type === "ISV" || body.type === "ISP") {
      throw new AlibabaError(`阿里接口错误 [${body.code || body.type}]：${body.message || "未知错误"}`, String(body.code || body.type), body);
    }
    if (body.code !== undefined && body.code !== null && String(body.code) !== "0") {
      throw new AlibabaError(`阿里接口错误 [${body.code}]：${body.message || body.msg || "未知错误"}${body.sub_message ? " / " + body.sub_message : ""}`, String(body.code), body);
    }
    if (body.biz_success === false) {
      throw new AlibabaError(`发布/业务失败：${body.message || body.error_message || JSON.stringify(body).slice(0, 200)}`, "BIZ_FAILED", body);
    }
  }

  async call(api, params = {}, options = {}) {
    this.requireCreds();
    if (options.protocol === "sync") return this._callSync(api, params, options);
    const token = options.token !== undefined ? options.token : this.accessToken;
    const pathStyle = api.startsWith("/");
    const signed = {
      app_key: this.appKey,
      sign_method: "sha256",
      timestamp: String(Date.now()),
    };
    if (!pathStyle) signed.method = api;
    if (token) signed.access_token = token;
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      signed[key] = stringifyValue(value);
    }
    signed.sign = sign(api, this.appSecret, signed);
    const url = new URL(pathStyle ? this.apiBase + api : this.apiBase);
    for (const [key, value] of Object.entries(signed)) url.searchParams.set(key, value);
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { throw new AlibabaError(`网关返回非 JSON（HTTP ${res.status}）：${text.slice(0, 200)}`, "BAD_JSON"); }
    this._throwIfError(body, res.status);
    return body;
  }

  async _callSync(method, params = {}, options = {}) {
    const token = options.token !== undefined ? options.token : this.accessToken;
    const signed = {
      app_key: this.appKey,
      sign_method: "sha256",
      timestamp: String(Date.now()),
      method,
    };
    if (token) signed.session = token;
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      signed[key] = stringifyValue(value);
    }
    signed.sign = signSync(this.appSecret, signed);
    const url = new URL(this.syncBase);
    for (const [key, value] of Object.entries(signed)) url.searchParams.set(key, value);
    const res = await fetch(url, {
      method: "POST",
      body: options.formData || undefined,
      signal: AbortSignal.timeout(options.timeoutMs || 60000),
    });
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { throw new AlibabaError(`sync 网关返回非 JSON（HTTP ${res.status}）：${text.slice(0, 200)}`, "BAD_JSON"); }
    const envelopeKey = method.replace(/\./g, "_") + "_response";
    if (body && typeof body === "object" && body[envelopeKey]) {
      const inner = body[envelopeKey];
      this._throwIfError({ ...inner, code: body.code === undefined ? "0" : body.code }, res.status);
      return inner;
    }
    this._throwIfError(body, res.status);
    return body;
  }

  async createToken(code) {
    if (!code) throw new AlibabaError("缺少授权 code", "MISSING_CODE");
    const params = { code, simplify: "true", language: "en_US" };
    if (this.redirectUri) params.redirect_uri = this.redirectUri;
    const body = await this.call("/auth/token/create", params, { token: "" });
    return normalizeToken(body);
  }

  async refreshToken(refreshToken) {
    const body = await this.call("/auth/token/refresh", { refresh_token: refreshToken, simplify: "true", language: "en_US" }, { token: "" });
    return normalizeToken(body);
  }

  async productList(params = {}) {
    return this.call("alibaba.icbu.product.list", { language: "en_US", ...params });
  }

  async productGet(productId, language = "en_US") {
    return this.call("alibaba.icbu.product.get", { product_id: String(productId), language });
  }

  async productStatus(productId) {
    const res = await this.productGet(productId);
    const info = res.product || res.product_info || res.data?.product || res.data || res;
    const basic = info.basic_info || info;
    return {
      data: {
        product_id: String(productId),
        status: basic.status || info.status || "",
        audit_status: basic.audit_status || info.audit_status || "",
        raw: res,
      },
    };
  }

  async orderList(params = {}) {
    const query = { role: "seller", ...params };
    return this.call("alibaba.seller.order.list", { param_trade_ecology_order_list_query: JSON.stringify(query) });
  }

  async orderGet(tradeId) {
    return this.call("alibaba.seller.order.get", { e_trade_id: String(tradeId) });
  }

  async categoryGet({ catId = "0", language = "en_US" } = {}) {
    return this.call("alibaba.icbu.category.get.new", { cat_id: String(catId || "0") });
  }

  async categoryAttributes(catId) {
    if (catId === undefined || catId === null || String(catId).trim() === "") throw new AlibabaError("缺少 cat_id", "MISSING_CAT_ID");
    return this.call("alibaba.icbu.category.attribute.get", { cat_id: String(catId) });
  }

  async schemaGet({ catId, language = "en_US", publishType = "default", version = DSH_VERSION } = {}) {
    if (!catId) throw new AlibabaError("缺少 cat_id", "MISSING_CAT_ID");
    const request = { publish_type: publishType, cat_id: String(catId), language, version };
    return this.call("alibaba.icbu.product.schema.get", { param_product_top_publish_request: JSON.stringify(request) });
  }

  async schemaAdd({ catId, xml, language = "en_US", publishType = "default", version = DSH_VERSION, draft = true } = {}) {
    if (!catId) throw new AlibabaError("缺少 cat_id", "MISSING_CAT_ID");
    if (!xml || typeof xml !== "string") throw new AlibabaError("缺少商品 XML", "MISSING_XML");
    const request = { publish_type: publishType, cat_id: String(catId), language, version, xml };
    const method = draft ? "alibaba.icbu.product.schema.add.draft" : "alibaba.icbu.product.schema.add";
    return this.call(method, { param_product_top_publish_request: JSON.stringify(request) });
  }

  async schemaUpdate({ catId, xml, productId, language = "en_US", publishType = "default", version = DSH_VERSION } = {}) {
    if (!catId) throw new AlibabaError("缺少 cat_id", "MISSING_CAT_ID");
    if (!xml) throw new AlibabaError("缺少商品 XML", "MISSING_XML");
    const request = { publish_type: publishType, cat_id: String(catId), language, version, xml };
    if (productId) request.product_id = String(productId);
    return this.call("alibaba.icbu.product.schema.update", { param_product_top_publish_request: JSON.stringify(request) });
  }

  async schemaRenderDraft({ productId, catId, language = "en_US", version = DSH_VERSION } = {}) {
    if (!productId) throw new AlibabaError("缺少 product_id", "MISSING_PRODUCT_ID");
    const request = { product_id: String(productId), cat_id: String(catId || ""), language, version };
    return this.call("alibaba.icbu.product.schema.render.draft", { param_product_top_publish_request: JSON.stringify(request) });
  }

  async uploadImage({ filePath, fileName, contentType } = {}) {
    if (!filePath) throw new AlibabaError("缺少 file_path", "MISSING_FILE");
    if (!fs.existsSync(filePath)) throw new AlibabaError(`图片不存在：${filePath}`, "FILE_NOT_FOUND");
    const buffer = fs.readFileSync(filePath);
    const name = fileName || path.basename(filePath);
    const type = contentType || (/\.[pP][nN][gG]$/.test(name) ? "image/png" : /\.[wW][eE][bB][pP]$/.test(name) ? "image/webp" : "image/jpeg");
    const formData = new FormData();
    formData.append("image_bytes", new Blob([buffer], { type }), name);
    return this.call("alibaba.icbu.photobank.upload", { file_name: name, extra_context: "{}" }, { protocol: "sync", formData });
  }
}

function readSessionFile(workspace) {
  try {
    const file = path.join(workspace, ".openaccio", SESSION_FILE);
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch { return null; }
}

function writeSessionFile(workspace, tokens) {
  try {
    const dir = path.join(workspace, ".openaccio");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, SESSION_FILE), JSON.stringify(tokens, null, 2) + "\n", "utf8");
  } catch { /* ignore */ }
}

module.exports = {
  AlibabaError, AlibabaClient, buildAuthUrl, normalizeToken, isExpiring, stringifyValue,
  sign, signSync, DEFAULT_API_BASE, DEFAULT_SYNC_BASE, DEFAULT_AUTH_BASE, SESSION_FILE,
  readSessionFile, writeSessionFile, VERSION: DSH_VERSION,
};
