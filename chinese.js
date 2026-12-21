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
    ["爸", "爸", "father", "👨"], ["媽", "妈", "mother", "👩"],
    ["朋", "朋", "friend", "🤝"], ["友", "友", "friend", "🤝"],
    ["你", "你", "you", "👋"], ["好", "好", "good", "👍"],
    ["老", "老", "older", "👴"], ["師", "师", "teacher", "🧑‍🏫"],
    ["學", "学", "learn", "📚"], ["校", "校", "school", "🏫"],
    ["同", "同", "together", "🤝"], ["書", "书", "book", "📖"],
    ["包", "包", "bag", "🎒"], ["愛", "爱", "love", "❤️"],
    ["心", "心", "heart", "❤️"], ["再", "再", "again", "🔁"],
    ["見", "见", "see", "👀"], ["謝", "谢", "thank", "🙏"],
    ["天", "天", "sky or day", "☀️"], ["空", "空", "sky or empty", "☁️"],
    ["亮", "亮", "bright", "💡"], ["太", "太", "very", "✨"],
    ["陽", "阳", "sun", "☀️"], ["下", "下", "down", "⬇️"],
    ["雨", "雨", "rain", "🌧️"], ["上", "上", "up", "⬆️"],
    ["家", "家", "home", "🏠"], ["名", "名", "name", "📛"],
    ["字", "字", "character", "✍️"], ["生", "生", "life", "🌱"],
    ["課", "课", "lesson", "📚"], ["早", "早", "early", "🌅"],
    ["安", "安", "peace", "🕊️"], ["晚", "晚", "evening", "🌆"],
  ];
  const words = [
    ["山水", "山水", "mountains and water", "🏞️", "nature"],
    ["日月", "日月", "sun and moon", "☀️🌙", "nature"],
    ["大小", "大小", "big and small", "🐘🐁", "describing"],
    ["門口", "门口", "doorway", "🚪", "things"],
    ["小鳥", "小鸟", "little bird", "🐦", "animals"],
    ["水田", "水田", "rice field", "💧🌾", "nature"],
    ["大山", "大山", "big mountain", "⛰️", "nature"],
    ["木門", "木门", "wooden door", "🌳🚪", "things"],
    ["爸爸", "爸爸", "dad", "👨", "family"],
    ["媽媽", "妈妈", "mom", "👩", "family"],
    ["爸媽", "爸妈", "parents", "👨👩", "family"],
    ["家人", "家人", "family", "👪", "family"],
    ["大家", "大家", "everyone", "👫", "family"],
    ["大人", "大人", "grown-up", "🧑", "family"],
    ["朋友", "朋友", "friend", "🤝", "family"],
    ["你好", "你好", "hello", "👋", "greetings"],
    ["謝謝", "谢谢", "thank you", "🙏", "greetings"],
    ["再見", "再见", "goodbye", "👋", "greetings"],
    ["早安", "早安", "good morning", "🌅", "greetings"],
    ["晚安", "晚安", "good night", "🌙", "greetings"],
    ["老師", "老师", "teacher", "🧑‍🏫", "school"],
    ["學生", "学生", "student", "🧒📚", "school"],
    ["學校", "学校", "school", "🏫", "school"],
    ["同學", "同学", "classmate", "🧒📚", "school"],
    ["上學", "上学", "go to school", "🏫", "school"],
    ["上課", "上课", "class begins", "📚", "school"],
    ["下課", "下课", "class ends", "🔔", "school"],
    ["書包", "书包", "schoolbag", "🎒", "school"],
    ["校門", "校门", "school gate", "🏫🚪", "school"],
    ["名字", "名字", "name", "📛", "family"],
    ["生日", "生日", "birthday", "🎂", "family"],
    ["愛心", "爱心", "kindness", "❤️", "feelings"],
    ["小心", "小心", "be careful", "⚠️", "describing"],
    ["好人", "好人", "kind person", "🙂", "family"],
    ["好友", "好友", "good friend", "🤝", "family"],
    ["小山", "小山", "small hill", "⛰️", "nature"],
    ["火山", "火山", "volcano", "🌋", "nature"],
    ["大雨", "大雨", "heavy rain", "🌧️", "nature"],
    ["下雨", "下雨", "it is raining", "🌧️", "nature"],
    ["雨水", "雨水", "rainwater", "🌧️💧", "nature"],
    ["天空", "天空", "sky", "☁️", "nature"],
    ["天上", "天上", "in the sky", "☁️", "nature"],
    ["太陽", "太阳", "sun", "☀️", "nature"],
    ["月亮", "月亮", "moon", "🌙", "nature"],
  ];

  const categories = [
    { id: "nature", icon: "🌳", en: "Nature", hant: "自然", hans: "自然" },
    { id: "animals", icon: "🐾", en: "Animals", hant: "動物", hans: "动物" },
    { id: "things", icon: "🧸", en: "Things", hant: "物品", hans: "物品" },
    { id: "family", icon: "👪", en: "Family and friends", hant: "家人和朋友", hans: "家人和朋友" },
    { id: "greetings", icon: "👋", en: "Greetings", hant: "問候", hans: "问候" },
    { id: "school", icon: "✏️", en: "School", hant: "學校", hans: "学校" },
    { id: "feelings", icon: "❤️", en: "Feelings", hant: "情感", hans: "情感" },
    { id: "describing", icon: "⭐", en: "Describing words", hant: "形容詞", hans: "形容词" },
  ];

  function entries(kind, language) {
    const column = language === "zh-Hant" ? 0 : 1;
    return (kind === "word" ? words : characters).map((entry) => ({
      word: entry[column], picture: entry[3], sentence: entry[2], category: entry[4],
    }));
  }

  function wordCategories(language) {
    return categories.map((category) => ({
      id: category.id,
      icon: category.icon,
      name: `${language === "zh-Hant" ? category.hant : category.hans} (${category.en})`,
      searchNames: [category.en, category.hant, category.hans],
    }));
  }

  function allCharacters() {
    return [...new Set(characters.flatMap((entry) => entry.slice(0, 2)))];
  }

  function guideCodes() {
    return allCharacters().map((char) => char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"));
  }

  async function loadGuides(glyphs) {
    await Promise.all(allCharacters().map(async (char) => {
      if (glyphs[char]) return;
      const code = char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
      const response = await fetch(`./chinese-data/${code}.json`);
      if (!response.ok) throw new Error(`Missing stroke data for ${char}`);
      const data = await response.json();
      glyphs[char] = data.medians.map((stroke) => stroke.map(([x, y]) => ({ x: x / 1024, y: (900 - y) / 1024 })));
    }));
  }

  return { entries, wordCategories, guideCodes, loadGuides };
});