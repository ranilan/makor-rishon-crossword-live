const state = {
  puzzle: null,
  direction: "across",
  activeEntry: null,
  activeCell: null,
  tab: "across",
  values: {}
};

const boardEl = document.querySelector("#board");
const cluesEl = document.querySelector("#clues");
const activeClueEl = document.querySelector("#active-clue");
const dirToggle = document.querySelector("#dir-toggle");
const feedbackEl = document.querySelector("#feedback");
const puzzles = [
  { date: "2026-09-25", label: "25/09/2026 · מקור ראשון · דקל בנו", file: "puzzles/2026-09-25.json?v=313615f" },
  { date: "2026-09-18", label: "18/09/2026 · מקור ראשון · דקל בנו", file: "puzzles/2026-09-18.json" },
  { date: "2026-09-04", label: "04/09/2026 · מקור ראשון · דקל בנו", file: "puzzles/2026-09-04.json" },
  { date: "2026-08-21", label: "21/08/2026 · מקור ראשון · דקל בנו", file: "puzzles/2026-08-21.json?v=ff73a328" },
  { date: "2026-08-07", label: "07/08/2026 · מקור ראשון · דקל בנו", file: "puzzles/2026-08-07.json" },
  { date: "2026-07-31", label: "31/07/2026 · מקור ראשון · דקל בנו", file: "puzzles/2026-07-31.json" },
  { date: "2026-07-24", label: "24/07/2026 · מקור ראשון · דקל בנו", file: "puzzles/2026-07-24.json" },
  { date: "2026-07-17", label: "17/07/2026 · מקור ראשון · דקל בנו", file: "puzzles/2026-07-17.json" },
  { date: "2026-07-10", label: "10/07/2026 · מקור ראשון · דקל בנו", file: "puzzles/2026-07-10.json" },
  { date: "2026-07-03", label: "03/07/2026 · מקור ראשון · דקל בנו", file: "puzzles/2026-07-03.json" }
];
let storageKey = "";
const finalLetters = { ם: "מ", ן: "נ", ף: "פ", ץ: "צ", ך: "כ" };
let compactLocked = false;

const keyOf = ([row, col]) => `${row},${col}`;

// Weekly editions use this app's existing 11x11 blank worksheet. Never inherit
// clues, solutions or saved letters from a different issue.
const standardRows = ["...#.......",".#.#.#.#.#.",".....#.....",".###.#.#.#.","......#....","##.#####.##","....#......",".#.#.#.###.",".....#.....",".#.#.#.#.#.",".......#..."];
const standardNumbers = {"0,10":1,"0,8":2,"0,6":3,"0,4":4,"0,2":5,"0,0":6,"2,10":7,"2,4":8,"4,10":9,"4,5":10,"4,2":11,"6,10":12,"6,6":13,"6,3":14,"6,0":15,"7,4":16,"8,10":17,"8,8":18,"8,4":19,"10,10":20,"10,6":21};
const dateLabel = date => date.split("-").reverse().join("/");
function attachment(raw, kind) {
  if (typeof raw !== "string" || !raw) return "";
  try {
    const u = new URL(raw);
    const pattern = /^\/group\/tartey_mashma\/attach\/[\da-f]+\/[^/]+\.(jpg|jpeg|png|pdf)$/i;
    const m = u.pathname.match(pattern);
    if (u.origin !== "https://groups.google.com" || u.username || u.password || !m ||
        !/^\?part=[\d.]+$/.test(u.search) || u.hash || (kind === "pdf") !== (m[1].toLowerCase() === "pdf")) return "";
    return u.href;
  } catch { return ""; }
}

function includeIssues(records) {
  const seen = new Set(puzzles.map(p => p.date));
  if (!Array.isArray(records)) return;
  for (const issue of records) {
    if (!issue || typeof issue.date !== "string" || typeof issue.post !== "string") continue;
    const {date, post} = issue;
    if (!/^20\d\d-\d\d-\d\d$/.test(date) || !/^[a-zA-Z0-9_-]{8,32}$/.test(post)) continue;
    const test = new Date(date + "T00:00:00Z");
    if (!Number.isFinite(+test) || test.toISOString().slice(0,10) !== date ||
        date < "2026-12-18" || seen.has(date) || puzzles.some(p => p.post === post)) continue;
    puzzles.push({date, post, label: dateLabel(date) + " · מקור ראשון · דקל בנו",
      image: attachment(issue.image, "image"), pdf: attachment(issue.pdf, "pdf")});
    seen.add(date);
  }
  puzzles.sort((a,b) => b.date.localeCompare(a.date));
}

