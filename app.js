const G = window.LetterGuides;
const S = window.LetterScoring;
const V = window.Vocabulary;
const P = window.Phonics;
const C = window.ChinesePractice;
const L = window.PracticeLocales;
const T = window.TaskList;
const Speaker = window.Speaker;

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const STORAGE_KEY = "little-letter-practice";
const TASK_STORAGE_KEY = "little-letter-practice-task";
const AUTO_CHECK_DELAY = 2200;
const FEEDBACK_TIME = 1900;
const TASK_DONE_TIME = 4000;

const HINTS = {
  trace: "Follow the numbers 1, 2, 3 and trace on the tracks.",
  both: "Trace the top row, then write it yourself in the boxes below.",
  write: "Write each letter in its box. No tracks this time!",
};

const boardSurface = document.getElementById("board-surface");
const guideCanvas = document.getElementById("guide-canvas");
const inkCanvas = document.getElementById("practice-canvas");
const guideCtx = guideCanvas.getContext("2d");
const inkCtx = inkCanvas.getContext("2d");
const strokeNavigation = document.getElementById("stroke-navigation");
const strokePrev = document.getElementById("stroke-prev");
const strokeNext = document.getElementById("stroke-next");
const strokeCount = document.getElementById("stroke-count");
const itemSelect = document.getElementById("item-select");
const wordSearchArea = document.getElementById("word-search-area");
const wordSearch = document.getElementById("word-search");
const wordSearchClear = document.getElementById("word-search-clear");
const wordSearchCount = document.getElementById("word-search-count");
const previousButton = document.querySelector("[data-action='prev']");
const nextButton = document.querySelector("[data-action='next']");
const languageSelect = document.getElementById("language-select");
const promptPicture = document.getElementById("prompt-picture");
const targetLetterEl = document.getElementById("target-letter");
const promptCaption = document.getElementById("prompt-caption");
const promptHint = document.getElementById("prompt-hint");
const speakButton = document.getElementById("speak-button");
const soundChips = document.getElementById("sound-chips");
const speechStatus = document.getElementById("speech-status");
const voiceSelect = document.getElementById("voice-select");
const testVoiceButton = document.getElementById("test-voice");
const congratsOverlay = document.getElementById("congrats-overlay");
const rewardStars = document.getElementById("reward-stars");
const rewardTitle = document.getElementById("reward-title");
const rewardText = document.getElementById("reward-text");
const showZoneInput = document.getElementById("show-zone");
const autoCheckInput = document.getElementById("auto-check");
const installButton = document.getElementById("install-button");
const grownUps = document.getElementById("grown-ups");
const taskStrip = document.getElementById("task-strip");
const taskProgress = document.getElementById("task-progress");
const taskWords = document.getElementById("task-words");
const taskSearch = document.getElementById("task-search");
const taskResults = document.getElementById("task-results");
const taskChosenCount = document.getElementById("task-chosen-count");
const taskChosen = document.getElementById("task-chosen");
const taskStart = document.getElementById("task-start");
const taskUncheck = document.getElementById("task-uncheck");
const taskClear = document.getElementById("task-clear");
const taskShare = document.getElementById("task-share");
const taskLink = document.getElementById("task-link");
const taskStatus = document.getElementById("task-status");

const state = {
  language: "en",
  kind: "letter",
  letterIndex: 0,
  wordIndex: 0,
  chineseIndex: 0,
  mode: "trace",
  tool: "pen",
  color: "#1E88E5",
  showZone: false,
  autoCheck: true,
  voiceName: "",
  chineseVoiceName: "",
};

function t(key, values) {
  return L.text(state.language, key, values);
}

function speechLanguage() {
  return state.language === "zh-Hant" ? "zh-TW" : state.language === "zh-Hans" ? "zh-CN" : "en-US";
}

function applyTranslations() {
  document.documentElement.lang = state.language;
  document.title = t("title");
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((element) => {
    element.setAttribute("aria-label", t(element.dataset.i18nAria));
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  });
  wordSearchClear.title = t("clearSearch");
  wordSearch.title = t("searchHelp");
  document.getElementById("character-kind-label").textContent = t(state.language === "en" ? "letters" : "characters");
  document.getElementById("voice-label").textContent = t(state.language === "en" ? "englishVoice" : "mandarinVoice");
}

let layout = null;
let strokes = []; // [{ color, points: [{x, y}] }] in current layout pixels
let activeStroke = null;
let activePointerId = null;
let lastPenTime = 0;
let cellResults = null;
let retryGuides = new Set();
let guideStep = 0;
let filteredWordIndices = [];
let pendingJudgement = null;
let feedbackTimer = null;
let feedbackVisible = false;
let deferredPrompt = null;
let task = T.empty();
let taskGroups = [];
const openTaskGroups = new Set();

// ---------- Preferences ----------

function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    ["language", "kind", "mode", "color", "voiceName", "chineseVoiceName"].forEach((key) => {
      if (typeof saved[key] === "string") state[key] = saved[key];
    });
    ["letterIndex", "chineseIndex"].forEach((key) => {
      if (Number.isInteger(saved[key])) state[key] = saved[key];
    });
    const savedWord = V.words.findIndex((entry) => entry.word === saved.word);
    if (savedWord !== -1) state.wordIndex = savedWord;
    ["showZone", "autoCheck"].forEach((key) => {
      if (typeof saved[key] === "boolean") state[key] = saved[key];
    });
  } catch (error) {
    // Ignore unreadable preferences.
  }
  if (!["letter", "word"].includes(state.kind)) state.kind = "letter";
  if (!["en", "zh-Hant", "zh-Hans"].includes(state.language)) state.language = "en";
  if (!HINTS[state.mode]) state.mode = "trace";
  state.letterIndex = Math.min(Math.max(0, state.letterIndex), LETTERS.length - 1);
  state.wordIndex = Math.min(Math.max(0, state.wordIndex), V.words.length - 1);
  state.chineseIndex = Math.min(Math.max(0, state.chineseIndex), C.entries(state.kind, state.language).length - 1);
}

