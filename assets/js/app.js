/* ==========================================================
   四象日记 · 界面与交互
   ========================================================== */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel));

const state = {
  date: todayKey(),
  view: "today",
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(),
  walletYear: new Date().getFullYear(),
  walletMonth: new Date().getMonth(),
  picked: null,
  cloud: "unknown",   // unknown | connected | failed | off
  saving: false
};

let saveTimer = null;
let toastTimer = null;

/* ---------------- 小工具 ---------------- */
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1900);
}

function money(n) {
  const v = Number(n) || 0;
  return "¥" + v.toFixed(2).replace(/\.00$/, "");
}

function setSync(text, mode) {
  $("#syncText").textContent = text;
  const pill = $("#syncPill");
  pill.classList.remove("is-saving", "is-error", "is-cloud");
  if (mode === "saving") pill.classList.add("is-saving");
  if (mode === "error") pill.classList.add("is-error");
  if (mode === "cloud") pill.classList.add("is-cloud");
}

function flashSaveNote(text) {
  const n = $("#saveNote");
  n.textContent = text;
  n.classList.add("show");
  setTimeout(() => n.classList.remove("show"), 1600);
}

/* ---------------- 当前这一天 ---------------- */
function currentEntry() { return Store.get(state.date); }

function applyEntry(entry) {
  $("#mealsInput").value = entry.meals || "";
  $("#thoughtsInput").value = entry.thoughts || "";
  $("#summaryInput").value = entry.summary || "";
  renderTodos(entry);
  renderExpenses(entry);
  renderMood(entry.mood);
  updateCounters(entry);
  updateBadges(entry);
}

function updateCounters(entry) {
  const mealsLen = (entry.meals || "").replace(/\s/g, "").length;
  const thinkLen = (entry.thoughts || "").replace(/\s/g, "").length;
  $("#mealsCount").textContent = mealsLen + " 字";
  $("#thoughtsCount").textContent = thinkLen + " 字";
  if (entry.mood) {
    $("#mindMood").textContent = "今天的心情：" + entry.mood;
  } else {
    $("#mindMood").textContent = "还没有心情";
  }
}

