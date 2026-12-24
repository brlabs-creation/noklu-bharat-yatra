// node --test src/components/dares/dare-rules.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { graphemes, langOf, phoneError, toLine } from "./dare-rules.ts";

test("counts letters the way a person does", () => {
  assert.equal(graphemes("हिंदी").length, 2);
  assert.equal(graphemes("👨‍👩‍👧 ok").length, 4);
});

test("keeps a dare to one line within the limit, and never cuts a letter in half", () => {
  assert.equal(toLine("  chai \r\n\n and jelly", 80), "chai and jelly");
  assert.equal(toLine("abc", 2), "ab");
  assert.equal(toLine("👨‍👩‍👧👨‍👩‍👧", 1), "👨‍👩‍👧");
});

test("spots Hindi", () => {
  assert.equal(langOf("chai पर चर्चा"), "hi");
  assert.equal(langOf("chai"), undefined);
});

test("phone numbers", () => {
  for (const ok of ["9876543210", "+91 98765 43210", "098765-43210"]) assert.equal(phoneError(ok), undefined);
  assert.match(phoneError("98765"), /has 5/);
  assert.match(phoneError("1234567890"), /start with/);
  assert.match(phoneError(""), /Type/);
});