// Optional links such as ?kind=word&word=cat&mode=both or ?letter=B&mode=write.
function applyUrlOptions() {
  const params = new URLSearchParams(window.location.search);
  const letter = (params.get("letter") || "").toUpperCase();
  const word = (params.get("word") || "").toLowerCase();
  if (LETTERS.includes(letter)) {
    state.kind = "letter";
    state.letterIndex = LETTERS.indexOf(letter);
  }
  const wordIndex = V.words.findIndex((entry) => entry.word.toLowerCase() === word);
  if (wordIndex !== -1) {
    state.kind = "word";
    state.wordIndex = wordIndex;
  }
  if (["letter", "word"].includes(params.get("kind"))) state.kind = params.get("kind");
  if (HINTS[params.get("mode")]) state.mode = params.get("mode");
  if (params.get("zone") === "1") state.showZone = true;
}

function savePreferences() {
  try {
    const { language, kind, mode, color, letterIndex, chineseIndex, showZone, autoCheck, voiceName, chineseVoiceName } = state;
    const word = V.words[state.wordIndex].word;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ language, kind, mode, color, letterIndex, chineseIndex, word, showZone, autoCheck, voiceName, chineseVoiceName }));
  } catch (error) {
    // Private browsing can block storage; the app still works.
  }
}

// ---------- What is being practiced ----------

function currentWord() {
  if (state.language !== "en") return C.entries(state.kind, state.language)[state.chineseIndex];
  return V.words[state.wordIndex];
}

function currentChars() {
  if (state.language !== "en") return Array.from(currentWord().word);
  if (state.kind === "word") return currentWord().word.split("");
  const letter = LETTERS[state.letterIndex];
  return [letter, letter.toLowerCase()];
}

function currentRows() {
  const chars = currentChars();
  if (state.mode === "write") return [{ kind: "write", chars }];
  if (state.mode === "both") return [{ kind: "trace", chars }, { kind: "write", chars }];
  return [{ kind: "trace", chars }];
}

function wordEntries(language) {
  return language === "en" ? V.words : C.entries("word", language);
}

// Words of the current language that match the search, grouped by category.
function searchGroups(query) {
  const indexedEntries = wordEntries(state.language).map((entry, index) => ({ entry, index }));
  const categories = state.language === "en" ? V.categories : C.wordCategories(state.language);
  const alternateLanguage = state.language === "zh-Hant" ? "zh-Hans" : "zh-Hant";
  const alternateEntries = state.language === "en" ? [] : C.entries("word", alternateLanguage);
  const alternateCategories = state.language === "en" ? [] : C.wordCategories(alternateLanguage);
  const alternateCategoryNames = new Map(alternateCategories.map((category) => [category.id, category.name]));
  const keywords = V.searchKeywords(query, [...categories, ...alternateCategories].flatMap((category) => [category.name, ...(category.searchNames || [])]));
  return categories.map((category) => ({
    category,
    entries: indexedEntries.filter(({ entry, index }) =>
      entry.category === category.id && V.matchesSearch(entry, keywords, [
        category.name, category.id, ...(category.searchNames || []), ...(state.language === "en" ? [] : [entry.sentence, alternateEntries[index].word, alternateCategoryNames.get(category.id)]),
      ])
    ),
  })).filter((group) => group.entries.length);
}

function populatePicker() {
  itemSelect.innerHTML = "";
  const isWord = state.kind === "word";
  wordSearchArea.classList.toggle("hidden", !isWord);
  wordSearchClear.classList.toggle("hidden", !wordSearch.value);
  itemSelect.disabled = false;
  previousButton.disabled = false;
  nextButton.disabled = false;
  if (isWord) {
    const groups = searchGroups(wordSearch.value);
    filteredWordIndices = groups.flatMap((group) => group.entries.map(({ index }) => index));
    const currentIndex = state.language === "en" ? state.wordIndex : state.chineseIndex;
    const hasCurrent = filteredWordIndices.includes(currentIndex);
    if (!hasCurrent) {
      const placeholder = new Option(t(filteredWordIndices.length ? "chooseSearchResult" : "noSearchResults"), "", true, true);
      placeholder.disabled = true;
      itemSelect.add(placeholder);
    }
    groups.forEach(({ category, entries: matches }) => {
      const group = document.createElement("optgroup");
      group.label = `${category.icon} ${category.name}`;
      matches.forEach(({ entry, index }) => group.append(new Option(`${entry.picture} ${entry.word}`, String(index))));
      itemSelect.append(group);
    });
    if (hasCurrent) itemSelect.value = String(currentIndex);
    itemSelect.disabled = filteredWordIndices.length === 0;
    previousButton.disabled = filteredWordIndices.length <= 1;
    nextButton.disabled = filteredWordIndices.length <= 1;
    wordSearchCount.textContent = wordSearch.value.trim() ? t("searchResults", { count: filteredWordIndices.length }) : "";
    itemSelect.setAttribute("aria-label", t("chooseWord"));
    return;
  }
  wordSearchCount.textContent = "";
  if (state.language !== "en") {
    C.entries(state.kind, state.language).forEach((entry, index) => {
      itemSelect.add(new Option(`${entry.picture} ${entry.word}`, String(index)));
    });
    itemSelect.value = String(state.chineseIndex);
    itemSelect.setAttribute("aria-label", t(state.kind === "word" ? "chooseWord" : "chooseCharacter"));
    return;
  }
  LETTERS.forEach((letter, index) => {
    itemSelect.add(new Option(`${letter} ${letter.toLowerCase()}`, String(index)));
  });
  itemSelect.value = String(state.letterIndex);
  itemSelect.setAttribute("aria-label", t("chooseLetter"));
}

