(() => {
  const $ = (s) => document.querySelector(s);
  const byId = Object.fromEntries(CARDS.map((c) => [c.id, c]));

  // ── Звёзды на фоне ──
  const stars = $("#stars");
  for (let i = 0; i < 70; i++) {
    const s = document.createElement("i");
    s.style.left = Math.random() * 100 + "%";
    s.style.top = Math.random() * 100 + "%";
    s.style.animationDelay = Math.random() * 3 + "s";
    if (Math.random() < 0.2) s.style.width = s.style.height = "3px";
    stars.appendChild(s);
  }

  // ── Список раскладов ──
  const SPREAD_MENU = [
    ["one", "?", "Ответ на вопрос", "1 карта — быстрый совет"],
    ["yesno", "±", "Да или нет", "1 карта — короткий ответ"],
    ["three", "⋯", "Прошлое · Настоящее · Будущее", "3 карты — как развивается ситуация"],
    ["love", "♡", "Отношения", "3 карты — ты, партнёр и ваша связь"],
    ["day", "☀", "Карта дня", "1 карта — чего ждать сегодня"],
    ["celtic", "✚", "Кельтский крест", "10 карт — подробный расклад"],
  ];
  $("#spreads").innerHTML = SPREAD_MENU.map(([k, icon, t, d]) =>
    `<button class="spread" data-spread="${k}"><span class="icon">${icon}</span><span><b>${t}</b><small>${d}</small></span></button>`
  ).join("");
  $("#spreads").addEventListener("click", (e) => {
    const b = e.target.closest("[data-spread]");
    if (b) startReading(b.dataset.spread);
  });

  // ── Навигация ──
  function show(view) {
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + view));
    const tab = view === "reading" ? "home" : view;
    document.querySelectorAll(".tabbar button").forEach((b) => b.classList.toggle("active", b.dataset.view === tab));
    if (view === "history") renderHistory();
    window.scrollTo(0, 0);
  }
  document.querySelector(".tabbar").addEventListener("click", (e) => {
    const b = e.target.closest("[data-view]");
    if (!b) return;
    if (b.dataset.view === "home" && current && !current.done) return show("reading");
    show(b.dataset.view);
  });
  $("#btn-back").onclick = () => { current = null; show("home"); };
  $("#btn-again").onclick = () => { current = null; show("home"); };

  // ── Случайность ──
  function rand(n) {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % n;
  }
  function draw(n) {
    const deck = CARDS.map((c) => c.id);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck.slice(0, n).map((id) => ({ id, rev: rand(100) < 45 })); // 45% перевёрнутых
  }

  // ── Расклад ──
  let current = null;

  function startReading(key) {
    const spread = SPREADS[key];
    const question = $("#question").value.trim();
    current = { key, spread, question, cards: draw(spread.positions.length), opened: 0, done: false };

    $("#shuffle").classList.remove("hidden");
    // заранее подгружаем картинки, пока идёт перемешивание
    current.cards.forEach((c) => { new Image().src = byId[c.id].img; });

    setTimeout(() => {
      $("#shuffle").classList.add("hidden");
      renderReading();
      show("reading");
    }, 1500);
  }

  function renderReading() {
    const { spread, question, cards } = current;
    $("#reading-title").textContent = spread.title;
    $("#reading-question").textContent = question ? "«" + question + "»" : "";
    $("#reading-hint").classList.remove("hidden");
    $("#yesno").classList.add("hidden");
    $("#interpretations").innerHTML = "";
    $("#btn-again").classList.add("hidden");

    const n = cards.length;
    const table = $("#table");
    table.className = "table " + (n === 1 ? "n1" : n <= 3 ? "n3" : "n10");
    table.innerHTML = cards.map((c, i) => {
      const card = byId[c.id];
      return `<div class="slot">
        <div class="card${c.rev ? " reversed" : ""}" data-i="${i}" style="animation-delay:${i * 0.12}s">
          <div class="card-inner">
            <div class="face back"></div>
            <div class="face front"><img src="${card.img}" alt="${card.name}"></div>
          </div>
        </div>
        ${n > 1 ? `<span class="pos">${i + 1}. ${spread.positions[i]}</span>` : ""}
      </div>`;
    }).join("");
  }

  $("#table").addEventListener("click", (e) => {
    const el = e.target.closest(".card");
    if (!el || !current) return;
    const i = +el.dataset.i;
    const c = current.cards[i];
    if (el.classList.contains("flipped")) return openModal(c.id);
    el.classList.add("flipped");
    if (navigator.vibrate) navigator.vibrate(15);
    current.opened++;
    setTimeout(() => addInterpretation(i), 450);
    if (current.opened === current.cards.length) finish();
  });

  function addInterpretation(i) {
    const c = current.cards[i];
    const card = byId[c.id];
    const pos = current.spread.positions[i];
    const div = document.createElement("div");
    div.className = "interp";
    div.dataset.i = i;
    div.innerHTML = `
      <div class="label">${current.cards.length > 1 ? i + 1 + ". " + pos : pos}</div>
      <h3>${card.name} ${c.rev ? '<span class="rev-tag">· перевёрнута</span>' : ""}</h3>
      <div class="keys">${card.keys}</div>
      <p>${c.rev ? card.rev : card.up}</p>`;
    // держим порядок по позициям
    const box = $("#interpretations");
    const after = [...box.children].find((x) => +x.dataset.i > i);
    box.insertBefore(div, after || null);
  }

  function finish() {
    current.done = true;
    $("#reading-hint").classList.add("hidden");
    setTimeout(() => {
      if (current.key === "yesno") renderYesNo();
      $("#btn-again").classList.remove("hidden");
    }, 600);
    saveHistory();
  }

  function renderYesNo() {
    const c = current.cards[0];
    const yn = byId[c.id].yn;
    let big, small;
    if (yn === "y" && !c.rev) [big, small] = ["Да", "Карта отвечает утвердительно"];
    else if (yn === "y") [big, small] = ["Скорее да", "Но на пути есть препятствия"];
    else if (yn === "n" && !c.rev) [big, small] = ["Нет", "Карта советует не торопиться"];
    else if (yn === "n") [big, small] = ["Скорее нет", "Хотя ситуация может измениться"];
    else [big, small] = ["Неясно", "Ответ пока скрыт — спроси позже или переформулируй вопрос"];
    const box = $("#yesno");
    box.innerHTML = `<span class="big">${big}</span><span class="muted">${small}</span>`;
    box.classList.remove("hidden");
  }

  // ── История ──
  const HKEY = "tarot-history";
  const loadHistory = () => { try { return JSON.parse(localStorage.getItem(HKEY)) || []; } catch { return []; } };
  function saveHistory() {
    const h = loadHistory();
    h.unshift({ t: Date.now(), key: current.key, q: current.question, cards: current.cards });
    localStorage.setItem(HKEY, JSON.stringify(h.slice(0, 50)));
  }
  function renderHistory() {
    const h = loadHistory();
    const list = $("#history-list");
    $("#btn-clear").classList.toggle("hidden", !h.length);
    if (!h.length) { list.innerHTML = `<p class="empty">Здесь будут твои расклады ✦</p>`; return; }
    list.innerHTML = h.map((r, idx) => {
      const d = new Date(r.t).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
      const names = r.cards.map((c) => byId[c.id].name + (c.rev ? " (перев.)" : "")).join(", ");
      return `<div class="hist" data-idx="${idx}">
        <div class="date">${d}</div>
        <h3>${SPREADS[r.key].title}</h3>
        ${r.q ? `<div class="q">«${escapeHtml(r.q)}»</div>` : ""}
        <div class="thumbs">${r.cards.map((c) => `<img src="${byId[c.id].img}" class="${c.rev ? "rev" : ""}" data-id="${c.id}" alt="">`).join("")}</div>
        <div class="muted" style="font-size:13px;margin-top:6px">${names}</div>
      </div>`;
    }).join("");
  }
  $("#history-list").addEventListener("click", (e) => {
    const img = e.target.closest("img[data-id]");
    if (img) openModal(img.dataset.id);
  });
  $("#btn-clear").onclick = () => {
    if (confirm("Удалить всю историю раскладов?")) { localStorage.removeItem(HKEY); renderHistory(); }
  };
  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  // ── Колода ──
  function renderDeck(filter) {
    const list = CARDS.filter((c) => filter === "all" || c.suit === filter);
    $("#deck-grid").innerHTML = list.map((c) =>
      `<button class="deck-item" data-id="${c.id}"><img loading="lazy" src="${c.img}" alt="">${c.name}</button>`
    ).join("");
  }
  $("#filters").addEventListener("click", (e) => {
    const b = e.target.closest("[data-f]");
    if (!b) return;
    document.querySelectorAll(".chip").forEach((x) => x.classList.toggle("active", x === b));
    renderDeck(b.dataset.f);
  });
  $("#deck-grid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-id]");
    if (b) openModal(b.dataset.id);
  });
  renderDeck("all");

  // ── Описание карты ──
  function openModal(id) {
    const c = byId[id];
    $("#modal-img").src = c.img;
    $("#modal-img").alt = c.name;
    $("#modal-name").textContent = c.name;
    $("#modal-keys").textContent = c.keys;
    $("#modal-up").textContent = c.up;
    $("#modal-rev").textContent = c.rev;
    $("#modal").classList.remove("hidden");
    $("#modal").scrollTop = 0;
  }
  const closeModal = () => $("#modal").classList.add("hidden");
  $("#modal-close").onclick = closeModal;
  $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });

  // ── Офлайн-режим ──
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
