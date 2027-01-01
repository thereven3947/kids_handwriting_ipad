const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../tasklist.js");
const V = require("../vocabulary.js");
const C = require("../chinese.js");

const isKnown = (language, word) =>
  (language === "en" ? V.words : C.entries("word", language)).some((entry) => entry.word === word);

function listOf(mode, ...items) {
  return T.clean({ mode, items: items.map(([language, word, done]) => ({ language, word, done })) }, isKnown);
}

test("saved data keeps checkmarks but drops unknown, repeated and malformed words", () => {
  const list = T.clean({
    mode: "write",
    items: [
      { language: "en", word: "cat", done: true },
      { language: "en", word: "cat" },
      { language: "en", word: "<img>" },
      { language: "fr", word: "chat" },
      null,
      { language: "zh-Hant", word: "山水" },
    ],
  }, isKnown);
  assert.deepEqual(list, {
    mode: "write",
    items: [
      { language: "en", word: "cat", done: true },
      { language: "zh-Hant", word: "山水", done: false },
    ],
  });
  for (const broken of [null, {}, { mode: "x", items: "cat" }]) assert.deepEqual(T.clean(broken, isKnown), T.empty());
});

test("a word is checked only when practiced the way the list asks", () => {
  const list = listOf("write", ["en", "cat"], ["en", "dog"]);
  assert.equal(T.markDone(list, "en", "cat", "trace"), false);
  assert.equal(T.markDone(list, "en", "sun", "write"), false);
  assert.equal(T.markDone(list, "en", "cat", "write"), true);
  assert.equal(T.markDone(list, "en", "cat", "write"), false, "already done");
  assert.equal(T.markDone(list, "en", "dog", "both"), true);
  assert.deepEqual(T.progress(list), { done: 2, total: 2, complete: true });
});

test("the next open word wraps around and skips finished words", () => {
  const list = listOf("trace", ["en", "cat"], ["en", "dog", true], ["zh-Hans", "山水"]);
  assert.equal(T.nextOpen(list, "en", "cat").word, "山水");
  assert.equal(T.nextOpen(list, "zh-Hans", "山水").word, "cat");
  T.markDone(list, "en", "cat", "trace");
  T.markDone(list, "zh-Hans", "山水", "trace");
  assert.equal(T.nextOpen(list, "en", "cat"), null);
  assert.equal(T.progress(T.empty()).complete, false);
});

test("a shared link restores the words without checkmarks", () => {
  const list = listOf("both", ["en", "I", true], ["en", "cat"], ["zh-Hant", "門口"], ["zh-Hans", "门口"]);
  const link = `https://example.com/app/?zone=1#${T.encode(list)}`;
  const restored = T.decode(`  ${link}\n`, isKnown);
  assert.ok(T.sameTask(restored, list));
  assert.ok(restored.items.every((item) => !item.done));
  for (const bad of ["", "https://example.com/", "#list=write", "#list=nope&en=cat", "#list=write&en=zzz"]) {
    assert.equal(T.decode(bad, isKnown), null, bad);
  }
});

test("a category adds its missing words, then removes only its own", () => {
  const list = listOf("write", ["en", "cat", true], ["en", "sun"], ["zh-Hant", "山水"]);
  const words = ["cat", "dog", "bee"];
  assert.equal(T.toggleGroup(list, "en", words), 0);
  assert.deepEqual(T.countOf(list, "en", words), { listed: 3, done: 1 });
  assert.equal(T.toggleGroup(list, "en", words), 0);
  assert.deepEqual(list.items.map((item) => item.word), ["sun", "山水"]);
});

test("a category that only partly fits can be undone", () => {
  const list = T.empty("trace");
  const words = V.words.map((entry) => entry.word);
  T.toggleGroup(list, "en", words.slice(0, T.MAX_ITEMS - 2));
  const tooMany = words.slice(T.MAX_ITEMS, T.MAX_ITEMS + 5);
  assert.equal(T.toggleGroup(list, "en", tooMany), 3);
  assert.equal(T.toggleGroup(list, "en", words.slice(-4)), 4, "no room at all");
  assert.equal(T.toggleGroup(list, "en", tooMany), 0);
  assert.equal(list.items.length, T.MAX_ITEMS - 2);
});

test("a full list refuses more words but still lets one be removed", () => {
  const list = T.empty("trace");
  const words = V.words.slice(0, T.MAX_ITEMS + 1).map((entry) => entry.word);
  words.slice(0, T.MAX_ITEMS).forEach((word) => assert.ok(T.toggle(list, "en", word)));
  assert.equal(T.toggle(list, "en", words[T.MAX_ITEMS]), false);
  assert.ok(T.toggle(list, "en", words[0]));
  assert.equal(list.items.length, T.MAX_ITEMS - 1);
});
