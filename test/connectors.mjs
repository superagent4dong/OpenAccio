import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { ShopifyClient } = require("../lib/shopify.cjs");
const { WooClient } = require("../lib/woocommerce.cjs");
const calls = [];
const server = http.createServer(async (req, res) => {
  let raw = ""; for await (const chunk of req) raw += chunk;
  calls.push({ method: req.method, url: req.url, headers: req.headers, body: raw ? JSON.parse(raw) : null });
  const send = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
  if (req.headers["x-shopify-access-token"] === "sh-token") {
    if (req.url.includes("/shop.json")) return send(200, { shop: { name: "Demo Shop", myshopify_domain: "demo.myshopify.com", currency: "USD" } });
    if (req.url.includes("/products.json") && req.method === "GET") return send(200, { products: [{ id: 1, title: "Mug", status: "active", variants: [{ price: "9.90" }] }] });
    if (req.url.includes("/products.json") && req.method === "POST") return send(200, { product: { id: 2, title: raw ? JSON.parse(raw).product.title : "", status: "draft" } });
    if (req.url.includes("/orders.json")) return send(200, { orders: [{ id: 3, name: "#1001", financial_status: "paid", total_price: "19.80", created_at: "2027-01-01T00:00:00Z" }] });
    return send(404, { errors: "not found" });
  }
  if (req.headers.authorization === "Basic " + Buffer.from("ck:cs").toString("base64")) {
    if (req.url.includes("/products") && req.method === "GET") return send(200, [{ id: 10, name: "Woo Mug", status: "publish", price: "8.50" }]);
    if (req.url.includes("/orders") && req.method === "GET") return send(200, [{ id: 11, number: "11", status: "processing", total: "17.00" }]);
    if (req.url.includes("/products") && req.method === "POST") return send(200, { id: 12, name: "Woo Draft", status: "draft" });
    return send(404, { message: "not found" });
  }
  send(401, { errors: "unauthorized" });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;
{
  const client = new ShopifyClient({ shopDomain: "demo.myshopify.com", accessToken: "sh-token", apiVersion: "2024-10", baseUrl: base });
  const shop = await client.shop();
  assert.equal(shop.name, "Demo Shop");
  assert.ok(calls[0].url.startsWith("/admin/api/2024-10/shop.json"));
  assert.equal(calls[0].headers["x-shopify-access-token"], "sh-token");
  const products = await client.products({ limit: 5 });
  assert.equal(products[0].title, "Mug");
  assert.ok(calls[1].url.includes("limit=5"));
  const orders = await client.orders({ limit: 5 });
  assert.equal(orders[0].name, "#1001");
  const draft = await client.createDraftProduct({ title: "Draft Mug", price: "4.50" });
  assert.equal(draft.status, "draft");
  const post = calls.find((c) => c.method === "POST" && c.url.includes("/products.json"));
  assert.equal(post.body.product.status, "draft");
  assert.equal(post.body.product.title, "Draft Mug");
  assert.equal(post.body.product.variants[0].price, "4.50");
  await assert.rejects(() => new ShopifyClient({ shopDomain: "x", accessToken: "" }).shop(), /access token/);
  await assert.rejects(() => new ShopifyClient({ shopDomain: "x", accessToken: "bad", baseUrl: base }).shop(), (e) => e.code === "HTTP_401");
  await assert.rejects(() => client.createDraftProduct({ title: " " }), /标题/);
}
{
  const woo = new WooClient({ baseUrl: base, consumerKey: "ck", consumerSecret: "cs" });
  const products = await woo.products({ limit: 5 });
  assert.equal(products[0].name, "Woo Mug");
  const orders = await woo.orders({ limit: 5 });
  assert.equal(orders[0].total, "17.00");
  const draft = await woo.createDraftProduct({ title: "Woo Draft", price: "3.20" });
  assert.equal(draft.status, "draft");
  const post = calls.find((c) => c.method === "POST" && c.url.includes("/wp-json/wc/v3/products"));
  assert.equal(post.body.name, "Woo Draft");
  assert.equal(post.body.status, "draft");
  assert.equal(post.body.regular_price, "3.20");
  await assert.rejects(() => new WooClient({ baseUrl: base, consumerKey: "", consumerSecret: "" }).products(), /consumer key/);
}
server.close();
console.log("connector tests passed");