function worksheet(issue) {
  const entries = {across: [], down: []};
  const open = (r, c) => standardRows[r]?.[c] === ".";
  for (const [pos, number] of Object.entries(standardNumbers)) {
    const [row,col] = pos.split(",").map(Number);
    for (const [way,dr,dc] of [["across",0,-1],["down",1,0]]) {
      if (open(row-dr,col-dc) || !open(row+dr,col+dc)) continue;
      const cells = [];
      for(let r=row,c=col; open(r,c); r+=dr,c+=dc) cells.push([r,c]);
      entries[way].push({number, cells, clue: cells.length + " אותיות"});
    }
  }
  return {id:"makor-rishon-dekel-beno-" + issue.date, date:issue.date, title:"תשבץ מקור ראשון · " + dateLabel(issue.date),
    rows:standardRows, numbers:standardNumbers, entries, linked:true,
    sourcePostUrl:"https://groups.google.com/g/tartey_mashma/c/" + issue.post,
    pdfUrl:issue.pdf, imageUrl:issue.image};
}

function showWeeklyIssue(puzzle) {
  document.body.classList.add("weekly");
  const panel = document.getElementById("issue-panel");
  const dialog = document.getElementById("source-dialog");
  const preview = document.getElementById("local-preview");
  const upload = document.getElementById("my-copy");
  document.getElementById("select-copy").onclick = () => upload.click();
  const inline = document.getElementById("local-copy");
  const title = dialog.querySelector("strong");
  const postLink = document.getElementById("source-link");
  const sourceImage = document.getElementById("source-image");
  const note = document.getElementById("file-note");
  panel.hidden = false;
  title.textContent = puzzle.title;
  const solutionPage = new URL("https://www.14across.co.il/answers.php");
  solutionPage.searchParams.set("crossword","20");
  solutionPage.searchParams.set("date",dateLabel(puzzle.date));
  solutionPage.searchParams.set("name","מקור ראשון");
  document.getElementById("issue-solutions").href = solutionPage.href;
  postLink.href = puzzle.sourcePostUrl;
  postLink.textContent = "פתיחת הפרסום המקורי ↗";
  sourceImage.hidden = true;
  document.getElementById("issue-post").href = puzzle.sourcePostUrl;
  for(const [id, url] of [["issue-image",puzzle.imageUrl],["issue-pdf",puzzle.pdfUrl]]) {
    const a = document.getElementById(id);
    if (url) { a.href=url; a.hidden=false; }
  }
  document.getElementById("check-entry").hidden = true;
  document.getElementById("check-all").hidden = true;
  document.getElementById("weekly-source").hidden = false;
  document.getElementById("weekly-source").onclick = () => dialog.showModal();
  document.getElementById("weekly-info").hidden = false;
  document.getElementById("zoom-copy").onclick = () => dialog.showModal();
  // A reader can view their own scan without any upload, remote OCR or storage.
  let localUrl;
  upload.addEventListener("change", () => {
    const file = upload.files?.[0];
    if (!file) return;
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>20*1024*1024) {
      note.textContent="יש לבחור תמונת JPG, PNG או WebP עד 20MB.";
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); note.textContent="התמונה לא נפתחה. אפשר לנסות קובץ אחר."; };
    img.onload = () => {
      if(localUrl) URL.revokeObjectURL(localUrl);
      localUrl = url;
      preview.src=sourceImage.src=url;
      sourceImage.hidden = inline.hidden = false;
      note.textContent="התמונה מוצגת רק במכשיר הזה עד לסגירת הדף.";
    };
    img.src = url;
  });
  document.getElementById("remove-copy").onclick = () => {
    inline.hidden = sourceImage.hidden = true;
    for (const target of [preview,sourceImage]) target.removeAttribute("src");
    if(localUrl) URL.revokeObjectURL(localUrl);
    upload.value="";
    note.textContent="התמונה נשארת במכשיר שלך.";
  };
}