function updateBadges(entry) {
  $("#mealBadge").textContent = (entry.meals || "").trim() ? "已记" : "空";
  $("#doBadge").textContent = (entry.todos || []).length ? (doneCount(entry) + "/" + entry.todos.length) : "空";
  $("#mindBadge").textContent = (entry.thoughts || "").trim() ? "已记" : "空";
  const total = (entry.expenses || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
  $("#dayTotal").textContent = money(total);
  $("#expenseCount").textContent = (entry.expenses || []).length + " 笔";
  $("#doProgress").textContent = "完成 " + doneCount(entry) + " / " + (entry.todos || []).length;
}

function doneCount(entry) {
  return (entry.todos || []).filter((t) => t.done).length;
}

/* ---------------- 待办 ---------------- */
function renderTodos(entry) {
  const ul = $("#todoList");
  const list = entry.todos || [];
  if (!list.length) {
    ul.innerHTML = '<li class="empty-line">还没有记录，先写一件小事吧 🌱</li>';
    return;
  }
  ul.innerHTML = list.map((t, i) =>
    '<li class="' + (t.done ? "done" : "") + '" data-i="' + i + '">' +
      '<button class="tick" data-act="tick" aria-label="打勾"></button>' +
      '<span class="t-text">' + escapeHtml(t.text) + '</span>' +
      '<button class="t-del" data-act="del" aria-label="删除">×</button>' +
    '</li>'
  ).join("");
}

function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/* ---------------- 记账 ---------------- */
function renderExpenses(entry) {
  const ul = $("#expenseList");
  const list = (entry.expenses || []).slice().reverse();
  if (!list.length) {
    ul.innerHTML = '<li class="empty-line">今天还没有花钱记录 🍃</li>';
    return;
  }
  ul.innerHTML = list.map((x) => {
    const cat = CATS.find((c) => c.id === x.cat) || CATS[CATS.length - 1];
    return '<li>' +
      '<span class="e-cat">' + cat.emoji + " " + cat.name + '</span>' +
      '<span class="e-note">' + (x.note ? escapeHtml(x.note) : "未写备注") + '</span>' +
      '<span class="e-amt">' + money(x.amount) + '</span>' +
      '<button class="e-del" data-id="' + x.id + '" aria-label="删除">×</button>' +
    '</li>';
  }).join("");
}

/* ---------------- 心情 ---------------- */
function renderMood(mood) {
  $$("#moodPicker button").forEach((b) => {
    b.classList.toggle("is-on", b.dataset.mood === mood);
  });
}

/* ---------------- 日期标题 ---------------- */
function renderDayTitle() {
  const d = parseKey(state.date);
  $("#dayNumber").textContent = (d.getMonth() + 1) + "月" + d.getDate() + "日";
  const tag = seasonOf(d) + " · 今年第 " + dayOfYear(d) + " 天";
  $("#daySub").textContent = WEEK_CN[d.getDay()] + " · " + tag + (state.date === todayKey() ? " · 今天" : "");
}

/* ---------------- 日历 ---------------- */
function monthDays(y, m) { return new Date(y, m + 1, 0).getDate(); }

function renderCalendar() {
  const y = state.calYear, m = state.calMonth;
  $("#monthLabel").textContent = y + "年" + (m + 1) + "月";

  const first = new Date(y, m, 1).getDay();
  const total = monthDays(y, m);
  const cells = [];

  ["日", "一", "二", "三", "四", "五", "六"].forEach((w) => {
    cells.push('<div class="cal-cell head">' + w + "</div>");
  });
  for (let i = 0; i < first; i++) cells.push('<div class="cal-cell blank"></div>');

  for (let d = 1; d <= total; d++) {
    const key = y + "-" + pad2(m + 1) + "-" + pad2(d);
    const e = Store.entries[key];
    let filled = 0;
    if (e) {
      if ((e.meals || "").trim()) filled++;
      if ((e.todos || []).length) filled++;
      if ((e.thoughts || "").trim()) filled++;
      if ((e.expenses || []).length) filled++;
    }
    const cls = ["cal-cell"];
    if (filled) cls.push("has-" + filled);
    if (key === todayKey()) cls.push("is-today");
    if (key === state.picked) cls.push("is-pick");
    const dots = filled ? '<span class="dots">' + "<i></i>".repeat(filled) + "</span>" : "";
    cells.push('<div class="' + cls.join(" ") + '" data-date="' + key + '">' + d + dots + "</div>");
  }

  $("#calendar").innerHTML = cells.join("");
  renderThoughtWall();
}

function renderDayDetail(key) {
  const box = $("#dayDetail");
  if (!key) {
    box.innerHTML = '<p class="empty-tip">点日历上的某一天，就能看到那天的四个格子。</p>';
    return;
  }
  const e = Store.get(key);
  const d = parseKey(key);
  const total = (e.expenses || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const parts = [];

  parts.push("<h3>" + (d.getMonth() + 1) + "月" + d.getDate() + "日</h3>");
  parts.push('<p class="d-sub">' + WEEK_CN[d.getDay()] + " · " + seasonOf(d) + "天" + (e.mood ? " · " + e.mood : "") + "</p>");

  if (e.summary) parts.push('<div class="d-block"><h4>今天的一句话</h4><p>' + escapeHtml(e.summary) + "</p></div>");
  parts.push('<div class="d-block"><h4>🍚 吃了什么</h4><p>' + (e.meals ? escapeHtml(e.meals) : "（没有记录）") + "</p></div>");

  if ((e.todos || []).length) {
    parts.push('<div class="d-block"><h4>🌿 做了什么</h4><ul>' +
      e.todos.map((t) => "<li>" + (t.done ? "✓ " : "· ") + escapeHtml(t.text) + "</li>").join("") + "</ul></div>");
  } else {
    parts.push('<div class="d-block"><h4>🌿 做了什么</h4><p>（没有记录）</p></div>');
  }

  parts.push('<div class="d-block"><h4>💭 碎碎念</h4><p>' + (e.thoughts ? escapeHtml(e.thoughts) : "（没有记录）") + "</p></div>");
  parts.push('<div class="d-block"><h4>🧾 记账簿</h4><p>' +
    ((e.expenses || []).length
      ? e.expenses.map((x) => {
          const cat = CATS.find((c) => c.id === x.cat) || CATS[CATS.length - 1];
          return cat.emoji + " " + cat.name + " " + money(x.amount) + (x.note ? "（" + escapeHtml(x.note) + "）" : "");
        }).join("<br>") + "<br><b>合计 " + money(total) + "</b>"
      : "（没有记录）") + "</p></div>");

  box.innerHTML = parts.join("");
}

function renderThoughtWall() {
  const y = state.calYear, m = state.calMonth;
  const prefix = y + "-" + pad2(m + 1);
  const list = Object.keys(Store.entries)
    .filter((k) => k.indexOf(prefix) === 0 && (Store.entries[k].thoughts || "").trim())
    .sort()
    .reverse();

  const box = $("#thoughtWall");
  if (!list.length) {
    box.innerHTML = '<p class="empty-tip">这个月还没有留下文字。</p>';
    return;
  }
  box.innerHTML = list.slice(0, 12).map((k) => {
    const e = Store.entries[k];
    const d = parseKey(k);
    return '<div class="note-card"><time>' + (d.getMonth() + 1) + "月" + d.getDate() + "日 " + (e.mood || "") + "</time>" +
      escapeHtml(e.thoughts) + "</div>";
  }).join("");
}

/* ---------------- 小账本 ---------------- */
function monthExpenses(y, m) {
  const prefix = y + "-" + pad2(m + 1);
  const rows = [];
  Object.keys(Store.entries).forEach((k) => {
    if (k.indexOf(prefix) !== 0) return;
    (Store.entries[k].expenses || []).forEach((x) => rows.push(Object.assign({ date: k }, x)));
  });
  return rows.sort((a, b) => (a.date < b.date ? 1 : -1));
}

function renderWallet() {
  const y = state.walletYear, m = state.walletMonth;
  $("#walletMonth").textContent = y + "年" + (m + 1) + "月";
  $("#walletSub").textContent = "本月 " + (m + 1) + " 月，花了多少、花在哪儿";

  const rows = monthExpenses(y, m);
  const total = rows.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const days = monthDays(y, m);
  const dayCount = new Set(rows.map((r) => r.date)).size || 0;

  $("#statTotal").textContent = money(total);
  $("#statCount").textContent = rows.length + " 笔";
  $("#statAvg").textContent = money(dayCount ? total / dayCount : 0);

  const byCat = {};
  rows.forEach((r) => { byCat[r.cat] = (byCat[r.cat] || 0) + (Number(r.amount) || 0); });
  const catSorted = Object.keys(byCat).map((id) => ({ id: id, sum: byCat[id] })).sort((a, b) => b.sum - a.sum);
  $("#statTop").textContent = catSorted.length
    ? ((CATS.find((c) => c.id === catSorted[0].id) || { name: "其他" }).name)
    : "—";

  const maxCat = catSorted.length ? catSorted[0].sum : 0;
  $("#catBars").innerHTML = catSorted.length
    ? catSorted.map((c) => {
        const cat = CATS.find((x) => x.id === c.id) || CATS[CATS.length - 1];
        const pct = maxCat ? Math.max(6, Math.round((c.sum / maxCat) * 100)) : 0;
        return '<li><div class="cb-top"><span>' + cat.emoji + " " + cat.name + '</span><b>' + money(c.sum) + "</b></div>" +
          '<div class="cb-track"><div class="cb-fill" style="width:' + pct + '%"></div></div></li>';
      }).join("")
    : '<li class="empty-line">还没有数据</li>';

  const daily = new Array(days).fill(0);
  rows.forEach((r) => { daily[parseInt(r.date.slice(8), 10) - 1] += Number(r.amount) || 0; });
  const maxDay = Math.max.apply(null, daily.concat([1]));
  $("#dayBars").innerHTML = daily.map((v, i) =>
    '<div class="bar-wrap" title="' + (i + 1) + "日 " + money(v) + '">' +
      '<div class="bar' + (v ? "" : " zero") + '" style="height:' + Math.round((v / maxDay) * 118) + 'px"></div>' +
      (days > 20 && (i + 1) % 5 !== 1 ? "" : '<span class="bar-label">' + (i + 1) + "</span>") +
    "</div>"
  ).join("");

  $("#ledger").innerHTML = rows.length
    ? rows.map((r) => {
        const cat = CATS.find((x) => x.id === r.cat) || CATS[CATS.length - 1];
        const d = parseKey(r.date);
        return '<li><span class="l-date">' + (d.getMonth() + 1) + "/" + d.getDate() + '</span>' +
          '<span class="l-cat">' + cat.emoji + " " + cat.name + '</span>' +
          '<span class="l-note">' + (r.note ? escapeHtml(r.note) : "未写备注") + '</span>' +
          '<span class="l-amt">' + money(r.amount) + "</span></li>";
      }).join("")
    : '<li class="empty-line">这个月还没有账目。</li>';
}

/* ---------------- 我的 ---------------- */
function renderMe() {
  const profile = Local.profile();
  $("#nicknameInput").value = profile.nickname || "";
  $("#avatar").textContent = (profile.nickname || "四").slice(0, 1);

  const dates = Store.dates().filter((k) => Store.has(k));
  const all = Object.values(Store.entries);
  let words = 0, totalMoney = 0;
  all.forEach((e) => {
    words += ((e.meals || "") + (e.thoughts || "") + (e.summary || "")).replace(/\s/g, "").length;
    (e.expenses || []).forEach((x) => { totalMoney += Number(x.amount) || 0; });
  });

  let streak = 0, best = 0, prev = null;
  dates.forEach((k) => {
    if (prev && shiftDay(prev, 1) === k) streak++; else streak = 1;
    best = Math.max(best, streak);
    prev = k;
  });

  $("#meDays").textContent = dates.length + " 天";
  $("#meWords").textContent = words + " 字";
  $("#meMoney").textContent = money(totalMoney);
  $("#meStreak").textContent = best + " 天";
  const start = profile.startedAt || (dates.length ? dates[0] : todayKey());
  $("#meStarted").textContent = "从 " + start.replace(/-/g, "/") + " 开始记录";

  const box = $("#cloudState");
  if (!Cloud.enabled) {
    box.textContent = "仅保存在本机浏览器（未填写 Supabase 配置）";
  } else if (state.cloud === "connected") {
    box.textContent = "已连接 Supabase 云端，数据会同时写进数据库";
  } else if (state.cloud === "failed") {
    box.textContent = "云端连接失败，数据仍安全保存在本机";
  } else {
    box.textContent = "已填写 Supabase 配置，正在检查…";
  }
}

/* ---------------- 视图切换 ---------------- */
function switchView(name) {
  state.view = name;
  $$(".view").forEach((v) => v.classList.toggle("is-active", v.id === "view-" + name));
  $$(".nav-btn").forEach((b) => b.classList.toggle("is-active", b.dataset.view === name));
  if (name === "review") { renderCalendar(); renderDayDetail(state.picked); }
  if (name === "wallet") renderWallet();
  if (name === "me") renderMe();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------------- 初始化 ---------------- */
function init() {
  Store.init();

  // 分类下拉
  $("#catInput").innerHTML = CATS.map((c) => '<option value="' + c.id + '">' + c.emoji + " " + c.name + "</option>").join("");

  // 心情
  $("#moodPicker").innerHTML = MOODS.map((m) => {
    const emoji = m.split(" ")[0];
    return '<button data-mood="' + m + '" title="' + m + '">' + emoji + "</button>";
  }).join("");

  // 文字输入自动保存
  const bindText = (sel, field, after) => {
    const el = $(sel);
    el.addEventListener("input", () => {
      const entry = currentEntry();
      entry[field] = el.value;
      Store.save(entry);
      updateCounters(entry);
      updateBadges(entry);
      scheduleCloud(entry);
      if (after) after(entry);
    });
  };

  bindText("#mealsInput", "meals");
  bindText("#thoughtsInput", "thoughts");
  bindText("#summaryInput", "summary", () => flashSaveNote("已记下 ✓"));

  // 心情选择
  $("#moodPicker").addEventListener("click", (ev) => {
    const btn = ev.target.closest("button");
    if (!btn) return;
    const entry = currentEntry();
    entry.mood = entry.mood === btn.dataset.mood ? "" : btn.dataset.mood;
    Store.save(entry);
    renderMood(entry.mood);
    updateCounters(entry);
    scheduleCloud(entry);
  });

  // 待办添加
  const addTodo = () => {
    const input = $("#todoInput");
    const text = input.value.trim();
    if (!text) { toast("先写点内容再添加哦"); return; }
    const entry = currentEntry();
    entry.todos = entry.todos || [];
    entry.todos.push({ text: text, done: false, id: Date.now() + "" + Math.floor(Math.random() * 1000) });
    input.value = "";
    Store.save(entry);
    renderTodos(entry);
    updateBadges(entry);
    scheduleCloud(entry);
  };
  $("#todoAdd").addEventListener("click", addTodo);
  $("#todoInput").addEventListener("keydown", (e) => { if (e.key === "Enter") addTodo(); });

  // 待办勾选 / 删除
  $("#todoList").addEventListener("click", (ev) => {
    const btn = ev.target.closest("button");
    if (!btn) return;
    const li = btn.closest("li");
    const i = parseInt(li.dataset.i, 10);
    const entry = currentEntry();
    if (btn.dataset.act === "tick") entry.todos[i].done = !entry.todos[i].done;
    if (btn.dataset.act === "del") entry.todos.splice(i, 1);
    Store.save(entry);
    renderTodos(entry);
    updateBadges(entry);
    scheduleCloud(entry);
  });

  // 记账
  const addExpense = () => {
    const amount = parseFloat($("#amountInput").value);
    if (!amount || amount <= 0) { toast("金额要大于 0 哦"); $("#amountInput").focus(); return; }
    const entry = currentEntry();
    entry.expenses = entry.expenses || [];
    entry.expenses.push({
      id: "e" + Date.now() + Math.floor(Math.random() * 100),
      amount: Math.round(amount * 100) / 100,
      cat: $("#catInput").value,
      note: $("#noteInput").value.trim(),
      created_at: new Date().toISOString()
    });
    $("#amountInput").value = "";
    $("#noteInput").value = "";
    Store.save(entry);
    renderExpenses(entry);
    updateBadges(entry);
    scheduleCloud(entry);
    toast("记好了 " + money(amount));
  };
  $("#expenseAdd").addEventListener("click", addExpense);
  $("#amountInput").addEventListener("keydown", (e) => { if (e.key === "Enter") addExpense(); });
  $("#noteInput").addEventListener("keydown", (e) => { if (e.key === "Enter") addExpense(); });

  $("#expenseList").addEventListener("click", (ev) => {
    const btn = ev.target.closest(".e-del");
    if (!btn) return;
    const entry = currentEntry();
    entry.expenses = (entry.expenses || []).filter((x) => x.id !== btn.dataset.id);
    Store.save(entry);
    renderExpenses(entry);
    updateBadges(entry);
    scheduleCloud(entry);
  });

  // 快捷 chips
  $("#mealChips").addEventListener("click", (ev) => {
    const btn = ev.target.closest(".chip");
    if (!btn) return;
    const ta = $("#mealsInput");
    const text = btn.dataset.fill;
    ta.value = (ta.value ? ta.value.replace(/\s*$/, "\n") : "") + text;
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
    const entry = currentEntry();
    entry.meals = ta.value;
    Store.save(entry);
    updateCounters(entry);
    updateBadges(entry);
    scheduleCloud(entry);
  });

  // 日期导航
  $("#prevDay").addEventListener("click", () => gotoDate(shiftDay(state.date, -1)));
  $("#nextDay").addEventListener("click", () => gotoDate(shiftDay(state.date, 1)));
  $("#todayBtn").addEventListener("click", () => gotoDate(todayKey()));

  // 主导航
  $("#nav").addEventListener("click", (ev) => {
    const btn = ev.target.closest(".nav-btn");
    if (btn) switchView(btn.dataset.view);
  });

  // 日历交互
  $("#prevMonth").addEventListener("click", () => {
    state.calMonth--;
    if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; }
    renderCalendar();
  });
  $("#nextMonth").addEventListener("click", () => {
    state.calMonth++;
    if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; }
    renderCalendar();
  });
  $("#calendar").addEventListener("click", (ev) => {
    const cell = ev.target.closest(".cal-cell[data-date]");
    if (!cell) return;
    state.picked = cell.dataset.date;
    renderCalendar();
    renderDayDetail(state.picked);
  });

  // 账本月份
  $("#walletPrev").addEventListener("click", () => {
    state.walletMonth--;
    if (state.walletMonth < 0) { state.walletMonth = 11; state.walletYear--; }
    renderWallet();
  });
  $("#walletNext").addEventListener("click", () => {
    state.walletMonth++;
    if (state.walletMonth > 11) { state.walletMonth = 0; state.walletYear++; }
    renderWallet();
  });

  // 昵称
  $("#nicknameInput").addEventListener("input", () => {
    const p = Local.profile();
    p.nickname = $("#nicknameInput").value.trim();
    p.startedAt = p.startedAt || todayKey();
    Local.saveProfile(p);
    $("#avatar").textContent = (p.nickname || "四").slice(0, 1);
  });

  // 同步
  $("#syncNow").addEventListener("click", () => manualSync(true));

  // 导出 / 导入 / 清空
  $("#exportBtn").addEventListener("click", () => {
    const data = { app: "四象日记", version: "1.0.0", exportedAt: new Date().toISOString(), entries: Store.entries, profile: Local.profile() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "四象日记备份-" + todayKey() + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("已导出备份文件");
  });

  $("#importInput").addEventListener("change", (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const incoming = data.entries || data;
        let n = 0;
        Object.keys(incoming).forEach((k) => {
          if (!incoming[k] || !incoming[k].entry_date) return;
          Store.entries[k] = incoming[k];
          n++;
        });
        Local.saveAll(Store.entries);
        if (data.profile) Local.saveProfile(data.profile);
        applyEntry(currentEntry());
        renderMe();
        toast("已导入 " + n + " 天的记录");
      } catch (e) {
        toast("文件格式不对，导入失败");
      }
      ev.target.value = "";
    };
    reader.readAsText(file);
  });

  $("#clearBtn").addEventListener("click", () => {
    if (!confirm("只清空这台设备上的记录，确定吗？（云端数据不会被删除）")) return;
    Local.clear();
    Store.entries = {};
    applyEntry(currentEntry());
    renderMe();
    toast("本机记录已清空");
  });

  // 别的地方改了数据，界面跟着刷新
  Store.on("change", () => {
    if (state.view === "review") { renderCalendar(); }
    if (state.view === "wallet") { renderWallet(); }
    if (state.view === "me") { renderMe(); }
  });

  // 首次使用写入起始日期
  const p = Local.profile();
  if (!p.startedAt) { p.startedAt = todayKey(); Local.saveProfile(p); }

  renderDayTitle();
  applyEntry(currentEntry());
  switchView("today");

  // 云端拉取
  if (Cloud.enabled) {
    setSync("连接云端中…", "saving");
    manualSync(false);
  } else {
    setSync("本地已保存");
  }
}

