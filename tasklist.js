/*
 * The word list a grown-up makes for one task. The list is plain data:
 *   { mode: "write", items: [{ language: "en", word: "cat", done: false }] }
 * It is saved on the device by app.js, and can travel in a link after the "#",
 * which browsers never send to a server. Links carry the words, not the checkmarks.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TaskList = api;
})(typeof self !== "undefined" ? self : this, function () {
  const MODES = ["trace", "both", "write"];
  const LANGUAGES = ["en", "zh-Hant", "zh-Hans"];
  const MAX_ITEMS = 200;

  function empty(mode = "trace") {
    return { mode, items: [] };
  }

  function indexOf(list, language, word) {
    return list.items.findIndex((item) => item.language === language && item.word === word);
  }

  // Rebuilds a list from saved or shared data, keeping only words this app can show.
  function clean(raw, isKnown) {
    const list = empty(raw && MODES.includes(raw.mode) ? raw.mode : "trace");
    const items = raw && Array.isArray(raw.items) ? raw.items : [];
    items.forEach((item) => {
      if (!item || !LANGUAGES.includes(item.language) || !isKnown(item.language, item.word)) return;
      if (list.items.length >= MAX_ITEMS || indexOf(list, item.language, item.word) !== -1) return;
      list.items.push({ language: item.language, word: item.word, done: item.done === true });
    });
    return list;
  }

  // Adds the word, or removes it when it is already there. Returns false when the list is full.
  function toggle(list, language, word) {
    const index = indexOf(list, language, word);
    if (index !== -1) list.items.splice(index, 1);
    else if (list.items.length >= MAX_ITEMS) return false;
    else list.items.push({ language, word, done: false });
    return true;
  }

  // How many of these words are on the list, and how many of those are done.
  function countOf(list, language, words) {
    const items = words.map((word) => list.items[indexOf(list, language, word)]).filter(Boolean);
    return { listed: items.length, done: items.filter((item) => item.done).length };
  }

  // A category adds its missing words. It removes its words once they are all on the list,
  // or when the list is full, so a category that only partly fit can be undone.
  function removesGroup(list, language, words) {
    const { listed } = countOf(list, language, words);
    return listed > 0 && (listed === words.length || list.items.length >= MAX_ITEMS);
  }

  // Returns how many words did not fit.
  function toggleGroup(list, language, words) {
    if (removesGroup(list, language, words)) {
      list.items = list.items.filter((item) => item.language !== language || !words.includes(item.word));
      return 0;
    }
    return words.filter((word) => indexOf(list, language, word) === -1 && !toggle(list, language, word)).length;
  }

  function uncheckAll(list) {
    list.items.forEach((item) => { item.done = false; });
  }

  // "Trace + Write" includes both other modes, so it always counts.
  function counts(list, mode) {
    return mode === list.mode || mode === "both";
  }

  // Returns true when this finished a word that was still open.
  function markDone(list, language, word, mode) {
    const item = list.items[indexOf(list, language, word)];
    if (!item || item.done || !counts(list, mode)) return false;
    item.done = true;
    return true;
  }

  // The next open word after this one, wrapping around to the start; null when all are done.
  function nextOpen(list, language, word) {
    const start = indexOf(list, language, word) + 1;
    return [...list.items.slice(start), ...list.items.slice(0, start)].find((item) => !item.done) || null;
  }

  function progress(list) {
    const done = list.items.filter((item) => item.done).length;
    return { done, total: list.items.length, complete: list.items.length > 0 && done === list.items.length };
  }

  function encode(list) {
    const params = new URLSearchParams({ list: list.mode });
    LANGUAGES.forEach((language) => {
      const words = list.items.filter((item) => item.language === language).map((item) => item.word);
      if (words.length) params.set(language, words.join(","));
    });
    return params.toString();
  }

  // Accepts a whole link or only the part after "#". Returns null when it holds no usable list.
  function decode(text, isKnown) {
    const params = new URLSearchParams(String(text).trim().replace(/^[^#]*#/, ""));
    if (!MODES.includes(params.get("list"))) return null;
    const items = LANGUAGES.flatMap((language) =>
      (params.get(language) || "").split(",").map((word) => ({ language, word }))
    );
    const list = clean({ mode: params.get("list"), items }, isKnown);
    return list.items.length ? list : null;
  }

  function sameTask(first, second) {
    return encode(first) === encode(second);
  }

  return { MAX_ITEMS, empty, clean, indexOf, toggle, countOf, removesGroup, toggleGroup, uncheckAll, counts, markDone, nextOpen, progress, encode, decode, sameTask };
});
