/**
 * ICBU itemSchema 工具：解析字段、表单值 → XML、XML → 表单值、草稿差异。
 * 纯 Node/CommonJS，无外部依赖；GUI、工具与测试共用。
 */
"use strict";

function decodeEntities(text) {
  return String(text == null ? "" : text).replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, (m, code) => {
    if (code === "amp") return "&";
    if (code === "lt") return "<";
    if (code === "gt") return ">";
    if (code === "quot") return '"';
    if (code === "apos") return "'";
    if (code[1] === "x" || code[1] === "X") return String.fromCodePoint(parseInt(code.slice(2), 16));
    return String.fromCodePoint(parseInt(code.slice(1), 10));
  });
}
function escText(value) { return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function escAttr(value) { return escText(value).replace(/"/g, "&quot;"); }
function stripNoise(xml) {
  return String(xml || "").replace(/<\?[\s\S]*?\?>/g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<!DOCTYPE[^>]*>/gi, "");
}

function parseXml(xml) {
  const root = { name: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  const source = stripNoise(xml);
  const re = /<([^>]+)>|([^<]+)/g;
  let match;
  while ((match = re.exec(source)) !== null) {
    if (match[2] !== undefined) { stack[stack.length - 1].text += decodeEntities(match[2]); continue; }
    const raw = match[1].trim();
    if (!raw) continue;
    if (raw[0] === "/") {
      const name = raw.slice(1).trim();
      for (let i = stack.length - 1; i > 0; i -= 1) if (stack[i].name === name) { stack.length = i; break; }
      continue;
    }
    const selfClosing = /\/$/.test(raw);
    const body = selfClosing ? raw.slice(0, -1) : raw;
    const head = /^([^\s/>]+)([\s\S]*)$/.exec(body);
    if (!head) continue;
    const attrs = {};
    const attrRe = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    let attr;
    while ((attr = attrRe.exec(head[2])) !== null) {
      const value = attr[2] !== undefined ? attr[2] : attr[3] !== undefined ? attr[3] : attr[4] !== undefined ? attr[4] : "";
      attrs[attr[1]] = decodeEntities(value);
    }
    const node = { name: head[1], attrs, children: [], text: "" };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }
  return root;
}

function parseField(el) {
  const field = {
    id: el.attrs.id || "", name: el.attrs.name || "", type: el.attrs.type || "input",
    required: false, valueType: "", maxLength: null, rules: {}, options: [], children: [],
  };
  const rules = el.children.find((c) => c.name === "rules");
  if (rules) for (const rule of rules.children) {
    if (rule.name !== "rule") continue;
    const name = rule.attrs.name || "";
    const value = rule.attrs.value || "";
    field.rules[name] = value;
    if (name === "requiredRule" && value === "true") field.required = true;
    if (name === "valueTypeRule") field.valueType = value;
    if (name === "maxLengthRule" && /^\d+$/.test(value)) field.maxLength = Number(value);
  }
  const options = el.children.find((c) => c.name === "options");
  if (options) for (const opt of options.children) if (opt.name === "option") field.options.push({ value: opt.attrs.value || "", displayName: opt.attrs.displayName || opt.attrs.value || "" });
  const fields = el.children.find((c) => c.name === "fields");
  if (fields) for (const child of fields.children) if (child.name === "field") field.children.push(parseField(child));
  return field;
}

function parseItemSchema(xml) {
  const root = parseXml(xml);
  const schema = root.children.find((c) => c.name === "itemSchema") || root;
  const fields = [];
  for (const child of schema.children) if (child.name === "field") fields.push(parseField(child));
  return fields;
}

function fieldSummary(field) {
  const out = { id: field.id, name: field.name, type: field.type };
  if (field.required) out.required = true;
  if (field.valueType) out.valueType = field.valueType;
  if (field.maxLength !== null) out.maxLength = field.maxLength;
  if (field.options.length) out.options = field.options;
  if (field.children.length) out.children = field.children.map(fieldSummary);
  if (Object.keys(field.rules).length) out.rules = field.rules;
  return out;
}
function describeSchema(xml) {
  const fields = parseItemSchema(xml);
  const fillable = fields.filter((f) => f.type !== "label");
  return { fieldCount: fields.length, required: fillable.filter((f) => f.required).map((f) => f.id), fields: fillable.map(fieldSummary) };
}

function isAttributed(value) { return value && typeof value === "object" && (Object.prototype.hasOwnProperty.call(value, "__value__") || Object.prototype.hasOwnProperty.call(value, "__attrs__")); }
function scalarText(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
function valueXml(value) {
  if (isAttributed(value)) {
    const attrs = Object.entries(value.__attrs__ || {}).map(([k, v]) => " " + k + "=\"" + escAttr(scalarText(v)) + "\"").join("");
    return "<value" + attrs + ">" + escText(scalarText(value.__value__)) + "</value>";
  }
  return "<value>" + escText(scalarText(value)) + "</value>";
}
function orderedEntries(field, value) {
  const entries = [];
  const seen = new Set();
  if (value && typeof value === "object") {
    for (const child of (field && field.children) || []) if (Object.prototype.hasOwnProperty.call(value, child.id) && value[child.id] !== undefined) { entries.push([child.id, value[child.id]]); seen.add(child.id); }
    for (const [key, val] of Object.entries(value)) if (!seen.has(key) && val !== undefined) entries.push([key, val]);
  }
  return entries;
}
function buildFieldXml(field, id, value) {
  const type = field && field.type ? field.type : "input";
  let out = '<field id="' + escAttr(id) + '" type="' + escAttr(type) + '">';
  if (type === "complex") {
    out += "<complex-value>";
    for (const [childId, childValue] of orderedEntries(field, value || {})) out += buildFieldXml((field.children || []).find((c) => c.id === childId), childId, childValue);
    out += "</complex-value>";
  } else if (type === "multiComplex") {
    for (const item of Array.isArray(value) ? value : value ? [value] : []) {
      out += "<complex-values>";
      for (const [childId, childValue] of orderedEntries(field, item || {})) out += buildFieldXml((field.children || []).find((c) => c.id === childId), childId, childValue);
      out += "</complex-values>";
    }
  } else if (type === "multiCheck" || type === "multiInput") {
    out += "<values>";
    for (const item of Array.isArray(value) ? value : value === undefined || value === null || value === "" ? [] : [value]) out += valueXml(item);
    out += "</values>";
  } else {
    out += valueXml(value);
  }
  out += "</field>";
  return out;
}
function buildValueXml(fields, values) {
  const byId = new Map((fields || []).map((field) => [field.id, field]));
  let xml = "<itemSchema>";
  for (const [id, value] of Object.entries(values || {})) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    if (typeof value === "object" && !Array.isArray(value) && !isAttributed(value) && Object.keys(value).length === 0 && !(byId.get(id) && byId.get(id).type === "complex")) continue;
    xml += buildFieldXml(byId.get(id), id, value);
  }
  xml += "</itemSchema>";
  return xml;
}

function valueNodeToValue(node) {
  const attrs = Object.keys(node.attrs || {}).reduce((acc, key) => { acc[key] = node.attrs[key]; return acc; }, {});
  if (Object.keys(attrs).length) return { __value__: node.text || "", __attrs__: attrs };
  return node.text || "";
}
function nodeValue(node, field) {
  const type = field && field.type ? field.type : node.attrs.type || "input";
  if (type === "label") return undefined;
  if (type === "complex") {
    const holder = node.children.find((c) => c.name === "complex-value");
    const value = {};
    if (holder) for (const child of holder.children) if (child.name === "field") value[child.attrs.id || ""] = nodeValue(child, (field.children || []).find((f) => f.id === child.attrs.id));
    return value;
  }
  if (type === "multiComplex") {
    const items = [];
    for (const holder of node.children.filter((c) => c.name === "complex-values")) {
      const value = {};
      for (const child of holder.children) if (child.name === "field") value[child.attrs.id || ""] = nodeValue(child, (field.children || []).find((f) => f.id === child.attrs.id));
      items.push(value);
    }
    return items;
  }
  if (type === "multiCheck" || type === "multiInput") {
    const holder = node.children.find((c) => c.name === "values");
    return holder ? holder.children.filter((c) => c.name === "value").map(valueNodeToValue) : [];
  }
  const value = node.children.find((c) => c.name === "value");
  return value ? valueNodeToValue(value) : "";
}
function valuesFromXml(xml, fields) {
  const root = parseXml(xml);
  const schema = root.children.find((c) => c.name === "itemSchema") || root;
  const byId = new Map((fields || []).map((field) => [field.id, field]));
  const values = {};
  for (const node of schema.children) if (node.name === "field") {
    const id = node.attrs.id || "";
    const value = nodeValue(node, byId.get(id));
    if (value !== undefined) values[id] = value;
  }
  return values;
}

function xmlLines(xml) { return String(xml || "").replace(/\r/g, "").replace(/>\s*</g, ">\n<").split("\n"); }
function diffXml(oldXml, newXml, limit = 600) {
  const a = xmlLines(oldXml).slice(0, limit);
  const b = xmlLines(newXml).slice(0, limit);
  if (a.length * b.length > 250000) {
    const oldSet = new Map(); for (const line of a) oldSet.set(line, (oldSet.get(line) || 0) + 1);
    const ops = []; for (const line of b) { const n = oldSet.get(line) || 0; if (n > 0) { oldSet.set(line, n - 1); ops.push({ type: "same", text: line }); } else ops.push({ type: "added", text: line }); }
    return { changed: ops.some((op) => op.type !== "same"), ops, truncated: true };
  }
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) for (let j = b.length - 1; j >= 0; j -= 1) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = []; let i = 0; let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { ops.push({ type: "same", text: a[i] }); i += 1; j += 1; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ type: "removed", text: a[i] }); i += 1; }
    else { ops.push({ type: "added", text: b[j] }); j += 1; }
  }
  while (i < a.length) { ops.push({ type: "removed", text: a[i] }); i += 1; }
  while (j < b.length) { ops.push({ type: "added", text: b[j] }); j += 1; }
  return { changed: ops.some((op) => op.type !== "same"), ops, truncated: false, added: ops.filter((op) => op.type === "added").length, removed: ops.filter((op) => op.type === "removed").length };
}

module.exports = { parseXml, parseItemSchema, describeSchema, buildValueXml, valuesFromXml, diffXml, fieldSummary };
