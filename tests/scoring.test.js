// Run with: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../guides.js");
const S = require("../scoring.js");
const V = require("../vocabulary.js");
const C = require("../chinese.js");
const { scribble } = require("./simulate.js");

const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const LOWER = UPPER.map((c) => c.toLowerCase());
const ALL = [...UPPER, ...LOWER];

const PROFILES = {
  neat: { wobble: 0.04, drift: 0.04, scale: 1.03, rotate: 2 },
  kid: { wobble: 0.06, drift: 0.07, scale: 1.08, rotate: 4, trim: 0.06, shuffle: true },
  messy: { wobble: 0.09, drift: 0.1, scale: 0.9, rotate: -6, trim: 0.1, reverse: true, stray: true },
};

// Near look-alikes that a lenient judge may confuse (drawn letter -> target box).
const LOOKALIKES = new Set(["c<-s", "g<-s", "o<-e", "G<-O", "Q<-O", "m<-n", "u<-a"]);

function wrongLetterPasses(kind) {
  const accepted = [];
  for (const ch of ALL) {
    const layout = single(kind, ch);
    const pool = ch === ch.toUpperCase() ? UPPER : LOWER;
    for (const other of pool) {
      if (other === ch) continue;
      for (const [seed, wobble] of [[11, 0.03], [7, 0.06]]) {
        const opts = { wobble, center: centerOf(layout.cells[0]), scale: kind === "write" ? 0.8 : 1 };
        const strokes = scribble(single(kind, other).cells[0].strokes, layout.unit, opts, seed);
        if (judgeOne(layout, strokes).state === "pass") accepted.push(`${ch}<-${other}`);
      }
    }
  }
  return [...new Set(accepted)];
}

const single = (kind, ch) => G.computeSheetLayout(800, 420, [{ kind, chars: [ch] }]);
const judgeOne = (layout, strokes) => S.judgeSheet(strokes, layout).cells[layout.cells[0].id];
const centerOf = (cell) => {
  const b = G.boundsOf(cell.strokes.flat());
  return { x: (cell.x0 + cell.x1) / 2, y: (b.minY + b.maxY) / 2 };
};

function passRate(kind, profile, extra = {}) {
  const failures = [];
  ALL.forEach((ch, i) => {
    const layout = single(kind, ch);
    const cell = layout.cells[0];
    const opts = kind === "write" ? { ...profile, scale: (profile.scale || 1) * 0.75, center: centerOf(cell), ...extra } : { ...profile, ...extra };
    const result = judgeOne(layout, scribble(cell.strokes, layout.unit, opts, 97 + i * 13));
    if (result.state !== "pass") failures.push(`${ch}(${result.reason})`);
  });
  return { rate: 1 - failures.length / ALL.length, failures };
}

test("tracing: neat and typical child tracing passes for every letter", () => {
  for (const name of ["neat", "kid"]) {
    const { failures } = passRate("trace", PROFILES[name]);
    assert.deepEqual(failures, [], `${name} tracing failed for ${failures.join(", ")}`);
  }
});

test("tracing: messy tracing (wobble, stray mark, unfinished ends) mostly passes", () => {
  const { rate, failures } = passRate("trace", PROFILES.messy);
  assert.ok(rate >= 0.9, `only ${(rate * 100).toFixed(0)}% passed: ${failures.join(", ")}`);
});

test("tracing: ink drifting inside the judging zone passes, far outside fails", () => {
  for (const ch of ["A", "g", "M", "s"]) {
    const layout = single("trace", ch);
    const cell = layout.cells[0];
    const near = judgeOne(layout, scribble(cell.strokes, layout.unit, { drift: 0.1, wobble: 0.03 }, 5));
    assert.equal(near.state, "pass", `${ch} with a small drift`);
    const far = judgeOne(layout, scribble(cell.strokes, layout.unit, { drift: 0.45, wobble: 0.03 }, 5));
    assert.equal(far.state, "retry", `${ch} drawn far from the track`);
  }
});