function showLetters() {
  if (!state.puzzle.linked) return;
  const filled = [...boardEl.querySelectorAll("input")].filter(el=>el.value).length;
  document.getElementById("letter-count").textContent = "מילאת " + filled + " מתוך " + boardEl.querySelectorAll("input").length + " משבצות";
  cluesEl.querySelectorAll(".clue").forEach(button => {
    const entry = state.puzzle.entries[button.dataset.direction].find(e=>e.number === Number(button.dataset.number));
    if (!entry) return;
    const value = entry.cells.map(c=>state.values[keyOf(c)] || "·").join(" ");
    button.textContent = entry.number + ". " + (entryValue(entry) ? value : entry.clue);
    button.setAttribute("aria-label", "מילה " + entry.number + ", " + entry.clue);
  });
}

async function boot() {
  let catalogProblem = false;
  try {
    const response = await fetch("issues.json", {cache:"no-cache"});
    if (!response.ok) throw new Error("catalog");
    const items = await response.json();
    includeIssues(items);
    if (!puzzles.some(p=>p.post)) throw new Error("empty catalog");
  } catch {
    catalogProblem = true;
    includeIssues([{"date":"2026-12-18","post":"n4wMUWfYStA","image":"https://groups.google.com/group/tartey_mashma/attach/1358a4741c11c1/%D7%9E%D7%A7%D7%95%D7%A8%20%D7%A8%D7%90%D7%A9%D7%95%D7%9F%20%D7%93%D7%A7%D7%9C%20%D7%91%D7%A0%D7%95%2018-12-26.jpg?part=0.1","pdf":"https://groups.google.com/group/tartey_mashma/attach/1358a4741c11c1/%D7%9E%D7%A7%D7%95%D7%A8%20%D7%A8%D7%90%D7%A9%D7%95%D7%9F%20%D7%93%D7%A7%D7%9C%20%D7%91%D7%A0%D7%95%2018-12-26.PDF?part=0.2"}]);
  }
  const requestedDate = new URLSearchParams(window.location.search).get("date");
  const selected = puzzles.find((puzzle) => puzzle.date === requestedDate) || puzzles[0];
  state.puzzle = selected.post ? worksheet(selected) : await fetch(selected.file).then((res) => {
    if(!res.ok) throw new Error("edition");
    return res.json();
  });
  document.getElementById("issue-date").textContent = dateLabel(selected.date);
  document.title = "תשבץ מקור ראשון · " + dateLabel(selected.date);
  storageKey = state.puzzle.id;
  prepareWordBreaks();
  try { state.values = JSON.parse(localStorage.getItem(storageKey) || "{}") || {}; } catch {state.values={};}
  renderBoard();
  renderClues();
  renderPuzzleMeta();
  renderArchive();
  wireControls();
  selectEntry("across", 1, [0, 10], false);
  if(catalogProblem) setFeedback("לא ניתן לרענן את הארכיון. מוצגת מהדורה שמורה.", "bad");
  if(requestedDate && requestedDate!==selected.date) setFeedback("הגיליון המבוקש לא נמצא. מוצג הגיליון האחרון.", "bad");
}

function renderPuzzleMeta() {
  if(state.puzzle.linked) { showWeeklyIssue(state.puzzle); showLetters(); return; }
  const sourceImage = document.querySelector("#source-image");
  const sourceLink = document.querySelector("#source-link");
  sourceImage.src = state.puzzle.imageUrl;
  sourceLink.href = state.puzzle.pdfUrl || state.puzzle.imageUrl;
  sourceLink.textContent = state.puzzle.pdfUrl ? "פתיחת PDF" : "פתיחת תמונה";
}

function renderArchive() {
  const archiveList = document.querySelector("#archive-list");
  archiveList.innerHTML = "";
  puzzles.forEach((puzzle, index) => {
    const link = document.createElement("a");
    link.href = `./?date=${puzzle.date}`;
    if (puzzle.date === state.puzzle.date) link.setAttribute("aria-current","page");
    link.textContent = puzzle.label;
    archiveList.append(link);
  });
}

function renderBoard() {
  boardEl.innerHTML = "";
  state.puzzle.rows.forEach((row, rowIndex) => {
    [...row].forEach((char, colIndex) => {
      const cell = document.createElement("div");
      const id = `${rowIndex},${colIndex}`;
      cell.className = char === "#" ? "cell black" : "cell";
      cell.dataset.cell = id;

      const number = state.puzzle.numbers[id];
      if (number) {
        const num = document.createElement("span");
        num.className = "num";
        num.textContent = number;
        cell.append(num);
      }

      if (char !== "#") {
        const input = document.createElement("input");
        input.inputMode = "text";
        input.maxLength = 1;
        input.autocomplete = "off";
        input.autocapitalize = "off";
        input.spellcheck = false;
        input.setAttribute("autocorrect", "off");
        input.setAttribute("enterkeyhint", "next");
        input.value = state.values[id] || "";
        input.setAttribute("aria-label", `שורה ${rowIndex + 1}, עמודה ${colIndex + 1}`);
        input.addEventListener("focus", () => handleCellFocus(rowIndex, colIndex));
        input.addEventListener("input", (event) => handleInput(event, rowIndex, colIndex));
        input.addEventListener("keydown", (event) => handleKeydown(event, rowIndex, colIndex));
        cell.append(input);
      }

      boardEl.append(cell);
    });
  });
  applyWordBreaks();
}

