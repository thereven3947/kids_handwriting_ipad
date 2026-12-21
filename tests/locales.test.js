const test = require("node:test");
const assert = require("node:assert/strict");
const locales = require("../locales.js");
const chinese = require("../chinese.js");

test("Chinese interface translations cover every English interface key", () => {
  for (const language of ["zh-Hant", "zh-Hans"]) {
    for (const key of Object.keys(locales.locales.en)) {
      assert.ok(locales.locales[language][key], `${language}: missing ${key}`);
      assert.match(locales.text(language, key), /[\u3400-\u9fff]/, `${language}: ${key} needs Chinese text`);
    }
    assert.ok(locales.text(language, "successWord", { word: "日月" }).includes("日月"));
  }
});

test("Chinese sun and moon word picture shows both objects", () => {
  for (const language of ["zh-Hant", "zh-Hans"]) {
    const entry = chinese.entries("word", language).find((word) => word.word === "日月");
    assert.ok(entry.picture.includes("☀"));
    assert.ok(entry.picture.includes("🌙"));
    assert.equal(entry.sentence, "sun and moon");
  }
});