function updatePrompt() {
  applyTranslations();
  if (state.language !== "en" || state.kind === "word") {
    const entry = currentWord();
    promptPicture.textContent = entry.picture;
    promptPicture.classList.toggle("compound", state.language !== "en" && state.kind === "word" && Array.from(entry.picture.replace(/\uFE0F/g, "")).length > 1);
    targetLetterEl.textContent = entry.word;
    promptCaption.textContent = entry.sentence;
  } else {
    const letter = LETTERS[state.letterIndex];
    promptPicture.classList.remove("compound");
    const example = V.exampleFor(letter);
    targetLetterEl.textContent = letter + letter.toLowerCase();
    promptPicture.textContent = example ? example.picture : "✏️";
    promptCaption.textContent = example
      ? example.word.startsWith(letter.toLowerCase())
        ? `${letter} is for ${example.word}`
        : `${letter.toLowerCase()} is in ${example.word}`
      : `Let's write ${letter}`;
  }
  promptHint.textContent = t(state.mode === "trace" ? "hintTrace" : state.mode === "both" ? "hintBoth" : "hintWrite");
  targetLetterEl.lang = state.language === "en" ? "en" : state.language;
  speakButton.setAttribute("aria-label", t("hearWord", { word: state.language !== "en" || state.kind === "word" ? currentWord().word : LETTERS[state.letterIndex] }));
  speakButton.title = speakButton.getAttribute("aria-label");
  renderSoundChips();

  document.querySelectorAll("#kind-toggle [data-kind]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.kind === state.kind));
  });
  document.querySelectorAll("#mode-toggle [data-mode]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.mode === state.mode));
  });
  renderTaskStrip();
}

// ---------- The grown-up's word list ----------

function isKnownWord(language, word) {
  return wordEntries(language).some((entry) => entry.word === word);
}

function loadTask() {
  try {
    task = T.clean(JSON.parse(localStorage.getItem(TASK_STORAGE_KEY)), isKnownWord);
  } catch (error) {
    task = T.empty();
  }
}

function saveTask() {
  try {
    localStorage.setItem(TASK_STORAGE_KEY, JSON.stringify(task));
    return true;
  } catch (error) {
    // Private browsing can block storage; the list still works until the page closes.
    return false;
  }
}

function taskButton(item, className) {
  const entry = wordEntries(item.language).find((candidate) => candidate.word === item.word);
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.lang = item.language;
  button.textContent = `${entry.picture} ${entry.word}`;
  return button;
}

// The child's view: every word on the list, with a check once it is done.
function renderTaskStrip() {
  const { done, total, complete } = T.progress(task);
  taskStrip.classList.toggle("hidden", total === 0);
  taskStrip.classList.toggle("complete", complete);
  taskProgress.textContent = complete ? `🎉 ${t("taskAllDone")}` : `📋 ${t("taskProgress", { done, total })}`;
  let currentButton = null;
  taskWords.replaceChildren(...task.items.map((item) => {
    const button = taskButton(item, "task-word");
    if (item.done) {
      button.classList.add("done");
      button.textContent += " ✅";
      button.setAttribute("aria-label", t("taskWordDone", { word: item.word }));
    }
    if (state.kind === "word" && item.language === state.language && item.word === currentWord().word) {
      button.setAttribute("aria-current", "true");
      currentButton = button;
    }
    button.addEventListener("click", () => {
      if (!feedbackVisible && !languageSelect.disabled) openTaskWord(item);
    });
    return button;
  }));
  if (currentButton) {
    taskWords.scrollLeft = currentButton.offsetLeft - (taskWords.clientWidth - currentButton.offsetWidth) / 2;
  }
}

async function openTaskWord(item) {
  if (item.language !== state.language && !(await setLanguage(item.language))) return;
  const index = wordEntries(item.language).findIndex((entry) => entry.word === item.word);
  state.kind = "word";
  state.mode = task.mode;
  if (item.language === "en") state.wordIndex = index;
  else state.chineseIndex = index;
  wordSearch.value = "";
  populatePicker();
  startFresh();
}

function startTask() {
  const first = T.nextOpen(task);
  if (first) openTaskWord(first);
}

// Checks the current word off. Returns null when the list has no say in what comes next,
// otherwise { next }, where next is null once the whole list has just been finished.
function checkOffWord() {
  if (state.kind !== "word" || !T.counts(task, state.mode)) return null;
  const { word } = currentWord();
  if (T.indexOf(task, state.language, word) === -1) return null;
  const justDone = T.markDone(task, state.language, word, state.mode);
  if (justDone) taskChanged();
  const next = T.nextOpen(task, state.language, word);
  return next || justDone ? { next } : null;
}

// Saves and redraws the list. Returns false when the device could not save it.
function taskChanged() {
  const saved = saveTask();
  renderTaskStrip();
  renderTaskChosen();
  return saved;
}

function showTaskStatus(message) {
  taskStatus.textContent = message;
}