function prepareWordBreaks() {
  ["across", "down"].forEach((direction) => {
    state.puzzle.entries[direction].forEach((entry) => {
      entry.wordBreaks = getWordBreaks(entry.clue, entry.cells.length);
    });
  });
}

function getWordBreaks(clue, length) {
  const match = clue.match(/\(([\d,\s]+)\)\s*$/);
  if (!match || !match[1].includes(",")) return [];
  const visualParts = match[1]
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((part) => Number.isFinite(part) && part > 0);
  if (visualParts.length < 2) return [];
  const logicalParts = [...visualParts].reverse();
  const total = logicalParts.reduce((sum, part) => sum + part, 0);
  if (total !== length) return [];
  const breaks = [];
  logicalParts.slice(0, -1).reduce((sum, part) => {
    const next = sum + part;
    breaks.push(next);
    return next;
  }, 0);
  return breaks;
}

function applyWordBreaks() {
  document.querySelectorAll(".word-break-left,.word-break-right,.word-break-top,.word-break-bottom").forEach((cell) => {
    cell.classList.remove("word-break-left", "word-break-right", "word-break-top", "word-break-bottom");
  });
  ["across", "down"].forEach((direction) => {
    state.puzzle.entries[direction].forEach((entry) => {
      entry.wordBreaks?.forEach((breakIndex) => {
        const before = entry.cells[breakIndex - 1];
        const after = entry.cells[breakIndex];
        if (!before || !after) return;
        const beforeEl = document.querySelector(`[data-cell="${keyOf(before)}"]`);
        const afterEl = document.querySelector(`[data-cell="${keyOf(after)}"]`);
        if (!beforeEl || !afterEl) return;
        if (direction === "across") {
          beforeEl.classList.add(after[1] < before[1] ? "word-break-left" : "word-break-right");
          afterEl.classList.add(after[1] < before[1] ? "word-break-right" : "word-break-left");
        } else {
          beforeEl.classList.add(after[0] > before[0] ? "word-break-bottom" : "word-break-top");
          afterEl.classList.add(after[0] > before[0] ? "word-break-top" : "word-break-bottom");
        }
      });
    });
  });
}

function renderClues() {
  cluesEl.innerHTML = "";
  state.puzzle.entries[state.tab].forEach((entry) => {
    const button = document.createElement("button");
    button.className = "clue";
    button.type = "button";
    button.dataset.direction = state.tab;
    button.dataset.number = entry.number;
    button.textContent = `${entry.number}. ${entry.clue}`;
    button.addEventListener("click", () => selectEntry(button.dataset.direction, entry.number, entry.cells[0]));
    cluesEl.append(button);
  });
  highlight();
  showLetters();
}

function wireControls() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.tab = tab.dataset.tab;
      document.querySelectorAll(".tab").forEach((el) => el.classList.toggle("active", el === tab));
      renderClues();
    });
  });

  dirToggle.addEventListener("click", () => {
    state.direction = state.direction === "across" ? "down" : "across";
    dirToggle.textContent = state.direction === "across" ? "מאוזן" : "מאונך";
    dirToggle.dataset.compact = state.direction === "across" ? "↔" : "↕";
    if (state.activeCell) {
      const entry = entryForCell(state.activeCell, state.direction);
      if (entry) selectEntry(state.direction, entry.number, state.activeCell);
    }
  });

  document.querySelector("#next-clue").addEventListener("click", () => moveClue(1));
  document.querySelector("#prev-clue").addEventListener("click", () => moveClue(-1));
  document.querySelector("#clear-entry").addEventListener("click", clearEntry);
  document.querySelector("#check-entry").addEventListener("click", checkEntry);
  document.querySelector("#check-all").addEventListener("click", checkAll);
  document.querySelector("#full-view").addEventListener("click", leaveCompactView);

  const dialog = document.querySelector("#source-dialog");
  document.querySelector("#toggle-source").addEventListener("click", () => dialog.showModal());
  document.querySelector("#archive-button").addEventListener("click", () => {
    document.querySelector("#archive-dialog").showModal();
  });
  document.querySelector("#share-button").addEventListener("click", sharePuzzle);
  setupKeyboardViewport();
}