test("tracing: about half the ink inside the zone is enough when the shape is right", () => {
  const layout = single("trace", "O");
  const cell = layout.cells[0];
  const result = judgeOne(layout, scribble(cell.strokes, layout.unit, { scale: 1.32, wobble: 0.02 }, 3));
  assert.ok(result.metrics.inZone < 0.85, `expected a loose trace, got ${result.metrics.inZone}`);
  assert.equal(result.state, "pass", JSON.stringify(result.metrics));
});

test("tracing: only part of the letter is not enough", () => {
  for (const ch of ["E", "M", "k"]) {
    const layout = single("trace", ch);
    const cell = layout.cells[0];
    const result = judgeOne(layout, scribble(cell.strokes.slice(0, 1), layout.unit, { wobble: 0.02 }, 2));
    assert.equal(result.state, "retry", `${ch} with only stroke 1`);
  }
});

test("tracing: a different letter over the track is rejected", () => {
  const accepted = wrongLetterPasses("trace");
  assert.deepEqual(accepted.filter((pair) => !LOOKALIKES.has(pair)), []);
  assert.ok(accepted.length <= 4, `too many look-alikes accepted: ${accepted.join(", ")}`);
});

test("writing: letters written smaller, shifted or tilted in the box pass", () => {
  for (const name of ["neat", "kid"]) {
    const { rate, failures } = passRate("write", PROFILES[name]);
    assert.ok(rate >= 0.96, `${name} writing: ${(rate * 100).toFixed(0)}% passed, failed ${failures.join(", ")}`);
  }
  const { rate, failures } = passRate("write", PROFILES.messy, { aspect: 1.15 });
  assert.ok(rate >= 0.85, `messy writing: ${(rate * 100).toFixed(0)}% passed, failed ${failures.join(", ")}`);
});

test("writing: a different letter is rejected", () => {
  const accepted = wrongLetterPasses("write");
  assert.deepEqual(accepted.filter((pair) => !LOOKALIKES.has(pair)), []);
  assert.ok(accepted.length <= 6, `too many look-alikes accepted: ${accepted.join(", ")}`);
});

test("writing: a tiny letter or a scribble is rejected", () => {
  const layout = single("write", "B");
  const cell = layout.cells[0];
  const tiny = judgeOne(layout, scribble(cell.strokes, layout.unit, { scale: 0.15, center: centerOf(cell) }, 1));
  assert.equal(tiny.state, "retry");
  assert.equal(tiny.reason, "too-small");
  const c = centerOf(cell);
  const zigzag = [[0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: c.x - 60 + k * 17, y: c.y + (k % 2 ? 50 : -50) }))];
  assert.equal(judgeOne(layout, zigzag).state, "retry");
});

test("writing: a B-like drawing in the A box is rejected", () => {
  const layout = G.computeSheetLayout(719, 300, [{ kind: "trace", chars: ["A", "a"] }, { kind: "write", chars: ["A", "a"] }]);
  const cell = layout.rows[1].cells[0];
  const scale = layout.unit / 79;
  const raw = [
    [[306, 364], [306, 385], [306, 413]],
    [[315, 342], [322, 338], [332, 339], [336, 344], [336, 352], [330, 359], [313, 371], [312, 374], [332, 374], [347, 376], [356, 379], [356, 388], [345, 398], [329, 405]],
  ];
  const ink = raw.map((stroke) => stroke.map(([x, y]) => ({
    x: cell.x0 + (x - 260) * scale,
    y: layout.rows[1].lines.top + (y - 336) * scale,
  })));
  assert.equal(S.judgeSheet(ink, layout).cells[cell.id].state, "retry");
});

