(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ChinesePractice = api;
})(typeof self !== "undefined" ? self : this, function () {
  const characters = [
    ["一", "一", "one", "1️⃣"], ["二", "二", "two", "2️⃣"],
    ["三", "三", "three", "3️⃣"], ["十", "十", "ten", "🔟"],
    ["人", "人", "person", "🧒"], ["大", "大", "big", "🐘"],
    ["小", "小", "small", "🐁"], ["中", "中", "middle", "🎯"],
    ["口", "口", "mouth", "👄"], ["山", "山", "mountain", "⛰️"],
    ["水", "水", "water", "💧"], ["火", "火", "fire", "🔥"],
    ["木", "木", "wood", "🌳"], ["田", "田", "field", "🌾"],
    ["日", "日", "sun", "☀️"], ["月", "月", "moon", "🌙"],
    ["門", "门", "door", "🚪"], ["鳥", "鸟", "bird", "🐦"],
  ];
  const words = [
    ["山水", "山水", "mountains and water", "🏞️"],
    ["日月", "日月", "sun and moon", "☀️🌙"],
    ["大小", "大小", "big and small", "🐘🐁"],
    ["門口", "门口", "doorway", "🚪"],
    ["小鳥", "小鸟", "little bird", "🐦"],
    ["水田", "水田", "rice field", "💧🌾"],
    ["大山", "大山", "big mountain", "⛰️"],
    ["木門", "木门", "wooden door", "🌳🚪"],
  ];

  function entries(kind, language) {
    const column = language === "zh-Hant" ? 0 : 1;
    return (kind === "word" ? words : characters).map((entry) => ({
      word: entry[column], picture: entry[3], sentence: entry[2],
    }));
  }

  async function loadGuides(glyphs) {
    const chars = [...new Set(characters.flatMap((entry) => entry.slice(0, 2)))];
    await Promise.all(chars.map(async (char) => {
      if (glyphs[char]) return;
      const code = char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
      const response = await fetch(`./chinese-data/${code}.json`);
      if (!response.ok) throw new Error(`Missing stroke data for ${char}`);
      const data = await response.json();
      glyphs[char] = data.medians.map((stroke) => stroke.map(([x, y]) => ({ x: x / 1024, y: (900 - y) / 1024 })));
    }));
  }

  return { entries, loadGuides };
});