/* ==========================================================
   四象日记 · 数据层
   1) 本地：localStorage，永远可用
   2) 云端：Supabase（线上走 /api/diary 后端函数，本机可直连）
   ========================================================== */

const LS_ENTRIES = "sixiang_diary_entries_v1";
const LS_PROFILE = "sixiang_diary_profile_v1";

const CATS = [
  { id: "food",    name: "餐饮",  emoji: "🍜" },
  { id: "drink",   name: "奶茶",  emoji: "🧋" },
  { id: "traffic", name: "交通",  emoji: "🚌" },
  { id: "daily",   name: "日用",  emoji: "🧴" },
  { id: "study",   name: "学习",  emoji: "📚" },
  { id: "fun",     name: "娱乐",  emoji: "🎬" },
  { id: "health",  name: "看病",  emoji: "💊" },
  { id: "social",  name: "人情",  emoji: "🎁" },
  { id: "other",   name: "其他",  emoji: "🫧" }
];

const MOODS = ["😊 开心", "🥰 满足", "😌 平静", "😐 一般", "😪 疲惫", "😢 低落", "😤 烦躁"];

/* ---------------- 日期工具 ---------------- */
function pad2(n) { return String(n).padStart(2, "0"); }

function toDateKey(d) {
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}

function todayKey() { return toDateKey(new Date()); }

function shiftDay(key, delta) {
  const p = key.split("-").map(Number);
  const d = new Date(p[0], p[1] - 1, p[2] + delta);
  return toDateKey(d);
}

function parseKey(key) {
  const p = key.split("-").map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}

const WEEK_CN = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

function seasonOf(date) {
  const m = date.getMonth() + 1;
  return m >= 3 && m <= 5 ? "春" : m >= 6 && m <= 8 ? "夏" : m >= 9 && m <= 11 ? "秋" : "冬";
}