test("words: every cell is judged on its own", () => {
  const chars = "cat".split("");
  const layout = G.computeSheetLayout(900, 600, [{ kind: "trace", chars }, { kind: "write", chars }], "word");
  const traceRow = layout.rows[0].cells;
  const writeRow = layout.rows[1].cells;
  const ink = [
    ...traceRow.flatMap((cell, i) => scribble(cell.strokes, layout.unit, PROFILES.kid, 20 + i)),
    ...writeRow.flatMap((cell, i) => scribble(cell.strokes, layout.unit, { ...PROFILES.kid, scale: 0.8, center: centerOf(cell) }, 40 + i)),
  ];
  const all = S.judgeSheet(ink, layout);
  assert.ok(all.attempted && all.passed, JSON.stringify(all.cells));
  assert.ok(all.stars >= 1 && all.stars <= 3);

  // Leave the last write box empty: not attempted yet, other cells still pass.
  const withoutLast = ink.filter((s) => S.assignStrokes([s], layout)[writeRow[2].id].length === 0);
  const partial = S.judgeSheet(withoutLast, layout);
  assert.equal(partial.attempted, false);
  assert.equal(partial.cells[writeRow[2].id].state, "empty");
  assert.equal(partial.cells[traceRow[0].id].state, "pass");

  // Write "o" in the "t" box: only that box needs another try.
  const wrongT = scribble(single("write", "o").cells[0].strokes, layout.unit, { scale: 0.6, center: centerOf(writeRow[2]) }, 9);
  const mixed = S.judgeSheet([...withoutLast, ...wrongT], layout);
  assert.equal(mixed.passed, false);
  assert.equal(mixed.cells[writeRow[2].id].state, "retry");
  assert.equal(mixed.cells[writeRow[0].id].state, "pass");
});

test("Chinese: every bundled character has a usable guide and can be judged", async () => {
  const path = require("node:path");
  const originalFetch = global.fetch;
  global.fetch = async (url) => ({
    ok: true,
    json: async () => require(path.join(__dirname, "..", url)),
  });
  try {
    await C.loadGuides(G.glyphs);
  } finally {
    global.fetch = originalFetch;
  }
  const chars = new Set(["zh-Hant", "zh-Hans"].flatMap((language) =>
    C.entries("letter", language).map((entry) => entry.word)
  ));
  assert.equal(C.guideCodes().length, chars.size);
  assert.ok(chars.size >= 60, `expected expanded Chinese character guides, got ${chars.size}`);
  for (const language of ["zh-Hant", "zh-Hans"]) {
    const words = C.entries("word", language);
    const categoryIds = new Set(C.wordCategories(language).map((category) => category.id));
    const seen = new Set();
    assert.ok(words.length >= 40, `${language} needs more beginner words`);
    for (const entry of words) {
      assert.ok(entry.picture && entry.sentence, `${language}: ${entry.word} needs a picture and explanation`);
      assert.ok(categoryIds.has(entry.category), `${language}: ${entry.word} needs a category`);
      assert.ok(!seen.has(entry.word), `${language}: duplicate ${entry.word}`);
      seen.add(entry.word);
      for (const char of entry.word) assert.ok(chars.has(char), `missing guide for ${char}`);
    }
    const required = language === "zh-Hant"
      ? ["爸媽", "老師", "學校", "朋友", "你好", "謝謝", "再見", "太陽"]
      : ["爸妈", "老师", "学校", "朋友", "你好", "谢谢", "再见", "太阳"];
    for (const word of required) assert.ok(seen.has(word), `${language}: missing ${word}`);
  }
  for (const char of chars) {
    assert.ok(G.glyphs[char].length, `missing strokes for ${char}`);
    for (const kind of ["trace", "write"]) {
      const layout = single(kind, char);
      assert.equal(judgeOne(layout, layout.cells[0].strokes).state, "pass", `${kind}: ${char}`);
      if (kind === "write") {
        const cell = layout.cells[0];
        const childInk = scribble(cell.strokes, layout.unit, { wobble: 0.025, scale: 0.8, center: centerOf(cell) }, 97);
        assert.equal(judgeOne(layout, childInk).state, "pass", `child writing: ${char}`);
      }
    }
  }
  for (const [targetChar, otherChar] of [["水", "木"], ["山", "口"], ["鳥", "門"]]) {
    const layout = single("write", targetChar);
    const other = single("write", otherChar);
    const wrongInk = scribble(other.cells[0].strokes, layout.unit, { scale: 0.8, center: centerOf(layout.cells[0]) }, 97);
    const result = judgeOne(layout, wrongInk);
    assert.equal(result.state, "retry", `${otherChar} should not pass as ${targetChar}`);
    assert.equal(result.metrics.looksLike, otherChar);
  }
  const threeLayout = single("write", "三");
  const twoStrokes = threeLayout.cells[0].strokes.filter((_, index) => index !== 1);
  const missingMiddle = judgeOne(threeLayout, twoStrokes);
  assert.ok(missingMiddle.metrics.shapeDistance <= S.SETTINGS.writeShapeMax);
  assert.ok(missingMiddle.metrics.shapeRatio <= 1 + S.SETTINGS.writeRankMargin);
  assert.ok(missingMiddle.metrics.minStrokeCoverage < S.SETTINGS.minWriteStrokeCoverage);
  assert.equal(missingMiddle.state, "retry");
  assert.equal(missingMiddle.reason, "incomplete");
  const layout = single("trace", "水");
  const target = layout.cells[0].strokes;
  const offset = (distance) => target.map((stroke) => stroke.map((point) => ({
    x: point.x + distance * layout.unit,
    y: point.y,
  })));
  const inside = judgeOne(layout, offset(0.08));
  const outside = judgeOne(layout, offset(0.5));
  assert.equal(inside.state, "pass");
  assert.ok(inside.metrics.inZone >= S.SETTINGS.minInZone);
  assert.equal(outside.state, "retry");
  assert.ok(outside.metrics.inZone < S.SETTINGS.minInZone);
  assert.equal(judgeOne(layout, target.slice(0, 1)).state, "retry");
});