function handleCellFocus(row, col) {
  const cell = [row, col];
  const preferred = entryForCell(cell, state.direction) || entryForCell(cell, opposite(state.direction));
  if (preferred) selectEntry(state.direction, preferred.number, cell);
}

function storeLetters() {
  showLetters();
  try { localStorage.setItem(storageKey, JSON.stringify(state.values)); }
  catch { setFeedback("השמירה בדפדפן לא זמינה כרגע.", "bad"); }
}

function handleInput(event, row, col) {
  const value = normalizeLetter(event.target.value.replace(/\s/g, "").slice(-1));
  event.target.value = value;
  state.values[`${row},${col}`] = value;
  clearMarks();
  storeLetters();
  if (value) moveWithinEntry(1);
}

function handleKeydown(event, row, col) {
  if (event.key === "Backspace" && !event.target.value) {
    event.preventDefault();
    moveWithinEntry(-1);
    return;
  }
  const arrows = {
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0]
  };
  if (arrows[event.key]) {
    event.preventDefault();
    focusCell(row + arrows[event.key][0], col + arrows[event.key][1]);
  }
}

function selectEntry(direction, number, activeCell, focus = true) {
  state.direction = direction;
  state.activeEntry = state.puzzle.entries[direction].find((entry) => entry.number === number);
  state.activeCell = activeCell;
  if (state.puzzle.linked && state.tab !== direction) {
    state.tab = direction;
    document.querySelectorAll(".tab").forEach(el => el.classList.toggle("active", el.dataset.tab === direction));
    renderClues();
  }
  dirToggle.textContent = direction === "across" ? "מאוזן" : "מאונך";
  dirToggle.dataset.compact = direction === "across" ? "↔" : "↕";
  activeClueEl.textContent = `${direction === "across" ? "מאוזן" : "מאונך"} ${state.activeEntry.number}. ${state.activeEntry.clue}`;
  setFeedback("");
  highlight();
  if (focus) focusCell(activeCell[0], activeCell[1]);
}

function entryForCell(cell, direction) {
  return state.puzzle.entries[direction].find((entry) =>
    entry.cells.some((entryCell) => keyOf(entryCell) === keyOf(cell))
  );
}

function highlight() {
  document.querySelectorAll(".cell").forEach((cell) => {
    cell.classList.remove("in-entry", "active");
  });
  document.querySelectorAll(".clue").forEach((clue) => {
    clue.classList.toggle(
      "active",
      state.activeEntry &&
        clue.dataset.direction === state.direction &&
        Number(clue.dataset.number) === state.activeEntry.number
    );
  });
  if (!state.activeEntry) return;
  state.activeEntry.cells.forEach((coords) => {
    document.querySelector(`[data-cell="${keyOf(coords)}"]`)?.classList.add("in-entry");
  });
  if (state.activeCell) {
    document.querySelector(`[data-cell="${keyOf(state.activeCell)}"]`)?.classList.add("active");
  }
}

function normalizeLetter(value) {
  return finalLetters[value] || value;
}

function normalizeAnswer(value) {
  return [...(value || "")]
    .map((char) => normalizeLetter(char))
    .join("")
    .replace(/[^\u0590-\u05ffA-Za-z]/g, "")
    .toLowerCase();
}

function entryValue(entry) {
  return entry.cells.map((cell) => normalizeLetter(state.values[keyOf(cell)] || "")).join("");
}

function checkEntry() {
  if (!state.activeEntry) return;
  if (!state.activeEntry.answer) {
    setFeedback("עדיין לא הועלו פתרונות לאתר.", "bad");
    return;
  }
  const typed = normalizeAnswer(entryValue(state.activeEntry));
  const expected = normalizeAnswer(state.activeEntry.answer);
  markEntry(state.activeEntry, typed === expected, typed.length === expected.length);
  if (!typed) {
    setFeedback("עוד לא מילאת את המילה הזו.", "bad");
  } else if (typed.length < expected.length) {
    setFeedback("המילה עדיין לא מלאה.", "bad");
  } else if (typed === expected) {
    setFeedback("נכון.", "good");
  } else {
    setFeedback("עוד לא.", "bad");
  }
}