function renderTaskChosen() {
  const { done, total, complete } = T.progress(task);
  taskChosenCount.textContent = t("taskChosen", { count: total, max: T.MAX_ITEMS });
  taskChosen.replaceChildren(...task.items.map((item) => {
    const button = taskButton(item, "task-word");
    button.textContent += " ✕";
    button.setAttribute("aria-label", t("taskRemove", { word: item.word }));
    button.addEventListener("click", () => toggleTaskWord(item.language, item.word));
    return button;
  }));
  taskResults.querySelectorAll("[data-word]").forEach((button) => {
    button.setAttribute("aria-pressed", String(T.indexOf(task, button.lang, button.dataset.word) !== -1));
  });
  taskGroups.forEach(({ all, count, language, words }) => {
    const { listed } = T.countOf(task, language, words);
    count.textContent = `${listed}/${words.length}`;
    all.setAttribute("aria-pressed", listed === 0 ? "false" : listed === words.length ? "true" : "mixed");
  });
  document.querySelectorAll("#task-mode [data-task-mode]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.taskMode === task.mode));
  });
  taskStart.disabled = total === 0 || complete;
  taskUncheck.disabled = done === 0;
  taskClear.disabled = total === 0;
  taskShare.disabled = total === 0;
}

function renderTaskBuilder() {
  if (!grownUps.open) return;
  const groups = searchGroups(taskSearch.value);
  const searching = taskSearch.value.trim() !== "";
  taskGroups = groups.map(({ category, entries }) => taskGroup(category, entries, searching || openTaskGroups.has(category.id)));
  taskResults.replaceChildren(...taskGroups.map((group) => group.element));
  if (!groups.length) taskResults.append(textNode(t("noSearchResults"), "p"));
  renderTaskChosen();
}

// One category: a button for all its words, and an arrow that shows them one by one.
// While searching, the category button covers only the words that were found.
function taskGroup(category, entries, open) {
  const language = state.language;
  const words = entries.map(({ entry }) => entry.word);

  const all = textNode("", "button");
  all.type = "button";
  all.className = "task-word task-category";
  const count = textNode("", "span");
  all.append(textNode(`${category.icon} ${category.name}`, "span"), count);
  all.addEventListener("click", () => toggleTaskGroup(language, words));
  const heading = document.createElement("h4");
  heading.append(all);

  const list = document.createElement("div");
  list.className = "task-group-words";
  list.append(...words.map((word) => {
    const button = taskButton({ language, word }, "task-word");
    button.dataset.word = word;
    button.addEventListener("click", () => toggleTaskWord(language, word));
    return button;
  }));

  const arrow = textNode("", "button");
  arrow.type = "button";
  arrow.className = "task-word task-expand";
  arrow.setAttribute("aria-label", t("taskShowWords", { category: category.name }));
  const show = (visible) => {
    list.classList.toggle("hidden", !visible);
    arrow.textContent = visible ? "▴" : "▾";
    arrow.setAttribute("aria-expanded", String(visible));
  };
  arrow.addEventListener("click", () => {
    const visible = list.classList.contains("hidden");
    openTaskGroups[visible ? "add" : "delete"](category.id);
    show(visible);
  });
  show(open);

  const element = document.createElement("div");
  element.className = "task-group";
  element.append(heading, arrow, list);
  return { element, all, count, language, words };
}

function toggleTaskGroup(language, words) {
  const losesChecks = T.removesGroup(task, language, words) && T.countOf(task, language, words).done > 0;
  if (losesChecks && !window.confirm(t("taskGroupAsk"))) return;
  const left = T.toggleGroup(task, language, words);
  const saved = taskChanged();
  showTaskStatus(!saved ? t("taskNotSaved") : left ? t("taskNoRoom", { max: T.MAX_ITEMS, count: left }) : "");
}

function toggleTaskWord(language, word) {
  if (!T.toggle(task, language, word)) {
    showTaskStatus(t("taskFull", { max: T.MAX_ITEMS }));
    return;
  }
  showTaskStatus(taskChanged() ? "" : t("taskNotSaved"));
}

// Takes over a shared list. Opening the same link again keeps the checkmarks.
function importTask(text) {
  const shared = T.decode(text, isKnownWord);
  if (!shared) return null;
  if (!T.sameTask(shared, task)) task = shared;
  return { saved: taskChanged() };
}

function openTaskLink() {
  const imported = importTask(window.location.hash);
  if (!imported) return;
  // Once saved, drop the list from the address so a reload cannot undo later changes.
  if (imported.saved) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  startTask();
}