test("vocabulary: words are drawable and every letter has an example", () => {
  const seen = new Set();
  const categoryIds = new Set(V.categories.map((c) => c.id));
  assert.ok(V.words.length >= 350, `expected an expanded word list, got ${V.words.length}`);
  for (const entry of V.words) {
    assert.match(entry.word, /^(?:[a-z]{1,6}|I)$/, `${entry.word} should be 1-6 lowercase letters or I`);
    assert.ok(entry.picture && entry.sentence, `${entry.word} needs a picture and a sentence`);
    assert.match(entry.sentence, new RegExp(`(^|[^a-z])${entry.word}([^a-z]|$)`, "i"), `${entry.word} is missing from its example sentence`);
    assert.ok(categoryIds.has(entry.category), `${entry.word} has an unknown category`);
    assert.ok(!seen.has(entry.word.toLowerCase()), `${entry.word} is listed twice`);
    seen.add(entry.word.toLowerCase());
    for (const ch of entry.word) assert.ok(G.glyphs[ch], `no guide for ${ch}`);
  }
  for (const category of V.categories) {
    assert.ok(V.words.some((w) => w.category === category.id), `${category.name} is empty`);
  }
  for (const word of ["a", "i", "the", "said", "where", "friend", "school", "three", "happy"]) {
    assert.ok(seen.has(word), `missing first-grade word: ${word}`);
  }
  for (const letter of UPPER) {
    const example = V.exampleFor(letter);
    assert.ok(example, `no example word for ${letter}`);
    if (letter !== "X") assert.ok(example.word.startsWith(letter.toLowerCase()), `${letter} example is ${example.word}`);
  }
});

test("vocabulary: search uses case-insensitive word and category unions", () => {
  const cat = { word: "cat" };
  const pencil = { word: "pencil" };
  assert.ok(V.matchesSearch(cat, "CAT", ["Animals"]));
  assert.ok(V.matchesSearch(pencil, "school", ["At school"]));
  assert.ok(V.matchesSearch(cat, "dog, CAT", ["Animals"]));
  assert.ok(V.matchesSearch(pencil, "dog, school", ["At school"]));
  assert.ok(!V.matchesSearch(cat, "dog, school", ["Animals"]));
  assert.ok(V.matchesSearch(cat, "  ,  ", ["Animals"]));
  const keywords = V.searchKeywords("At school, DOG", V.categories.map((category) => category.name));
  assert.deepEqual(keywords, ["at school", "dog"]);
  assert.ok(V.matchesSearch(pencil, keywords, ["At school"]));
  assert.ok(!V.matchesSearch(cat, keywords, ["Animals"]));
  assert.deepEqual(V.searchKeywords("At school dog", V.categories.map((category) => category.name)), ["at school", "dog"]);
  assert.deepEqual(V.searchKeywords("ＣＡＴ，dog； school"), ["cat", "dog", "school"]);
  const family = C.wordCategories("zh-Hant").find((category) => category.id === "family");
  assert.deepEqual(V.searchKeywords("family and friends cat", family.searchNames), ["family and friends", "cat"]);
});
