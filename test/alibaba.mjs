import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import alibabaModule from "../lib/alibaba.cjs";
import { createStore } from "../lib/store.js";
import { createTools } from "../lib/tools.js";

const { AlibabaClient, buildAuthUrl, isExpiring } = alibabaModule;
const SECRET = "test-secret";

function signRest(api, params) {
  const base = api + Object.keys(params).sort().map((k) => k + params[k]).join("");
  return crypto.createHmac("sha256", SECRET).update(base).digest("hex").toUpperCase();
}
function signSync(params) {
  const base = Object.keys(params).sort().map((k) => k + params[k]).join("");
  return crypto.createHmac("sha256", SECRET).update(base).digest("hex").toUpperCase();
}

function json(res, body, status = 200) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const params = Object.fromEntries(url.searchParams.entries());
  const withoutSign = { ...params };
  delete withoutSign.sign;
  if (url.pathname === "/sync") {
    const expected = signSync(withoutSign);
    if (params.sign !== expected) return json(res, { code: "InvalidSignature", message: "bad sign" }, 400);
    if (params.method === "alibaba.icbu.photobank.upload") {
      if (!params.file_name) return json(res, { error_response: { code: "MissingParameter", msg: "file_name required" } });
      return json(res, { alibaba_icbu_photobank_upload_response: { file_name: params.file_name, file_id: "img-1", photobank_url: "https://img.example/1.jpg" } });
    }
    return json(res, { code: "404", message: "unknown sync method" }, 404);
  }
  const api = url.pathname === "/rest" ? params.method : url.pathname.startsWith("/rest/") ? url.pathname.slice(5) : url.pathname;
  const expected = signRest(api, withoutSign);
  if (params.sign !== expected) return json(res, { error_response: { code: "InvalidSignature", msg: "bad sign" } }, 400);
  if (params.app_key !== "app-key") return json(res, { error_response: { code: "InvalidAppKey", msg: "bad app" } }, 400);
  if (api === "/auth/token/create") {
    if (params.code !== "good-code") return json(res, { error_response: { code: "InvalidCode", msg: "bad code" } });
    if (params.redirect_uri !== "https://www.alibaba.com") return json(res, { error_response: { code: "MissingParameter", msg: "redirect_uri required" } });
    return json(res, { access_token: "access-1", refresh_token: "refresh-1", expires_in: 3600, refresh_expires_in: 86400, account: "test-account", user_info: { seller_id: "seller-1", loginId: "tester" } });
  }
  if (api === "/auth/token/refresh") {
    if (params.refresh_token !== "refresh-1") return json(res, { error_response: { code: "InvalidRefresh", msg: "bad refresh" } });
    return json(res, { access_token: "access-2", refresh_token: "refresh-2", expires_in: 3600, refresh_expires_in: 86400, account: "test-account", user_info: { seller_id: "seller-1", loginId: "tester" } });
  }
  if (params.access_token !== "access-1" && params.access_token !== "access-2") return json(res, { error_response: { code: "InvalidAccessToken", msg: "no token" } }, 401);
  if (api === "alibaba.icbu.product.list") {
    return json(res, { total_item: 2, current_page: 1, page_size: 20, products: [{ id: 1001, product_id: "P-1001", subject: "Product A", status: "approved", category_id: "55", gmt_modified: "2026-12-01" }, { id: 1002, product_id: "P-1002", subject: "Product B", status: "draft", category_id: "55" }] });
  }
  if (api === "alibaba.icbu.product.get") return json(res, { product: { product_id: params.product_id, subject: "Product A", status: "approved", audit_status: "passed" } });

  if (api === "alibaba.seller.order.list") {
    let query = {}; try { query = JSON.parse(params.param_trade_ecology_order_list_query || "{}"); } catch {}
    if (query.role !== "seller") return json(res, { error_response: { code: "MissingParameter", msg: "role required" } });
    return json(res, { result: { success: true, value: { total_count: 1, order_list: [{ trade_id: "T1", trade_status: "wait_seller_send", create_date: { timestamp: 1798687335000, format_date: "2026-12-30" } }] } } });
  }
  if (api === "alibaba.seller.order.get") { if (!params.e_trade_id) return json(res, { error_response: { code: "MissingParameter", msg: "e_trade_id required" } }); return json(res, { result: { success: true, value: { trade_id: params.e_trade_id, trade_status: "wait_seller_send" } } }); }
  if (api === "alibaba.icbu.category.get.new") return json(res, { category: { category_id: params.cat_id || 0, name: "Bottles", level: 1, leaf_category: true, child_ids: [] } });
  if (api === "alibaba.icbu.category.attribute.get") return json(res, { data: { attributes: [{ id: "1", name: "Material", required: true }] } });
  if (api === "alibaba.icbu.product.schema.get") return json(res, { data: "<itemSchema><field name=\"title\"/></itemSchema>" });
  if (api === "alibaba.icbu.product.schema.add.draft") return json(res, { product_id: "P-DRAFT-1", biz_success: true });
  if (api === "alibaba.icbu.product.schema.add") return json(res, { product_id: "P-LIVE-1", biz_success: true });
  return json(res, { error_response: { code: "NotFound", msg: "unknown " + api } }, 404);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const apiBase = `http://127.0.0.1:${port}/rest`;
