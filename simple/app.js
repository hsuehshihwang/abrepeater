(function () {
  "use strict";

  var STORE = "simple:v1";
  var CATS = [
    ["all", "全部"],
    ["function", "功能字"],
    ["numbers", "數字"],
    ["aux", "助動詞"],
    ["verbs", "動詞"],
    ["adjectives", "形容詞"],
    ["people", "人物"],
    ["places", "地方"],
    ["time_life", "時間與生活"],
    ["body", "身體"],
    ["things", "事物"],
    ["addition", "後加核心字"]
  ];
  var STEPS = [
    ["what_is", "What is"],
    ["short", "Short"],
    ["logic", "Logic"],
    ["example", "Sentence"]
  ];
  var state = {
    tab: "hard",
    index: 0,
    repeat: 2,
    gap: 1,
    speed: 1,
    hide: false,
    zh: true,
    after: "stop",
    cat: "all",
    q: ""
  };
  var HARD = [];
  var CORE = [];
  var byId = {};
  var audio = new Audio();
  var token = 0;
  var timer = 0;

  function $(id) { return document.getElementById(id); }

  function loadState() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORE) || "{}");
      if (saved.tab === "hard" || saved.tab === "core") state.tab = saved.tab;
      if (typeof saved.index === "number" && saved.index >= 0) state.index = saved.index;
      if (saved.repeat >= 1 && saved.repeat <= 10) state.repeat = saved.repeat;
      if (saved.gap === 0 || saved.gap === 1 || saved.gap === 2 || saved.gap === 3) state.gap = saved.gap;
      if (typeof saved.speed === "number") state.speed = Math.min(1.2, Math.max(0.7, saved.speed));
      if (typeof saved.hide === "boolean") state.hide = saved.hide;
      if (typeof saved.zh === "boolean") state.zh = saved.zh;
      if (saved.after === "stop" || saved.after === "repeat" || saved.after === "next") state.after = saved.after;
      if (typeof saved.cat === "string") state.cat = saved.cat;
      if (typeof saved.q === "string") state.q = saved.q;
    } catch (err) { /* keep defaults */ }
  }

  function saveState() {
    localStorage.setItem(STORE, JSON.stringify({
      tab: state.tab,
      index: state.index,
      repeat: state.repeat,
      gap: state.gap,
      speed: state.speed,
      hide: state.hide,
      zh: state.zh,
      after: state.after,
      cat: state.cat,
      q: state.q
    }));
  }

  function stopPlay() {
    token += 1;
    clearTimeout(timer);
    audio.pause();
    document.querySelectorAll(".step.now").forEach(function (node) { node.classList.remove("now"); });
  }

  function wait(ms) {
    return new Promise(function (resolve) { timer = setTimeout(resolve, ms); });
  }

  function playSrc(src, myToken) {
    return new Promise(function (resolve, reject) {
      if (myToken !== token) { resolve(false); return; }
      audio.src = src;
      audio.playbackRate = state.speed;
      audio.onended = function () { resolve(myToken === token); };
      audio.onerror = function () { reject(new Error("audio")); };
      var pending = audio.play();
      if (pending && pending.catch) pending.catch(reject);
    });
  }

  async function playLine(src, times, myToken) {
    var n = times || 1;
    for (var i = 0; i < n; i++) {
      var ok = await playSrc(src, myToken);
      if (!ok || myToken !== token) return false;
      if (i < n - 1 && state.gap) {
        await wait(state.gap * 1000);
        if (myToken !== token) return false;
      }
    }
    return true;
  }

  function markStep(key) {
    document.querySelectorAll(".step").forEach(function (node) {
      node.classList.toggle("now", node.getAttribute("data-step") === key);
    });
  }

  function cefrLabel(value) {
    if (value === "B1" || value === "B2") return value;
    return "—";
  }

  function renderHard() {
    var word = HARD[state.index];
    if (!word) return;
    $("posLabel").textContent = "Word " + (state.index + 1) + "/" + HARD.length;
    $("pos").textContent = word.pos || "";
    $("cefr").textContent = cefrLabel(word.cefr);
    $("headword").textContent = word.word;
    $("phrase").hidden = !word.phrase;
    $("phrase").textContent = word.phrase || "";
    $("gloss").textContent = word.gloss || "";
    $("prevWord").disabled = state.index <= 0;
    $("nextWord").disabled = state.index >= HARD.length - 1;
    var steps = $("steps");
    steps.innerHTML = "";
    STEPS.forEach(function (pair) {
      var key = pair[0];
      var box = document.createElement("div");
      box.className = "step";
      box.setAttribute("data-step", key);
      var zh = word[key + "_zh"] || (key === "example" ? word.example_zh : "");
      box.innerHTML = '<p class="kicker"></p><p class="en"></p><p class="zh zh-line" lang="zh-Hant"></p>';
      box.querySelector(".kicker").textContent = pair[1];
      box.querySelector(".en").textContent = word[key] || "";
      box.querySelector(".zh").textContent = zh || "";
      steps.appendChild(box);
    });
    document.querySelectorAll("#strip button").forEach(function (btn, i) {
      btn.classList.toggle("now", i === state.index);
      btn.setAttribute("aria-current", i === state.index ? "true" : "false");
    });
    var current = document.querySelector("#strip button.now");
    if (current) current.scrollIntoView({ inline: "center", block: "nearest" });
    if (state.tab === "hard") history.replaceState(null, "", "#" + word.id);
  }

  function renderStrip() {
    var strip = $("strip");
    strip.innerHTML = "";
    HARD.forEach(function (word, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = word.word;
      btn.addEventListener("click", function () { goHard(i); });
      strip.appendChild(btn);
    });
  }

  function goHard(index) {
    if (index < 0 || index >= HARD.length) return;
    stopPlay();
    state.index = index;
    state.tab = "hard";
    saveState();
    showTab();
    renderHard();
    $("status").textContent = "";
  }

  function showTab() {
    var hard = state.tab === "hard";
    $("hard").hidden = !hard;
    $("core").hidden = hard;
    $("tabHard").setAttribute("aria-selected", hard ? "true" : "false");
    $("tabCore").setAttribute("aria-selected", hard ? "false" : "true");
    document.body.classList.toggle("tab-core", !hard);
    $("posLabel").hidden = !hard;
    if (!hard) history.replaceState(null, "", "#core");
  }

  async function playKeys(keys, myToken) {
    var word = HARD[state.index];
    for (var k = 0; k < keys.length; k++) {
      markStep(keys[k]);
      var ok = await playLine(word.audio[keys[k]], state.repeat, myToken);
      if (!ok) return false;
      if (k < keys.length - 1 && state.gap) {
        await wait(state.gap * 1000);
        if (myToken !== token) return false;
      }
    }
    return true;
  }

  async function playSteps(keys) {
    stopPlay();
    var myToken = token;
    var word = HARD[state.index];
    $("status").textContent = word.word;
    try {
      var ok = await playKeys(keys, myToken);
      if (!ok || myToken !== token) return;
      markStep("");
      var more = keys.length === 4 && (state.after === "repeat" || (state.after === "next" && state.index < HARD.length - 1));
      if (more) {
        if (state.gap) {
          await wait(state.gap * 1000);
          if (myToken !== token) return;
        }
        if (state.after === "next") {
          state.index += 1;
          saveState();
          renderHard();
        }
        playSteps(keys);
        return;
      }
      $("status").textContent = "";
    } catch (err) {
      if (myToken === token) $("status").textContent = "Could not play audio.";
    }
  }

  function renderCore() {
    var q = state.q.trim().toLowerCase();
    var list = $("coreList");
    var shown = 0;
    Array.prototype.forEach.call(list.children, function (card) {
      var catOk = state.cat === "all" || card.getAttribute("data-cat") === state.cat;
      var blob = card.getAttribute("data-find") || "";
      var qOk = !q || blob.indexOf(q) !== -1;
      var on = catOk && qOk;
      card.hidden = !on;
      if (on) shown += 1;
    });
    $("coreCount").textContent = shown + " / " + CORE.length;
    document.querySelectorAll("#filters button").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-cat") === state.cat ? "true" : "false");
    });
  }

  function buildCore() {
    var filters = $("filters");
    CATS.forEach(function (pair) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = pair[1];
      btn.setAttribute("data-cat", pair[0]);
      btn.addEventListener("click", function () {
        state.cat = pair[0];
        saveState();
        renderCore();
      });
      filters.appendChild(btn);
    });
    var list = $("coreList");
    var frag = document.createDocumentFragment();
    CORE.forEach(function (word) {
      var card = document.createElement("article");
      card.className = "core-card";
      card.setAttribute("data-cat", word.category || "");
      card.setAttribute("data-find", (word.word + " " + (word.gloss_zh || "")).toLowerCase());
      var h = document.createElement("h3");
      h.textContent = word.word;
      card.appendChild(h);
      var gloss = document.createElement("p");
      gloss.className = "gloss zh";
      gloss.lang = "zh-Hant";
      gloss.textContent = word.gloss_zh || "";
      card.appendChild(gloss);
      (word.examples || []).forEach(function (ex, i) {
        var row = document.createElement("div");
        row.className = "ex";
        var text = document.createElement("p");
        var en = document.createElement("span");
        en.className = "en";
        en.textContent = ex.en;
        text.appendChild(en);
        if (ex.zh) {
          var zh = document.createElement("span");
          zh.className = "zh zh-line";
          zh.lang = "zh-Hant";
          zh.textContent = " " + ex.zh;
          text.appendChild(zh);
        }
        var btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "Play";
        var src = (word.audio || [])[i];
        btn.addEventListener("click", function () {
          if (!src) return;
          stopPlay();
          var myToken = token;
          $("status").textContent = word.word;
          playLine(src, 1, myToken).then(function () {
            if (myToken === token) $("status").textContent = "";
          }).catch(function () {
            if (myToken === token) $("status").textContent = "Could not play audio.";
          });
        });
        row.appendChild(text);
        row.appendChild(btn);
        card.appendChild(row);
      });
      if (word.used_by && word.used_by.length) {
        var used = document.createElement("div");
        used.className = "used";
        var label = document.createElement("span");
        label.textContent = "用在難字";
        used.appendChild(label);
        word.used_by.forEach(function (id) {
          var jump = document.createElement("button");
          jump.type = "button";
          jump.textContent = id;
          jump.addEventListener("click", function () {
            var index = HARD.findIndex(function (item) { return item.id === id; });
            if (index >= 0) goHard(index);
          });
          used.appendChild(jump);
        });
        card.appendChild(used);
      }
      frag.appendChild(card);
    });
    list.appendChild(frag);
  }

  function closeSheetItems(except) {
    document.querySelectorAll(".sheet-item.open").forEach(function (item) {
      if (item === except) return;
      item.classList.remove("open");
      var detail = item.querySelector(".sheet-detail");
      var toggle = item.querySelector(".sheet-toggle");
      if (detail) detail.hidden = true;
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    });
  }

  function buildSheet() {
    var list = $("sheetList");
    list.innerHTML = "";
    HARD.forEach(function (word, i) {
      var item = document.createElement("div");
      item.className = "sheet-item";

      var row = document.createElement("div");
      row.className = "sheet-row";

      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "sheet-toggle";
      toggle.id = "sheet-btn-" + i;
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-controls", "sheet-ex-" + i);

      var nameWrap = document.createElement("span");
      nameWrap.className = "sheet-name";
      var name = document.createElement("b");
      name.textContent = word.word;
      var gloss = document.createElement("span");
      gloss.className = "zh sheet-gloss";
      gloss.textContent = word.gloss || "";
      nameWrap.appendChild(name);
      nameWrap.appendChild(gloss);

      var chevron = document.createElement("span");
      chevron.className = "sheet-chevron";
      chevron.setAttribute("aria-hidden", "true");
      chevron.textContent = "▾";

      toggle.appendChild(nameWrap);
      toggle.appendChild(chevron);

      var go = document.createElement("button");
      go.type = "button";
      go.className = "sheet-go";
      go.textContent = "Go";
      go.setAttribute("aria-label", "Open " + word.word);

      var detail = document.createElement("div");
      detail.className = "sheet-detail";
      detail.id = "sheet-ex-" + i;
      detail.hidden = true;
      var shortEn = document.createElement("p");
      shortEn.className = "en";
      shortEn.textContent = word.short || "";
      var shortZh = document.createElement("p");
      shortZh.className = "zh zh-line";
      shortZh.textContent = word.short_zh || "";
      detail.appendChild(shortEn);
      detail.appendChild(shortZh);

      toggle.addEventListener("click", function () {
        var open = item.classList.contains("open");
        closeSheetItems(item);
        if (open) {
          item.classList.remove("open");
          detail.hidden = true;
          toggle.setAttribute("aria-expanded", "false");
        } else {
          item.classList.add("open");
          detail.hidden = false;
          toggle.setAttribute("aria-expanded", "true");
          item.scrollIntoView({ block: "nearest" });
        }
      });
      go.addEventListener("click", function () {
        $("sheet").hidden = true;
        closeSheetItems();
        goHard(i);
      });

      row.appendChild(toggle);
      row.appendChild(go);
      item.appendChild(row);
      item.appendChild(detail);
      list.appendChild(item);
    });
  }

  function applyChrome() {
    document.body.classList.toggle("hide-text", state.hide);
    document.body.classList.toggle("no-zh", !state.zh);
    $("hideBtn").setAttribute("aria-pressed", state.hide ? "true" : "false");
    $("zhBtn").setAttribute("aria-pressed", state.zh ? "true" : "false");
    $("repeat").value = String(state.repeat);
    $("speed").value = String(state.speed);
    $("speedVal").textContent = state.speed.toFixed(1) + "×";
    $("q").value = state.q;
    document.querySelectorAll("#gapSeg button").forEach(function (btn) {
      btn.setAttribute("aria-pressed", Number(btn.getAttribute("data-gap")) === state.gap ? "true" : "false");
    });
    document.querySelectorAll("#afterSeg button").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-after") === state.after ? "true" : "false");
    });
    audio.playbackRate = state.speed;
  }

  function bootControls() {
    var repeat = $("repeat");
    for (var n = 1; n <= 10; n++) {
      var opt = document.createElement("option");
      opt.value = String(n);
      opt.textContent = String(n);
      repeat.appendChild(opt);
    }
    repeat.addEventListener("change", function () {
      state.repeat = Number(repeat.value);
      saveState();
    });
    [0, 1, 2, 3].forEach(function (gap) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = gap + "s";
      btn.setAttribute("data-gap", String(gap));
      btn.addEventListener("click", function () {
        state.gap = gap;
        saveState();
        applyChrome();
      });
      $("gapSeg").appendChild(btn);
    });
    [["stop", "Stop"], ["repeat", "Repeat this word"], ["next", "Next word"]].forEach(function (pair) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = pair[1];
      btn.setAttribute("data-after", pair[0]);
      btn.addEventListener("click", function () {
        state.after = pair[0];
        saveState();
        applyChrome();
      });
      $("afterSeg").appendChild(btn);
    });
    $("speed").addEventListener("input", function () {
      state.speed = Number($("speed").value);
      $("speedVal").textContent = state.speed.toFixed(1) + "×";
      audio.playbackRate = state.speed;
      saveState();
    });
    $("hideBtn").addEventListener("click", function () {
      state.hide = !state.hide;
      saveState();
      applyChrome();
    });
    $("zhBtn").addEventListener("click", function () {
      state.zh = !state.zh;
      saveState();
      applyChrome();
    });
    $("tabHard").addEventListener("click", function () {
      state.tab = "hard";
      saveState();
      showTab();
      renderHard();
    });
    $("tabCore").addEventListener("click", function () {
      stopPlay();
      state.tab = "core";
      saveState();
      showTab();
    });
    $("prevWord").addEventListener("click", function () { goHard(state.index - 1); });
    $("nextWord").addEventListener("click", function () { goHard(state.index + 1); });
    $("playWhat").addEventListener("click", function () { playSteps(["what_is"]); });
    $("playShort").addEventListener("click", function () { playSteps(["short"]); });
    $("playLogic").addEventListener("click", function () { playSteps(["logic"]); });
    $("playSentence").addEventListener("click", function () { playSteps(["example"]); });
    $("playAll").addEventListener("click", function () { playSteps(["what_is", "short", "logic", "example"]); });
    $("wordsBtn").addEventListener("click", function () { $("sheet").hidden = false; });
    $("sheetClose").addEventListener("click", function () { $("sheet").hidden = true; closeSheetItems(); });
    $("sheetBack").addEventListener("click", function () { $("sheet").hidden = true; closeSheetItems(); });
    $("q").addEventListener("input", function () {
      state.q = $("q").value;
      saveState();
      renderCore();
    });
  }

  async function main() {
    loadState();
    bootControls();
    var wordsRes = await fetch("words.json?v=2");
    var coreRes = await fetch("core.json?v=2");
    if (!wordsRes.ok || !coreRes.ok) {
      $("status").textContent = "Could not load the word lists.";
      return;
    }
    var wordsData = await wordsRes.json();
    var coreData = await coreRes.json();
    HARD = wordsData.words || [];
    CORE = coreData.words || [];
    HARD.forEach(function (word) { byId[word.id] = word; });
    var hash = location.hash.replace("#", "");
    if (hash === "core") state.tab = "core";
    else if (byId[hash]) state.index = HARD.findIndex(function (word) { return word.id === hash; });
    if (state.index >= HARD.length) state.index = 0;
    renderStrip();
    buildCore();
    buildSheet();
    applyChrome();
    showTab();
    renderHard();
    renderCore();
  }

  main();
})();