function dayOfYear(date) {
  const start = new Date(date.getFullYear(), 0, 1);
  return Math.floor((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86400000) + 1;
}

/* ---------------- 数据结构 ---------------- */
function emptyEntry(date) {
  return {
    entry_date: date,
    meals: "",
    todos: [],
    thoughts: "",
    expenses: [],
    mood: "",
    summary: "",
    updated_at: new Date().toISOString()
  };
}

/* ---------------- 本地存储 ---------------- */
const Local = {
  all() {
    try {
      const raw = localStorage.getItem(LS_ENTRIES);
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === "object" ? obj : {};
    } catch (e) {
      console.warn("本地数据读取失败", e);
      return {};
    }
  },
  saveAll(map) {
    localStorage.setItem(LS_ENTRIES, JSON.stringify(map));
  },
  get(date) {
    const map = Local.all();
    return map[date] ? map[date] : emptyEntry(date);
  },
  put(entry, silent) {
    const map = Local.all();
    map[entry.entry_date] = entry;
    Local.saveAll(map);
    if (!silent) Store.emit("change", entry);
  },
  clear() { localStorage.removeItem(LS_ENTRIES); },
  profile() {
    try {
      return JSON.parse(localStorage.getItem(LS_PROFILE) || "{}") || {};
    } catch (e) { return {}; }
  },
  saveProfile(p) { localStorage.setItem(LS_PROFILE, JSON.stringify(p)); }
};

/* ---------------- Supabase 访问 ----------------
   线上（Vercel）走 api 模式：前端只请求本站的 /api/diary，
   由后端函数读取环境变量 SUPABASE_URL / SUPABASE_ANON_KEY 去访问数据库。
   这样密钥只存在服务端，不会出现在 GitHub 仓库里。

   本机调试可以走 direct 模式：在 config.js 里填 url 和 key，
   直接请求 Supabase REST（不要提交到公开仓库）。
   ---------------------------------------------------------- */
function isLocalHost() {
  const h = location.hostname;
  return location.protocol === "file:" || h === "" || h === "localhost" || h === "127.0.0.1" || h === "0.0.0.0";
}

const Cloud = {
  get mode() {
    const c = window.SIXIANG_CONFIG || {};
    if (c.supabaseUrl && c.supabaseKey) return "direct";
    if (c.apiBase && !isLocalHost()) return "api";
    return "off";
  },
  get enabled() {
    return this.mode !== "off";
  },
  apiBase() {
    const c = window.SIXIANG_CONFIG || {};
    return String(c.apiBase || "/api/diary").replace(/\/+$/, "");
  },
  directBase() {
    const c = window.SIXIANG_CONFIG || {};
    return String(c.supabaseUrl).replace(/\/+$/, "") + "/rest/v1/" + (c.table || "diary_entries");
  },
  directHeaders() {
    const c = window.SIXIANG_CONFIG || {};
    return {
      "apikey": c.supabaseKey,
      "Authorization": "Bearer " + c.supabaseKey,
      "Content-Type": "application/json"
    };
  },
  hint(text, status) {
    if (String(text).indexOf("SUPABASE_NOT_CONFIGURED") >= 0) {
      return "服务端还没配置 SUPABASE_URL / SUPABASE_ANON_KEY";
    }
    return "云端请求失败 " + status + " " + String(text).slice(0, 160);
  },

  /* 拉全部记录 */
  async fetchAll() {
    if (this.mode === "api") {
      const res = await fetch(this.apiBase() + "?select=*", { cache: "no-store" });
      const text = await res.text();
      if (!res.ok) throw new Error(this.hint(text, res.status));
      const rows = JSON.parse(text || "[]");
      return Array.isArray(rows) ? rows : [];
    }
    const res = await fetch(this.directBase() + "?select=*&order=entry_date.asc", {
      headers: this.directHeaders()
    });
    if (!res.ok) throw new Error("云端读取失败 " + res.status + " " + (await res.text()).slice(0, 160));
    return await res.json();
  },

  /* 写入或更新一条（按 entry_date 去重） */
  async upsert(entry) {
    const body = {
      entry_date: entry.entry_date,
      meals: entry.meals || "",
      todos: entry.todos || [],
      thoughts: entry.thoughts || "",
      expenses: entry.expenses || [],
      mood: entry.mood || "",
      summary: entry.summary || "",
      updated_at: new Date().toISOString()
    };
    if (this.mode === "api") {
      const res = await fetch(this.apiBase(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error(this.hint(await res.text(), res.status));
      return true;
    }
    const res = await fetch(this.directBase() + "?on_conflict=entry_date", {
      method: "POST",
      headers: Object.assign({}, this.directHeaders(), { "Prefer": "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error("云端写入失败 " + res.status + " " + (await res.text()).slice(0, 160));
    return true;
  },

  async remove(date) {
    const q = "?entry_date=eq." + encodeURIComponent(date);
    if (this.mode === "api") {
      const res = await fetch(this.apiBase() + q, { method: "DELETE" });
      if (!res.ok) throw new Error(this.hint(await res.text(), res.status));
      return true;
    }
    const res = await fetch(this.directBase() + q, {
      method: "DELETE",
      headers: this.directHeaders()
    });
    if (!res.ok) throw new Error("云端删除失败 " + res.status);
    return true;
  }
};

/* ---------------- Store：统一入口 ---------------- */
const Store = {
  entries: {},
  listeners: {},

  init() {
    this.entries = Local.all();
  },

  on(evt, fn) { (this.listeners[evt] = this.listeners[evt] || []).push(fn); },
  emit(evt, payload) { (this.listeners[evt] || []).forEach((fn) => { try { fn(payload); } catch (e) { console.error(e); } }); },

  get(date) {
    return this.entries[date] ? JSON.parse(JSON.stringify(this.entries[date])) : emptyEntry(date);
  },

  has(date) {
    const e = this.entries[date];
    if (!e) return false;
    return !!(e.meals || e.thoughts || (e.todos && e.todos.length) || (e.expenses && e.expenses.length) || e.summary || e.mood);
  },

  save(entry) {
    entry.updated_at = new Date().toISOString();
    this.entries[entry.entry_date] = entry;
    Local.put(entry, true);
    this.emit("change", entry);
  },

  /* 用云端数据合并（最后编辑时间更晚的胜出） */
  mergeFromCloud(rows) {
    let changed = 0;
    rows.forEach((row) => {
      const incoming = {
        entry_date: row.entry_date,
        meals: row.meals || "",
        todos: Array.isArray(row.todos) ? row.todos : [],
        thoughts: row.thoughts || "",
        expenses: Array.isArray(row.expenses) ? row.expenses : [],
        mood: row.mood || "",
        summary: row.summary || "",
        updated_at: row.updated_at || new Date().toISOString()
      };
      const local = this.entries[incoming.entry_date];
      if (!local || String(incoming.updated_at) >= String(local.updated_at || "")) {
        this.entries[incoming.entry_date] = incoming;
        changed++;
      }
    });
    if (changed) {
      Local.saveAll(this.entries);
      this.emit("change", null);
    }
    return changed;
  },

  /* 把本地有、云端没有的记录推上去 */
  async pushLocalNewer(onStep) {
    const list = Object.values(this.entries).filter((e) => this.has(e.entry_date));
    for (const e of list) {
      if (onStep) onStep(e);
      await Cloud.upsert(e);
    }
    return list.length;
  },

  dates() {
    return Object.keys(this.entries).sort();
  }
};