async function shareTask() {
  const link = `${window.location.origin}${window.location.pathname}#${T.encode(task)}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: t("taskTitle"), url: link });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(link);
    showTaskStatus(t("taskCopied"));
  } catch (error) {
    taskLink.value = link;
    taskLink.select();
    showTaskStatus(t("taskCopyByHand"));
  }
}

// ---------- Canvas sizing and drawing ----------

function sizeCanvas(canvas, ctx, width, height, ratio) {
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

// Rebuilds the layout. When only the size changed, the ink is moved with it.
function refreshLayout({ keepInk }) {
  const rect = boardSurface.getBoundingClientRect();
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  const ratio = window.devicePixelRatio || 1;
  sizeCanvas(guideCanvas, guideCtx, width, height, ratio);
  sizeCanvas(inkCanvas, inkCtx, width, height, ratio);

  const spacing = state.kind === "word" ? "word" : "letter";
  const nextLayout = G.computeSheetLayout(width, height, currentRows(), spacing);
  if (keepInk && layout) {
    strokes = strokes.map((stroke) => ({
      ...stroke,
      points: stroke.points.map((p) => G.remapPoint(p, layout, nextLayout)),
    }));
  } else {
    strokes = [];
    cellResults = null;
    retryGuides = new Set();
  }
  layout = nextLayout;
  renderGuide();
  renderInk();
}

function penWidth() {
  return Math.min(12, Math.max(4, layout.unit * 0.045));
}

function renderGuide() {
  const rect = boardSurface.getBoundingClientRect();
  const complexCells = layout.cells.filter((cell) => cell.strokes.length > G.MAX_VISIBLE_STROKES &&
    (cell.kind === "trace" || (state.mode === "write" && retryGuides.has(cell.id))));
  const total = Math.max(0, ...complexCells.map((cell) => cell.strokes.length));
  guideStep = Math.min(guideStep, Math.max(0, total - 1));
  strokeNavigation.classList.toggle("hidden", total === 0);
  if (total) {
    strokeCount.textContent = `${guideStep + 1} / ${total}`;
    strokeCount.setAttribute("aria-label", t("strokeCount", { current: guideStep + 1, total }));
    strokePrev.disabled = guideStep === 0;
    strokeNext.disabled = guideStep === total - 1;
    strokePrev.title = t("previousStroke");
    strokeNext.title = t("nextStroke");
  }
  guideCtx.clearRect(0, 0, rect.width, rect.height);
  G.drawSheet(guideCtx, layout, {
    zoneRadius: state.showZone ? S.SETTINGS.zoneRadius * layout.unit : 0,
    results: cellResults,
    retryGuides: state.mode === "write" ? retryGuides : null,
    guideStep: total ? guideStep : null,
  });
}

function strokeStyle(color) {
  inkCtx.lineCap = "round";
  inkCtx.lineJoin = "round";
  inkCtx.lineWidth = penWidth();
  inkCtx.strokeStyle = color;
  inkCtx.fillStyle = color;
}

function drawStroke(stroke) {
  const pts = stroke.points;
  if (!pts.length) return;
  strokeStyle(stroke.color);
  if (pts.length === 1) {
    inkCtx.beginPath();
    inkCtx.arc(pts[0].x, pts[0].y, penWidth() / 2, 0, Math.PI * 2);
    inkCtx.fill();
    return;
  }
  inkCtx.beginPath();
  inkCtx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) inkCtx.lineTo(pts[i].x, pts[i].y);
  inkCtx.stroke();
}

function renderInk() {
  const rect = boardSurface.getBoundingClientRect();
  inkCtx.clearRect(0, 0, rect.width, rect.height);
  strokes.forEach(drawStroke);
}

// ---------- Pointer input (finger, mouse, Apple Pencil) ----------

function pointFromEvent(event) {
  const rect = inkCanvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function eventsFor(event) {
  const coalesced = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : [];
  return coalesced && coalesced.length ? coalesced : [event];
}

function eraseAt(point) {
  const radius = Math.max(14, layout.unit * 0.09);
  let changed = false;
  const next = [];
  strokes.forEach((stroke) => {
    let piece = [];
    stroke.points.forEach((p) => {
      if (Math.hypot(p.x - point.x, p.y - point.y) <= radius) {
        changed = true;
        if (piece.length) next.push({ color: stroke.color, points: piece });
        piece = [];
      } else {
        piece.push(p);
      }
    });
    if (piece.length) next.push({ color: stroke.color, points: piece });
  });
  if (changed) {
    strokes = next;
    renderInk();
  }
}

function clearResults() {
  if (cellResults) {
    cellResults = null;
    renderGuide();
  }
}

function onPointerDown(event) {
  if (feedbackVisible || activePointerId !== null) return;
  if (event.pointerType === "pen") lastPenTime = Date.now();
  // Palm rejection: while an Apple Pencil is in use, ignore resting hands.
  if (event.pointerType === "touch" && Date.now() - lastPenTime < 4000) return;
  if (event.button > 0) return;

  event.preventDefault();
  activePointerId = event.pointerId;
  try {
    inkCanvas.setPointerCapture(event.pointerId);
  } catch (error) {
    // Some synthetic or already-ended pointers cannot be captured; drawing still works.
  }
  cancelPendingJudgement();
  clearResults();

  const point = pointFromEvent(event);
  if (state.tool === "eraser") {
    eraseAt(point);
    return;
  }
  activeStroke = { color: state.color, points: [point] };
  strokes.push(activeStroke);
  drawStroke(activeStroke);
}

function onPointerMove(event) {
  if (event.pointerId !== activePointerId) return;
  event.preventDefault();
  if (event.pointerType === "pen") lastPenTime = Date.now();

  eventsFor(event).forEach((sample) => {
    const point = pointFromEvent(sample);
    if (state.tool === "eraser") {
      eraseAt(point);
      return;
    }
    if (!activeStroke) return;
    const last = activeStroke.points[activeStroke.points.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) < 1) return;
    activeStroke.points.push(point);
    strokeStyle(activeStroke.color);
    inkCtx.beginPath();
    inkCtx.moveTo(last.x, last.y);
    inkCtx.lineTo(point.x, point.y);
    inkCtx.stroke();
  });
}

function onPointerEnd(event) {
  if (event.pointerId !== activePointerId) return;
  activePointerId = null;
  const finishedPen = state.tool === "pen" && activeStroke;
  activeStroke = null;
  if (finishedPen) scheduleJudgement();
}

// ---------- Judging and feedback ----------

function inkPoints() {
  return strokes.map((stroke) => stroke.points);
}

function cancelPendingJudgement() {
  if (pendingJudgement) {
    clearTimeout(pendingJudgement);
    pendingJudgement = null;
  }
}

function scheduleJudgement() {
  cancelPendingJudgement();
  if (!state.autoCheck) return;
  pendingJudgement = setTimeout(() => {
    pendingJudgement = null;
    const judgement = S.judgeSheet(inkPoints(), layout);
    // Wait until every box has been tried before giving feedback.
    if (judgement.attempted) showFeedback(judgement);
  }, AUTO_CHECK_DELAY);
}

function checkAnswer() {
  cancelPendingJudgement();
  if (feedbackVisible) return;
  showFeedback(S.judgeSheet(inkPoints(), layout));
}

function successMessage() {
  if (state.kind === "word") {
    const entry = currentWord();
    return `${t("successWord", { word: entry.word })} ${entry.picture}`;
  }
  return t(state.mode === "trace" ? "successTrace" : "successWrite");
}

function retryMessage(judgement) {
  const results = Object.values(judgement.cells);
  if (results.every((r) => r.state === "empty")) return t("retryEmpty");
  if (results.some((r) => r.state === "retry") && results.some((r) => r.state === "empty")) return t("retryMixed");
  if (results.some((r) => r.state === "empty")) return t("retryMissing");
  if (results.some((r) => r.reason === "too-small")) return t("retrySmall");
  if (results.some((r) => r.reason === "incomplete")) return t("retryIncomplete");
  return t("retry");
}

function showFeedback(judgement) {
  if (window.location.search.includes("debug")) console.table(judgement.cells);
  cellResults = judgement.cells;
  renderGuide();

  feedbackVisible = true;
  congratsOverlay.classList.remove("hidden", "failure");
  const results = Object.values(judgement.cells);
  const hasPassed = results.some((result) => result.state === "pass");
  const hasRetry = results.some((result) => result.state === "retry");
  const taskStep = judgement.passed ? checkOffWord() : null;
  const taskFinished = Boolean(taskStep && !taskStep.next);
  if (taskFinished) {
    rewardStars.textContent = "🎉🏆🎉";
    rewardTitle.textContent = t("taskAllDone");
    rewardText.textContent = t("taskAllDoneText", { count: task.items.length });
  } else if (judgement.passed) {
    rewardStars.textContent = "⭐".repeat(Math.max(1, judgement.stars));
    rewardTitle.textContent = t(judgement.stars >= 3 ? "amazing" : judgement.stars === 2 ? "great" : "good");
    rewardText.textContent = successMessage();
  } else if (hasPassed && !hasRetry) {
    rewardStars.textContent = "⭐";
    rewardTitle.textContent = t("good");
    rewardText.textContent = t("progress");
  } else {
    congratsOverlay.classList.add("failure");
    rewardStars.textContent = "💪";
    rewardTitle.textContent = t("almost");
    rewardText.textContent = retryMessage(judgement);
  }
  requestAnimationFrame(() => congratsOverlay.classList.add("visible"));

  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    congratsOverlay.classList.remove("visible");
    setTimeout(() => {
      congratsOverlay.classList.add("hidden");
      feedbackVisible = false;
      if (!judgement.passed) keepOnlyPassedInk(judgement);
      else if (taskFinished) startFresh();
      else if (taskStep) openTaskWord(taskStep.next);
      else step(1);
    }, 250);
  }, taskFinished ? TASK_DONE_TIME : FEEDBACK_TIME);
}

// After "Almost!", keep the boxes that were right and clear the rest.
function keepOnlyPassedInk(judgement) {
  const byCell = S.assignStrokes(inkPoints(), layout);
  const keep = new Set();
  Object.entries(byCell).forEach(([id, cellStrokes]) => {
    if (judgement.cells[id] && judgement.cells[id].state === "pass") cellStrokes.forEach((s) => keep.add(s));
  });
  strokes = strokes.filter((stroke) => keep.has(stroke.points));
  retryGuides = new Set(Object.entries(judgement.cells).filter(([, result]) => result.state === "retry").map(([id]) => id));
  cellResults = Object.fromEntries(Object.entries(judgement.cells).filter(([, r]) => r.state === "pass"));
  renderGuide();
  renderInk();
}

// ---------- Navigation ----------

function startFresh() {
  cancelPendingJudgement();
  guideStep = 0;
  updatePrompt();
  refreshLayout({ keepInk: false });
  savePreferences();
}

function step(delta) {
  if (state.kind === "word") {
    if (!filteredWordIndices.length) {
      startFresh();
      return;
    }
    const currentIndex = state.language === "en" ? state.wordIndex : state.chineseIndex;
    const position = filteredWordIndices.indexOf(currentIndex);
    const nextPosition = position < 0 ? (delta > 0 ? 0 : filteredWordIndices.length - 1)
      : (position + delta + filteredWordIndices.length) % filteredWordIndices.length;
    if (state.language === "en") state.wordIndex = filteredWordIndices[nextPosition];
    else state.chineseIndex = filteredWordIndices[nextPosition];
    itemSelect.value = String(filteredWordIndices[nextPosition]);
  } else if (state.language !== "en") {
    const count = C.entries(state.kind, state.language).length;
    state.chineseIndex = (state.chineseIndex + delta + count) % count;
    itemSelect.value = String(state.chineseIndex);
  } else {
    state.letterIndex = (state.letterIndex + delta + LETTERS.length) % LETTERS.length;
    itemSelect.value = String(state.letterIndex);
  }
  startFresh();
}

function setKind(kind) {
  if (kind === state.kind) return;
  state.kind = kind;
  state.chineseIndex = 0;
  populatePicker();
  startFresh();
}

async function setLanguage(language) {
  languageSelect.disabled = true;
  try {
    if (language !== "en") {
      promptHint.textContent = L.text(language, "loading");
      await C.loadGuides(G.glyphs);
    }
    Speaker.stop();
    showSpeechStatus("");
    state.language = language;
    state.chineseIndex = 0;
    languageSelect.value = language;
    populateVoices(Speaker.voices());
    populatePicker();
    startFresh();
    showTaskStatus("");
    renderTaskBuilder();
    return true;
  } catch (error) {
    languageSelect.value = state.language;
    promptHint.textContent = L.text(language, "loadFailed");
    return false;
  } finally {
    languageSelect.disabled = false;
  }
}

function setMode(mode) {
  if (mode === state.mode) return;
  state.mode = mode;
  startFresh();
}

function setTool(tool) {
  state.tool = tool;
  inkCanvas.classList.toggle("erasing", tool === "eraser");
  document.querySelectorAll(".tool-button[data-tool]").forEach((button) => {
    button.classList.toggle("primary", button.dataset.tool === tool);
  });
}

function setColor(color) {
  state.color = color;
  document.querySelectorAll(".swatch").forEach((button) => {
    button.classList.toggle("active", button.dataset.color === color);
  });
  savePreferences();
}

function clearBoard() {
  cancelPendingJudgement();
  guideStep = 0;
  strokes = [];
  cellResults = null;
  retryGuides = new Set();
  renderGuide();
  renderInk();
}

// ---------- Sound ----------

function chip(content, label, parts) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "sound-chip";
  button.setAttribute("aria-label", label);
  button.append(...content);
  button.addEventListener("click", () => say(parts, button));
  return button;
}

function textNode(text, tag) {
  if (!tag) return document.createTextNode(text);
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

// Letters: the letter name plus one button per sound ("ahh" as in apple...).
// Words: a "spell it" button.
function renderSoundChips() {
  soundChips.innerHTML = "";
  if (!Speaker.supported) {
    showSpeechStatus(t("speechUnsupported"));
    return;
  }
  if (state.language !== "en") {
    if (state.kind === "word") {
      const word = currentWord().word;
      soundChips.append(chip([textNode(t("wordAudio"))], t("hearWord", { word }), [{ text: word }]));
    }
    Array.from(currentWord().word).forEach((char) => {
      soundChips.append(chip([textNode(`🔊 ${char}`)], t("hearCharacter", { word: char }), [{ text: char }]));
    });
    return;
  }
  if (state.kind === "word") {
    const entry = currentWord();
    const letters = entry.word.toUpperCase().split("");
    soundChips.append(
      chip([textNode("🔤 Spell it")], `Spell ${entry.word}`, [...letters.map((l) => ({ text: l })), { text: entry.word }])
    );
    return;
  }
  const letter = LETTERS[state.letterIndex];
  soundChips.append(chip([textNode("🔤 "), textNode(`${letter} ${letter.toLowerCase()}`, "b")], `Letter name ${letter}`, [{ text: letter }]));
  P.soundsFor(letter).forEach((sound) => {
    const [start, length] = sound.mark;
    const content = [
      textNode(`${sound.picture} `),
      textNode(sound.word.slice(0, start)),
      textNode(sound.word.slice(start, start + length), "b"),
      textNode(sound.word.slice(start + length)),
    ];
    soundChips.append(chip(content, `${letter} sound as in ${sound.word}`, soundParts(sound)));
  });
}

function soundParts(sound) {
  return P.speechFor(sound).map((text) => ({ text }));
}

function showSpeechStatus(message) {
  speechStatus.textContent = message || "";
  speechStatus.classList.toggle("hidden", !message);
}

function say(parts, button) {
  document.querySelectorAll(".speaking").forEach((el) => el.classList.remove("speaking"));
  if (!Speaker.supported) {
    showSpeechStatus(t("speechUnsupported"));
    return;
  }
  if (button) button.classList.add("speaking");
  showSpeechStatus("");
  Speaker.speak(parts, {
    language: speechLanguage(),
    onEnd: ({ ok, reason }) => {
      if (button) button.classList.remove("speaking");
      if (!ok) {
        showSpeechStatus(
          t(reason === "no-start" ? "speechNoStart" : "speechError")
        );
      }
    },
  });
}

function speakPrompt() {
  if (state.language !== "en") {
    say([{ text: currentWord().word }], speakButton);
    return;
  }
  if (state.kind === "word") {
    const entry = currentWord();
    say([{ text: entry.word }, { text: entry.sentence }], speakButton);
    return;
  }
  // The letter name, then every sound it makes with its picture word:
  // "A! App! Apple! A! Cake! Ah! Watch! Uh! Sofa!"
  const letter = LETTERS[state.letterIndex];
  const parts = [{ text: letter }];
  P.soundsFor(letter).forEach((sound) => {
    if (sound.say) parts.push({ text: sound.say });
    parts.push({ text: sound.word });
  });
  say(parts, speakButton);
}

function populateVoices() {
  const voices = Speaker.voices(speechLanguage());
  const current = state.language === "en" ? state.voiceName : state.chineseVoiceName;
  voiceSelect.innerHTML = "";
  voiceSelect.add(new Option(t(state.language === "en" ? "automaticVoice" : "automaticMandarinVoice"), ""));
  voices.forEach((voice) => voiceSelect.add(new Option(`${voice.name} (${voice.lang})`, voice.name)));
  voiceSelect.value = voices.some((v) => v.name === current) ? current : "";
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("./sw.js");
  } catch (error) {
    showSpeechStatus(t("offlineUnavailable"));
  }
}

// ---------- Wiring ----------

inkCanvas.addEventListener("pointerdown", onPointerDown);
inkCanvas.addEventListener("pointermove", onPointerMove);
inkCanvas.addEventListener("pointerup", onPointerEnd);
inkCanvas.addEventListener("pointercancel", onPointerEnd);
inkCanvas.addEventListener("lostpointercapture", onPointerEnd);
// Stop iOS from scrolling or showing the magnifier while drawing.
inkCanvas.addEventListener("touchstart", (event) => event.preventDefault(), { passive: false });
inkCanvas.addEventListener("contextmenu", (event) => event.preventDefault());

document.querySelectorAll("#kind-toggle [data-kind]").forEach((button) => {
  button.addEventListener("click", () => setKind(button.dataset.kind));
});
document.querySelectorAll("#mode-toggle [data-mode]").forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});
strokePrev.addEventListener("click", () => {
  if (guideStep > 0) {
    guideStep -= 1;
    renderGuide();
  }
});
strokeNext.addEventListener("click", () => {
  if (!strokeNext.disabled) {
    guideStep += 1;
    renderGuide();
  }
});
previousButton.addEventListener("click", () => step(-1));
nextButton.addEventListener("click", () => step(1));
wordSearch.addEventListener("input", populatePicker);
wordSearchClear.addEventListener("click", () => {
  wordSearch.value = "";
  populatePicker();
  wordSearch.focus();
});
languageSelect.addEventListener("change", () => setLanguage(languageSelect.value));
itemSelect.addEventListener("change", () => {
  if (!itemSelect.value) return;
  const index = Number(itemSelect.value);
  if (state.language !== "en") state.chineseIndex = index;
  else if (state.kind === "word") state.wordIndex = index;
  else state.letterIndex = index;
  startFresh();
});
document.querySelector("[data-action='clear']").addEventListener("click", clearBoard);
document.querySelector("[data-action='check']").addEventListener("click", checkAnswer);
document.querySelectorAll("[data-tool]").forEach((button) => {
  button.addEventListener("click", () => setTool(button.dataset.tool));
});
document.querySelectorAll(".swatch").forEach((button) => {
  button.addEventListener("click", () => setColor(button.dataset.color));
});
speakButton.addEventListener("click", speakPrompt);
if (!Speaker.supported) speakButton.classList.add("hidden");
voiceSelect.addEventListener("change", () => {
  if (state.language === "en") {
    state.voiceName = voiceSelect.value;
    Speaker.setVoice(state.voiceName);
  } else {
    state.chineseVoiceName = voiceSelect.value;
    Speaker.setVoice(state.chineseVoiceName, "zh-TW");
    Speaker.setVoice(state.chineseVoiceName, "zh-CN");
  }
  savePreferences();
});
testVoiceButton.addEventListener("click", () => {
  const voice = Speaker.currentVoice(speechLanguage());
  say([{ text: t("voiceTest") }], testVoiceButton);
  if (voice) showSpeechStatus(t("voiceSpeaking", { voice: voice.name }));
});

showZoneInput.addEventListener("change", () => {
  state.showZone = showZoneInput.checked;
  renderGuide();
  savePreferences();
});
autoCheckInput.addEventListener("change", () => {
  state.autoCheck = autoCheckInput.checked;
  if (!state.autoCheck) cancelPendingJudgement();
  savePreferences();
});

grownUps.addEventListener("toggle", renderTaskBuilder);
taskSearch.addEventListener("input", renderTaskBuilder);
document.querySelectorAll("#task-mode [data-task-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    task.mode = button.dataset.taskMode;
    taskChanged();
  });
});
taskStart.addEventListener("click", () => {
  grownUps.open = false;
  window.scrollTo(0, 0);
  startTask();
});
taskUncheck.addEventListener("click", () => {
  T.uncheckAll(task);
  taskChanged();
});
taskClear.addEventListener("click", () => {
  if (!window.confirm(t("taskClearAsk"))) return;
  task = T.empty(task.mode);
  taskChanged();
  showTaskStatus("");
});
taskShare.addEventListener("click", shareTask);
document.getElementById("task-use-link").addEventListener("click", () => {
  const imported = importTask(taskLink.value);
  if (imported) taskLink.value = "";
  showTaskStatus(t(!imported ? "taskBadLink" : imported.saved ? "taskReady" : "taskNotSaved"));
});
window.addEventListener("hashchange", openTaskLink);

let resizeFrame = null;
const onResize = () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => refreshLayout({ keepInk: true }));
};
if ("ResizeObserver" in window) {
  new ResizeObserver(onResize).observe(boardSurface);
} else {
  window.addEventListener("resize", onResize);
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  installButton.classList.remove("hidden");
});

installButton.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installButton.classList.add("hidden");
});

window.addEventListener("appinstalled", () => {
  installButton.classList.add("hidden");
});

async function initialize() {
  registerServiceWorker();
  loadPreferences();
  loadTask();
  applyUrlOptions();
  if (state.language !== "en") {
    try {
      await C.loadGuides(G.glyphs);
    } catch (error) {
      state.language = "en";
    }
  }
  languageSelect.value = state.language;
  Speaker.setVoice(state.voiceName);
  Speaker.setVoice(state.chineseVoiceName, "zh-TW");
  Speaker.setVoice(state.chineseVoiceName, "zh-CN");
  Speaker.onVoices(populateVoices);
  showZoneInput.checked = state.showZone;
  autoCheckInput.checked = state.autoCheck;
  populatePicker();
  setTool("pen");
  setColor(state.color);
  updatePrompt();
  refreshLayout({ keepInk: false });
  openTaskLink();
}

initialize();