/* 文字输入时也要走云端（防抖后统一推送） */
function scheduleCloud(entry) {
  clearTimeout(saveTimer);
  setSync(Cloud.enabled ? "保存中…" : "本地已保存", "saving");
  saveTimer = setTimeout(async () => {
    if (!Cloud.enabled) { setSync("本地已保存"); return; }
    try {
      await Cloud.upsert(entry);
      setSync("云端已保存", "cloud");
      state.cloud = "connected";
    } catch (e) {
      console.warn(e);
      setSync("待同步（本地已存）", "error");
      state.cloud = "failed";
    }
  }, 800);
}

function gotoDate(key) {
  state.date = key;
  renderDayTitle();
  applyEntry(currentEntry());
  if (state.view !== "today") switchView("today");
}

async function manualSync(showToast) {
  if (!Cloud.enabled) {
    if (showToast) toast("还没填 Supabase 配置，数据先存在本机");
    return;
  }
  setSync("同步中…", "saving");
  try {
    const rows = await Cloud.fetchAll();
    const changed = Store.mergeFromCloud(rows);
    await Store.pushLocalNewer();
    state.cloud = "connected";
    setSync("云端已保存", "cloud");
    applyEntry(currentEntry());
    if (state.view === "review") { renderCalendar(); renderDayDetail(state.picked); }
    if (state.view === "wallet") renderWallet();
    if (state.view === "me") renderMe();
    if (showToast) toast(changed ? "已同步，云端有 " + changed + " 天更新" : "已经是最新的啦");
  } catch (e) {
    console.warn(e);
    state.cloud = "failed";
    setSync("云端连接失败", "error");
    if (showToast) toast("云端暂时连不上，数据仍在本机");
  }
}

document.addEventListener("DOMContentLoaded", init);
