import assert from "node:assert/strict";
import test from "node:test";
import { slugify } from "./slug.js";

test("slugify normalizes text, punctuation, and diacritics", () => {
  assert.equal(slugify("  Café & Culture: 2026!  "), "cafe-culture-2026");
});

test("slugify returns an empty slug when no usable characters remain", () => {
  assert.equal(slugify("💫 — !!!"), "");
});
