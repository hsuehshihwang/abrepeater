"use strict";

/* Lessons, dates, and audio paths live in data/content.json. */

var DATA = null;
var state = {
  section: "a",
  id: "",
  repeat: 1,
  gap: 1,
  speed: 1,
  hide: false,
  revealed: false,
  playing: false,
  mode: "",
  index: -1,
  phase: "",
  repNow: 0,
  note: ""
};
var token = 0;
var timer = 0;
var scrolled = -2;
var STORE = "listening:v1";
var audio = document.getElementById("player");
audio.preload = "none";
try { audio.preservesPitch = true; audio.webkitPreservesPitch = true; } catch (err) {}

function $(id) { return document.getElementById(id); }

function clampSpeed(value) {
  var n = Math.round(Number(value) * 20) / 20;
  if (!isFinite(n)) n = 1;
  if (n < 0.6) n = 0.6;
  if (n > 2) n = 2;
  return n;
}
function formatSpeed(n) {
  var hundred = Math.round(n * 100);
  return (hundred % 10 === 0 ? (hundred / 100).toFixed(1) : (hundred / 100).toFixed(2));
}
function applyPitch() {
  try { audio.preservesPitch = true; audio.webkitPreservesPitch = true; } catch (err) {}
}
function interviews() { return (DATA && DATA.interviews) || []; }
function rounds() { return (DATA && DATA.rounds) || []; }
function listFor(section) { return section === "b" ? rounds() : interviews(); }
function list() { return listFor(state.section); }
function current() {
  var items = list();
  for (var i = 0; i < items.length; i++) if (items[i].id === state.id) return items[i];
  return items[0] || null;
}
function currentIndex() {
  var items = list();
  var item = current();
  var at = items.indexOf(item);
  return at < 0 ? 0 : at;
}
function findId(section, id) {
  var items = listFor(section);
  for (var i = 0; i < items.length; i++) if (items[i].id === id) return id;
  return items[0] ? items[0].id : "";
}
function parseHash() {
  var raw = (location.hash || "").replace(/^#/, "");
  var parts = raw.split("/");
  var section = parts[0] === "b" ? "b" : (parts[0] === "a" ? "a" : "");
  var id = "";
  try { id = decodeURIComponent(parts[1] || ""); } catch (err) { id = ""; }
  if (!section) return null;
  return { section: section, id: findId(section, id) };
}
function loadSettings() {
  try {
    var saved = JSON.parse(localStorage.getItem(STORE) || "{}");
    if (saved.repeat === "inf") state.repeat = Infinity;
    else if (saved.repeat === 1 || saved.repeat === 2 || saved.repeat === 3) state.repeat = saved.repeat;
    if (saved.gap === 0 || saved.gap === 1 || saved.gap === 2 || saved.gap === 3) state.gap = saved.gap;
    if (typeof saved.speed === "number") state.speed = clampSpeed(saved.speed);
    if (typeof saved.hide === "boolean") state.hide = saved.hide;
    if (saved.section === "a" || saved.section === "b") state.section = saved.section;
    if (typeof saved.id === "string") state.id = saved.id;
  } catch (err) {}
}
function saveSettings() {
  try {
    localStorage.setItem(STORE, JSON.stringify({
      repeat: state.repeat === Infinity ? "inf" : state.repeat,
      gap: state.gap,
      speed: state.speed,
      hide: state.hide,
      section: state.section,
      id: state.id
    }));
  } catch (err) {}
}
function go(section, id) {
  var next = "#" + section + "/" + encodeURIComponent(id);
  if (location.hash === next) onHash();
  else location.hash = section + "/" + encodeURIComponent(id);
}
function stopPlayback() {
  token += 1;
  clearTimeout(timer);
  audio.onended = null;
  audio.onplaying = null;
  audio.onerror = null;
  try { audio.pause(); } catch (err) {}
  state.playing = false;
  state.mode = "";
  state.phase = "";
  state.repNow = 0;
}
function wait(ms, my) {
  return new Promise(function (resolve) {
    timer = setTimeout(function () { resolve(my === token); }, ms);
  });
}
function playSrc(src, my) {
  return new Promise(function (resolve) {
    if (my !== token) { resolve(false); return; }
    var absolute = new URL(src, document.baseURI).href;
    audio.onended = null;
    audio.onplaying = null;
    audio.onerror = null;
    try { audio.pause(); } catch (err) {}
    if (audio.src !== absolute) audio.src = src;
    audio.playbackRate = state.speed;
    applyPitch();
    try { audio.currentTime = 0; } catch (err) {}
    audio.onplaying = function () {
      if (my !== token) return;
      audio.playbackRate = state.speed;
      applyPitch();
    };
    audio.onended = function () { resolve(my === token); };
    audio.onerror = function () {
      if (my !== token) { resolve(false); return; }
      if (audio.error && audio.error.code === 1) return;
      state.note = "這個音檔無法播放。";
      state.playing = false;
      state.mode = "";
      highlight();
      resolve(false);
    };
    var pending = audio.play();
    if (pending && pending.catch) {
      pending.catch(function () {
        if (my !== token) { resolve(false); return; }
        state.note = "請再點一次播放。";
        state.playing = false;
        state.mode = "";
        highlight();
        resolve(false);
      });
    }
  });
}
function cueAudio(name) {
  var cues = DATA && DATA.cues;
  var cue = cues && cues[name];
  return cue && cue.audio ? cue.audio : "";
}
function rowsOf(item) {
  if (!item) return [];
  if (state.section === "a") {
    var rows = (item.lines || []).map(function (line, i) {
      return { audio: line.audio, index: i, phase: "line", text: line.text };
    });
    (item.questions || []).forEach(function (q) {
      rows.push({
        audio: q.audio,
        index: rows.length,
        phase: "question",
        text: q.text,
        qn: (item.questions || []).length > 1 ? "Q" + ((rows.length - (item.lines || []).length)) : "Q"
      });
    });
    return rows;
  }
  return (item.items || []).map(function (part, i) {
    return { audio: part.audio, index: i, phase: "ask", text: part.prompt };
  });
}
function roundSteps(item, withAnswers) {
  var steps = [];
  (item.items || []).forEach(function (part, i) {
    if (part.audio) steps.push({ audio: part.audio, index: i, phase: "ask" });
  });
  var again = cueAudio("again");
  if (again) steps.push({ audio: again, index: -1, phase: "again-cue" });
  (item.items || []).forEach(function (part, i) {
    if (part.audio) steps.push({ audio: part.audio, index: i, phase: "again" });
  });
  if (withAnswers) {
    var answers = cueAudio("answers");
    if (answers) steps.push({ audio: answers, index: -1, phase: "answer-cue" });
    (item.items || []).forEach(function (part, i) {
      if (part.answer_audio) steps.push({ audio: part.answer_audio, index: i, phase: "answer" });
    });
  }
  return steps;
}
function fullSteps(item) {
  if (state.section === "a") {
    return rowsOf(item).filter(function (row) { return row.audio; }).map(function (row) {
      return { audio: row.audio, index: row.index, phase: row.phase };
    });
  }
  return roundSteps(item, true);
}
async function run(steps, my) {
  state.playing = true;
  for (var i = 0; i < steps.length; i++) {
    var step = steps[i];
    var n = 0;
    while (true) {
      if (my !== token) return;
      var times = state.mode === "one" ? state.repeat : 1;
      if (n >= times) break;
      state.index = step.index;
      state.phase = step.phase || "";
      state.repNow = n + 1;
      highlight();
      var ok = await playSrc(step.audio, my);
      if (!ok || my !== token) return;
      n += 1;
      times = state.mode === "one" ? state.repeat : 1;
      var more = n < times || i < steps.length - 1;
      if (more && state.gap > 0) {
        ok = await wait(state.gap * 1000, my);
        if (!ok || my !== token) return;
      }
    }
  }
  if (my !== token) return;
  state.playing = false;
  state.mode = "";
  state.phase = "";
  state.repNow = 0;
  highlight();
}
function start(steps, mode) {
  if (!steps || !steps.length) {
    state.note = "沒有音檔。";
    highlight();
    return;
  }
  stopPlayback();
  state.note = "";
  state.mode = mode;
  run(steps, token);
}
function playRow(index) {
  var rows = rowsOf(current());
  if (index < 0 || index >= rows.length || !rows[index].audio) return;
  state.index = index;
  start([rows[index]], "one");
}
function stepRow(dir) {
  var rows = rowsOf(current());
  if (!rows.length) return;
  var index = state.index < 0 ? (dir > 0 ? 0 : rows.length - 1) : state.index + dir;
  if (index < 0 || index >= rows.length) return;
  playRow(index);
}
function playFull() {
  var item = current();
  if (!item) return;
  start(fullSteps(item), state.section === "b" ? "round" : "all");
}
function playQuestions() {
  var item = current();
  if (!item || state.section !== "b") return;
  start(roundSteps(item, false), "questions");
}
function playAnswer(index) {
  var item = current();
  if (!item || !state.revealed || !item.items || !item.items[index] || !item.items[index].answer_audio) return;
  start([{ audio: item.items[index].answer_audio, index: index, phase: "answer" }], "one");
}
function heading(text) {
  var h = document.createElement("h2");
  h.className = "speaker";
  h.textContent = text;
  return h;
}
function sentenceRow(index, text, label) {
  var row = document.createElement("div");
  row.className = "sent";
  row.dataset.index = String(index);
  var num = document.createElement("button");
  num.type = "button";
  num.className = "num";
  num.textContent = label || String(index + 1);
  num.setAttribute("aria-label", "播放第 " + (label || (index + 1)) + " 句");
  num.addEventListener("click", function () { playRow(index); });
  var body = document.createElement("div");
  body.className = "body";
  body.lang = "en";
  if (state.hide) {
    var hidden = document.createElement("span");
    hidden.className = "listen-only";
    hidden.lang = "zh-Hant";
    hidden.textContent = "先聽";
    body.appendChild(hidden);
  } else {
    body.textContent = text || "";
  }
  body.addEventListener("click", function () { playRow(index); });
  row.appendChild(num);
  row.appendChild(body);
  return row;
}
function renderList() {
  var item = current();
  var box = $("list");
  box.replaceChildren();
  if (!item) return;
  if (state.section === "a") {
    var groups = [];
    (item.lines || []).forEach(function (line, i) {
      var last = groups[groups.length - 1];
      if (!last || last.speaker !== line.speaker) {
        last = { speaker: line.speaker, rows: [] };
        groups.push(last);
      }
      last.rows.push(i);
    });
    groups.forEach(function (group) {
      box.appendChild(heading(group.speaker));
      group.rows.forEach(function (i) {
        box.appendChild(sentenceRow(i, item.lines[i].text));
      });
    });
    if ((item.questions || []).length) {
      box.appendChild(heading("題目"));
      item.questions.forEach(function (q, qi) {
        var label = item.questions.length > 1 ? "Q" + (qi + 1) : "Q";
        box.appendChild(sentenceRow((item.lines || []).length + qi, q.text, label));
      });
    }
    return;
  }
  box.appendChild(heading("題目"));
  (item.items || []).forEach(function (part, i) {
    box.appendChild(sentenceRow(i, part.prompt));
  });
}
function renderAnswer() {
  var item = current();
  var box = $("answerBox");
  var body = $("answerBody");
  var btn = $("revealBtn");
  btn.setAttribute("aria-expanded", state.revealed ? "true" : "false");
  btn.setAttribute("aria-pressed", state.revealed ? "true" : "false");
  btn.textContent = state.revealed ? "隱藏答案" : "顯示答案";
  box.hidden = !state.revealed;
  body.replaceChildren();
  if (!item || !state.revealed) return;
  if (state.section === "a") {
    var p = document.createElement("p");
    p.className = "answer-en";
    p.lang = "en";
    p.textContent = item.answer || "";
    body.appendChild(p);
    return;
  }
  (item.items || []).forEach(function (part, i) {
    var row = document.createElement("div");
    row.className = "ans";
    row.dataset.index = String(i);
    var play = document.createElement("button");
    play.type = "button";
    play.className = "num";
    play.textContent = String(i + 1);
    play.disabled = !part.answer_audio;
    play.setAttribute("aria-label", "播放第 " + (i + 1) + " 題答案");
    play.addEventListener("click", function () { playAnswer(i); });
    var text = document.createElement("div");
    text.className = "ans-text";
    var en = document.createElement("p");
    en.className = "answer-en";
    en.lang = "en";
    en.textContent = part.answer || "";
    var zh = document.createElement("p");
    zh.className = "answer-zh";
    zh.lang = "zh-Hant";
    zh.textContent = part.answer_zh || "";
    text.appendChild(en);
    text.appendChild(zh);
    row.appendChild(play);
    row.appendChild(text);
    body.appendChild(row);
  });
}
function renderChrome() {
  var items = list();
  var item = current();
  var index = currentIndex();
  var unit = state.section === "b" ? "回" : "題";
  $("tabA").setAttribute("aria-selected", state.section === "a" ? "true" : "false");
  $("tabB").setAttribute("aria-selected", state.section === "b" ? "true" : "false");
  $("prevItem").textContent = state.section === "b" ? "上一回" : "上一題";
  $("nextItem").textContent = state.section === "b" ? "下一回" : "下一題";
  $("prevItem").disabled = !item || index <= 0;
  $("nextItem").disabled = !item || index >= items.length - 1;
  $("playMain").textContent = state.section === "b" ? "播放本回" : "整段播放";
  $("playQuestions").hidden = state.section !== "b";
  $("playNote").textContent = state.section === "b"
    ? "播放本回會把題目念兩次，最後才念答案。畫面上的答案要另外打開。"
    : "整段播放會念對話和題目，不含答案。";
  var date = $("itemDate");
  date.replaceChildren();
  if (!item) {
    $("itemLabel").textContent = "沒有題目";
    document.title = "Listening / 英語聽力";
  } else {
    var title = item.title || ((state.section === "b" ? "Round " : "Interview ") + (index + 1));
    $("itemLabel").textContent = title + " · 第 " + (index + 1) + " " + unit + " / " + items.length;
    document.title = "Listening · " + title;
    var kicker = document.createElement("span");
    kicker.className = "date-kicker";
    kicker.textContent = "日期";
    var time = document.createElement("time");
    time.className = "date-value";
    time.textContent = item.date || "—";
    if (item.date) time.setAttribute("datetime", item.date);
    date.appendChild(kicker);
    date.appendChild(document.createTextNode(" "));
    date.appendChild(time);
  }
  var strip = $("strip");
  strip.replaceChildren();
  items.forEach(function (entry) {
    var btn = document.createElement("button");
    btn.type = "button";
    var on = item && entry.id === item.id;
    if (on) btn.className = "now";
    btn.setAttribute("aria-current", on ? "true" : "false");
    var name = document.createElement("span");
    name.className = "nm";
    name.textContent = entry.title || entry.id;
    var when = document.createElement("time");
    when.textContent = entry.date || "";
    if (entry.date) when.setAttribute("datetime", entry.date);
    btn.appendChild(name);
    if (entry.date) btn.appendChild(when);
    btn.addEventListener("click", function () { go(state.section, entry.id); });
    strip.appendChild(btn);
  });
  var currentBtn = strip.querySelector(".now");
  if (currentBtn) {
    var left = currentBtn.offsetLeft - (strip.clientWidth - currentBtn.offsetWidth) / 2;
    strip.scrollLeft = Math.max(0, left);
  }
}
function statusText(rowCount) {
  if (state.note) return state.note;
  var item = current();
  if (!item) return "";
  if (!state.playing && state.index < 0) {
    return state.section === "b"
      ? "點一題可複讀。播放本回會念兩次題目，最後念答案。"
      : "點一句可複讀。整段播放會念對話和題目。";
  }
  var place = state.index >= 0 ? "第 " + (state.index + 1) + " 句 / " + rowCount : "";
  if (state.phase === "question" && item.lines) {
    place = "題目 · 第 " + (state.index - item.lines.length + 1) + " 題";
  } else if (state.phase === "ask") {
    place = "題目 · 第 " + (state.index + 1) + " 題";
  } else if (state.phase === "again-cue") {
    place = "再聽一次";
  } else if (state.phase === "again") {
    place = "再聽一次 · 第 " + (state.index + 1) + " 題";
  } else if (state.phase === "answer-cue") {
    place = "答案";
  } else if (state.phase === "answer") {
    place = "正在念答案 · 第 " + (state.index + 1) + " 題";
    if (state.revealed && item.items && item.items[state.index]) place += " · " + item.items[state.index].answer;
  }
  if (!state.playing) return place || "已停止";
  if (state.mode === "one") {
    if (state.repeat === Infinity) return place + " · 複讀中";
    return place + " · 第 " + state.repNow + " 遍 / " + state.repeat;
  }
  return place;
}
function highlight() {
  var rows = document.querySelectorAll("#list .sent, #answerBody .ans");
  Array.prototype.forEach.call(rows, function (row) {
    var same = Number(row.dataset.index) === state.index && state.index >= 0;
    var on = row.classList.contains("ans") ? same && state.phase === "answer" : same;
    row.classList.toggle("on", on);
    if (on) row.setAttribute("aria-current", "true");
    else row.removeAttribute("aria-current");
  });
  if (state.index !== scrolled && state.index >= 0) {
    scrolled = state.index;
    var active = document.querySelector("#list .sent.on");
    if (active) {
      try { active.scrollIntoView({ block: "nearest" }); } catch (err) { active.scrollIntoView(false); }
    }
  }
  var phase = $("phase");
  if (state.phase === "again" || state.phase === "again-cue") {
    phase.hidden = false;
    phase.textContent = "再聽一次";
  } else if (state.phase === "answer" || state.phase === "answer-cue") {
    phase.hidden = false;
    phase.textContent = state.revealed ? "答案" : "正在念答案";
  } else {
    phase.hidden = true;
    phase.textContent = "";
  }
  var rowCount = rowsOf(current()).length;
  $("prev").disabled = !rowCount || state.index <= 0;
  $("next").disabled = !rowCount || state.index >= rowCount - 1;
  $("stop").disabled = !state.playing;
  var fullOn = state.playing && (state.mode === "all" || state.mode === "round");
  $("playMain").setAttribute("aria-pressed", fullOn ? "true" : "false");
  $("playAllDock").setAttribute("aria-pressed", fullOn ? "true" : "false");
  $("playAllDock").textContent = state.section === "b" ? "本回" : "整段";
  $("playQuestions").setAttribute("aria-pressed", state.playing && state.mode === "questions" ? "true" : "false");
  Array.prototype.forEach.call($("repeatSeg").querySelectorAll("button"), function (btn) {
    var value = btn.getAttribute("data-repeat");
    var on = value === "inf" ? state.repeat === Infinity : Number(value) === state.repeat;
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
  Array.prototype.forEach.call($("gapSeg").querySelectorAll("button"), function (btn) {
    btn.setAttribute("aria-pressed", Number(btn.getAttribute("data-gap")) === state.gap ? "true" : "false");
  });
  $("speed").value = String(state.speed);
  $("speed").setAttribute("aria-valuenow", formatSpeed(state.speed));
  $("speedVal").textContent = formatSpeed(state.speed) + "×";
  $("hideText").setAttribute("aria-pressed", state.hide ? "true" : "false");
  $("hideText").textContent = state.hide ? "顯示英文" : "隱藏英文";
  $("status").textContent = statusText(rowCount);
  document.body.classList.toggle("is-playing", state.playing);
}
function render() {
  scrolled = -2;
  renderChrome();
  renderList();
  renderAnswer();
  highlight();
}
function toggleReveal() {
  state.revealed = !state.revealed;
  renderAnswer();
  highlight();
  if (state.revealed) {
    var box = $("answerBox");
    try { box.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (err) {}
  }
}
function onHash() {
  var parsed = parseHash();
  if (!parsed) {
    parsed = { section: findId(state.section, state.id) ? state.section : "a", id: "" };
    parsed.id = findId(parsed.section, state.id);
  }
  var changed = parsed.section !== state.section || parsed.id !== state.id;
  stopPlayback();
  state.section = parsed.section;
  state.id = parsed.id;
  state.note = "";
  if (changed) {
    state.revealed = false;
    state.index = -1;
    state.phase = "";
  }
  saveSettings();
  render();
  var scroller = document.querySelector("main");
  if (scroller) scroller.scrollTop = 0;
  var next = "#" + state.section + "/" + encodeURIComponent(state.id);
  if (location.hash !== next) history.replaceState(null, "", next);
}
function bind() {
  $("tabA").addEventListener("click", function () {
    var id = findId("a", "");
    go("a", id);
  });
  $("tabB").addEventListener("click", function () {
    go("b", findId("b", ""));
  });
  $("prevItem").addEventListener("click", function () {
    var items = list();
    var index = currentIndex();
    if (index > 0) go(state.section, items[index - 1].id);
  });
  $("nextItem").addEventListener("click", function () {
    var items = list();
    var index = currentIndex();
    if (index < items.length - 1) go(state.section, items[index + 1].id);
  });
  $("playMain").addEventListener("click", playFull);
  $("playAllDock").addEventListener("click", playFull);
  $("playQuestions").addEventListener("click", playQuestions);
  $("prev").addEventListener("click", function () { stepRow(-1); });
  $("next").addEventListener("click", function () { stepRow(1); });
  $("stop").addEventListener("click", function () {
    stopPlayback();
    state.note = "";
    highlight();
  });
  $("repeatSeg").addEventListener("click", function (event) {
    var btn = event.target.closest("button");
    if (!btn) return;
    var value = btn.getAttribute("data-repeat");
    state.repeat = value === "inf" ? Infinity : Number(value);
    saveSettings();
    highlight();
  });
  $("gapSeg").addEventListener("click", function (event) {
    var btn = event.target.closest("button");
    if (!btn) return;
    state.gap = Number(btn.getAttribute("data-gap"));
    saveSettings();
    highlight();
  });
  $("speed").addEventListener("input", function () {
    state.speed = clampSpeed($("speed").value);
    audio.playbackRate = state.speed;
    applyPitch();
    saveSettings();
    highlight();
  });
  $("hideText").addEventListener("click", function () {
    state.hide = !state.hide;
    saveSettings();
    renderList();
    highlight();
  });
  $("revealBtn").addEventListener("click", toggleReveal);
  document.addEventListener("keydown", function (event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    var tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || tag === "A") return;
    if (event.key === "ArrowLeft") { event.preventDefault(); stepRow(-1); }
    else if (event.key === "ArrowRight") { event.preventDefault(); stepRow(1); }
    else if (event.key === " ") {
      event.preventDefault();
      if (state.playing) {
        stopPlayback();
        state.note = "";
        highlight();
      } else playFull();
    }
  });
  window.addEventListener("hashchange", onHash);
}
function showError(message) {
  $("boot").hidden = false;
  $("boot").textContent = message;
}
async function init() {
  loadSettings();
  var response;
  try {
    response = await fetch("data/content.json", { cache: "no-cache" });
  } catch (err) {
    showError("無法載入 data/content.json。");
    return;
  }
  if (!response.ok) {
    showError("無法載入 data/content.json（" + response.status + "）。");
    return;
  }
  DATA = await response.json();
  if (!interviews().length && !rounds().length) {
    showError("題庫是空的。");
    return;
  }
  bind();
  $("boot").hidden = true;
  $("stage").hidden = false;
  $("dock").hidden = false;
  onHash();
}

init();