const syncBase = `http://127.0.0.1:${port}/sync`;

// ---- OAuth URL / 客户端
{
  const url = buildAuthUrl({ appKey: "app-key", redirectUri: "http://127.0.0.1:4317/oauth/alibaba/callback", state: "xyz" });
  assert.ok(url.includes("response_type=code"));
  assert.ok(url.includes("client_id=app-key"));
  assert.ok(url.includes("state=xyz"));
  assert.ok(!url.includes("sp="));
  assert.ok(url.includes("force_auth=true"));
  assert.ok(isExpiring({ accessToken: "x", expiresAt: Date.now() + 10000 }));
  assert.equal(isExpiring({ accessToken: "x", expiresAt: Date.now() + 3600000 }), false);
}

const client = new AlibabaClient({ appKey: "app-key", appSecret: SECRET, redirectUri: "https://www.alibaba.com", apiBase, syncBase });
const tokens = await client.createToken("good-code");
assert.equal(tokens.accessToken, "access-1");
assert.equal(tokens.refreshToken, "refresh-1");
assert.equal(tokens.account, "test-account");
assert.equal(tokens.sellerId, "seller-1");
const refreshed = await client.refreshToken("refresh-1");
assert.equal(refreshed.accessToken, "access-2");
const authed = new AlibabaClient({ appKey: "app-key", appSecret: SECRET, accessToken: "access-1", redirectUri: "https://www.alibaba.com", apiBase, syncBase });
const list = await authed.productList({ current_page: "1", page_size: "20" });
assert.equal(list.total_item, 2);
assert.equal((await authed.productGet("1001")).product.subject, "Product A");
assert.equal((await authed.productStatus("1001")).data.status, "approved");
assert.equal((await authed.orderList({ page_size: "20" })).result.value.order_list[0].trade_id, "T1");
assert.equal((await authed.orderGet("T1")).result.value.trade_id, "T1");
assert.equal((await authed.categoryGet()).category.name, "Bottles");
assert.ok((await authed.schemaGet({ catId: "55" })).data.includes("itemSchema"));
assert.equal((await authed.schemaAdd({ catId: "55", xml: "<itemSchema/>", draft: true })).product_id, "P-DRAFT-1");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "alibaba-file-"));
const imagePath = path.join(tmp, "a.png");
fs.writeFileSync(imagePath, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
const image = await authed.uploadImage({ filePath: imagePath });
assert.equal(image.photobank_url, "https://img.example/1.jpg");

// ---- Agent 工具（配置环境变量）
const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "alibaba-ws-"));
process.env.OPENACCIO_ALIBABA_APP_KEY = "app-key";
process.env.OPENACCIO_ALIBABA_APP_SECRET = SECRET;
process.env.OPENACCIO_ALIBABA_ACCESS_TOKEN = "access-1";
process.env.OPENACCIO_ALIBABA_REFRESH_TOKEN = "refresh-1";
process.env.OPENACCIO_ALIBABA_EXPIRES_AT = String(Date.now() + 3600000);
process.env.OPENACCIO_ALIBABA_API_BASE = apiBase;
process.env.OPENACCIO_ALIBABA_SYNC_BASE = syncBase;
process.env.OPENACCIO_WORKSPACE = workspace;
const store = createStore({ dir: path.join(workspace, ".openaccio") });
store.ensure();
const tools = new Map(createTools(store).map((tool) => [tool.name, tool]));
const call = (name, args) => tools.get(name).execute(args ?? {}, { signal: new AbortController().signal });
assert.equal(call("alibaba_status").configured, true);
assert.equal(call("alibaba_status").authorized, true);
const productList = await call("alibaba_product_list", { page_size: 10 });
assert.equal(productList.total, 2);
assert.equal(productList.products[0].id, 1001);
const orders = await call("alibaba_order_list", { page_size: 10 });
assert.equal(orders.orders[0].tradeId, "T1");
const cats = await call("alibaba_category_get", { cat_id: "0" });
assert.equal(cats.categories[0].name, "Bottles");
const attrs = await call("alibaba_category_attributes", { cat_id: "55" });
assert.equal(attrs.attributes[0].name, "Material");
const schema = await call("alibaba_schema_get", { cat_id: "55" });
assert.ok(schema.schema.includes("itemSchema"));
const draft = await call("alibaba_publish_product", { cat_id: "55", xml: "<itemSchema/>" });
assert.equal(draft.productId, "P-DRAFT-1");
assert.equal(draft.draft, true);
await assert.rejects(async () => call("alibaba_publish_product", { cat_id: "55", xml: "<itemSchema/>", draft: false }));
const live = await call("alibaba_publish_product", { cat_id: "55", xml: "<itemSchema/>", draft: false, confirm: true, confirmation_text: "PUBLISH" });
assert.equal(live.productId, "P-LIVE-1");
fs.copyFileSync(imagePath, path.join(workspace, "photo.png"));
const uploaded = await call("alibaba_upload_image", { file_path: "photo.png" });
assert.equal(uploaded.image.url, "https://img.example/1.jpg");
const audit = call("alibaba_audit_log", { limit: 20 });
assert.ok(audit.entries.length >= 3);
assert.ok(audit.entries.some((entry) => entry.action === "alibaba.schema.add"));

server.close();
console.log("alibaba tests passed");