function checkAll() {
  const allEntries = [...state.puzzle.entries.across, ...state.puzzle.entries.down].filter((entry) => entry.answer);
  if (!allEntries.length) {
    setFeedback("עדיין לא הועלו פתרונות לאתר.", "bad");
    return;
  }
  let correct = 0;
  let complete = 0;
  allEntries.forEach((entry) => {
    const typed = normalizeAnswer(entryValue(entry));
    const expected = normalizeAnswer(entry.answer);
    if (typed.length === expected.length) complete += 1;
    if (typed === expected) correct += 1;
    markEntry(entry, typed === expected, typed.length === expected.length);
  });
  setFeedback(`${correct} נכונות מתוך ${allEntries.length}. ${complete < allEntries.length ? "יש מילים שעדיין לא מלאות." : ""}`, correct === allEntries.length ? "good" : "bad");
}

function markEntry(entry, isCorrect, isComplete) {
  entry.cells.forEach((cell) => {
    const el = document.querySelector(`[data-cell="${keyOf(cell)}"]`);
    if (!el) return;
    el.classList.toggle("correct", isCorrect);
    el.classList.toggle("wrong", !isCorrect && isComplete);
  });
}

function clearMarks() {
  document.querySelectorAll(".cell.correct,.cell.wrong").forEach((cell) => {
    cell.classList.remove("correct", "wrong");
  });
  setFeedback("");
}

function setFeedback(message, type = "") {
  feedbackEl.textContent = message;
  feedbackEl.className = `feedback ${type}`.trim();
}

async function sharePuzzle() {
  const shareData = {
    title: state.puzzle.title,
    text: "תשבץ היגיון מקור ראשון",
    url: new URL("?date=" + state.puzzle.date, location.href).href
  };
  if (navigator.share) {
    await navigator.share(shareData).catch(() => {});
    return;
  }
  await navigator.clipboard?.writeText(shareData.url);
  setFeedback("הקישור הועתק.", "good");
}

function setupKeyboardViewport() {
  const root = document.documentElement;
  const update = () => {
    const visualHeight = window.visualViewport?.height || window.innerHeight;
    root.style.setProperty("--vvh", `${visualHeight}px`);
    const cellFocused = document.activeElement?.matches(".cell input");
    if (cellFocused) compactLocked = true;
    const keyboardOpen = window.innerWidth <= 760 && (cellFocused || compactLocked);
    document.body.classList.toggle("keyboard-open", keyboardOpen);
  };
  update();
  window.visualViewport?.addEventListener("resize", update);
  window.addEventListener("resize", update);
  document.addEventListener("focusin", update);
  document.addEventListener("focusout", () => window.setTimeout(update, 80));
}

function leaveCompactView() {
  compactLocked = false;
  document.activeElement?.blur();
  document.body.classList.remove("keyboard-open");
}

function moveWithinEntry(delta) {
  if (!state.activeEntry || !state.activeCell) return;
  const index = state.activeEntry.cells.findIndex((cell) => keyOf(cell) === keyOf(state.activeCell));
  const next = state.activeEntry.cells[index + delta];
  if (next) focusCell(next[0], next[1]);
}

function moveClue(delta) {
  if (!state.activeEntry) return;
  const entries = state.puzzle.entries[state.direction];
  const index = entries.findIndex((entry) => entry.number === state.activeEntry.number);
  const next = entries[(index + delta + entries.length) % entries.length];
  selectEntry(state.direction, next.number, next.cells[0]);
}

function clearEntry() {
  if (!state.activeEntry) return;
  state.activeEntry.cells.forEach((cell) => {
    delete state.values[keyOf(cell)];
    const input = document.querySelector(`[data-cell="${keyOf(cell)}"] input`);
    if (input) input.value = "";
  });
  storeLetters();
  focusCell(state.activeEntry.cells[0][0], state.activeEntry.cells[0][1]);
}

function focusCell(row, col) {
  const input = document.querySelector(`[data-cell="${row},${col}"] input`);
  if (!input) return;
  compactLocked = true;
  state.activeCell = [row, col];
  input.focus({ preventScroll: true });
  highlight();
}

function opposite(direction) {
  return direction === "across" ? "down" : "across";
}

boot().catch(() => setFeedback("לא ניתן לפתוח את הגיליון כרגע. כדאי לרענן את הדף.", "bad"));
