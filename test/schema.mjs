import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const schema = require("../lib/schema.cjs");

const xml = [
  '<itemSchema>',
  '  <field id="productTitle" name="Product name" type="input"><rules><rule name="requiredRule" value="true"/><rule name="maxLengthRule" value="128"/></rules></field>',
  '  <field id="tags" name="Tags" type="multiCheck"><options><option displayName="A" value="a"/><option displayName="B" value="b"/></options></field>',
  '  <field id="icbuCatProp" name="Product feature" type="complex"><fields>',
  '    <field id="p-1" name="Power" type="singleCheck"><rules><rule name="requiredRule" value="true"/></rules><options><option displayName="Electricity" value="1"/><option displayName="Manual" value="2"/></options></field>',
  '    <field id="p-2" name="Size" type="input"/>',
  '  </fields></field>',
  '  <field id="ladderPrice" name="Price" type="multiComplex"><fields>',
  '    <field id="quantity" name="MOQ" type="input"><rules><rule name="requiredRule" value="true"/></rules></field>',
  '    <field id="price" name="Price" type="input"><rules><rule name="requiredRule" value="true"/></rules></field>',
  '  </fields></field>',
  '  <field id="scImages" name="Product images" type="complex"><fields><field id="scImages_0" name="Product images" type="input"><rules><rule name="valueTypeRule" value="url"/></rules></field></fields></field>',
  '</itemSchema>',
].join("\n");
const fields = schema.parseItemSchema(xml);
assert.equal(fields.length, 5);
assert.equal(fields.find((f) => f.id === "productTitle").required, true);
const desc = schema.describeSchema(xml);
assert.equal(desc.fieldCount, 5);
assert.ok(desc.required.includes("productTitle"));
const values = {
  productTitle: "Demo & <Test>",
  tags: ["a", "b"],
  icbuCatProp: { "p-1": "1", "p-2": "L" },
  ladderPrice: [{ quantity: 10, price: "9.5" }, { quantity: 100, price: "8.5" }],
  scImages: { scImages_0: { __value__: "https://img.example/a.png", __attrs__: { fileId: "f1" } } },
};
const built = schema.buildValueXml(fields, values);
assert.ok(built.includes('<value>Demo &amp; &lt;Test&gt;</value>'));
assert.ok(built.includes('<complex-values>'));
assert.ok(built.includes('fileId="f1"'));
assert.ok(built.includes('<values><value>a</value><value>b</value></values>'));
const parsed = schema.valuesFromXml(built, fields);
assert.equal(parsed.productTitle, "Demo & <Test>");
assert.deepEqual(parsed.tags, ["a", "b"]);
assert.equal(parsed.ladderPrice.length, 2);
assert.equal(parsed.ladderPrice[1].quantity, "100");
assert.equal(parsed.scImages.scImages_0.__attrs__.fileId, "f1");
const rebuilt = schema.buildValueXml(fields, parsed);
assert.equal(rebuilt, built);
const diff = schema.diffXml(built, built.replace("Demo", "Demo2"));
assert.equal(diff.changed, true);
assert.ok(diff.ops.some((op) => op.type === "added"));
assert.ok(diff.ops.some((op) => op.type === "removed"));
assert.equal(schema.diffXml(built, rebuilt).changed, false);
console.log("schema tests passed");
