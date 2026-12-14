/* ============================================================
   treehole.js — 树洞页（/treehole/）：匿名投递 + 公开列表
   存储：Supabase 表 treehole_posts（匿名角色只允许 select / insert）
   ============================================================ */

(() => {
  /* ---------- 配置：Supabase → Project Settings → API ---------- */
  const SUPA_URL = "https://znhrwlvklxghszjtexsd.supabase.co";
  const SUPA_KEY = "sb_publishable_ypmDLyFG3vEeKHaX8_qWeA_qeqGuvV0"; // publishable key（浏览器可公开，RLS 管权限）

  const TABLE = "treehole_posts";
  const LIMIT = 200;
  const COOL = 20000;
  const STORE = "hh-treehole-at";

  const $ = (s, r = document) => r.querySelector(s);

  const form = $("#th-form");
  const text = $("#th-text");
  const btn = $("#th-send");
  const status = $("#th-status");
  const len = $("#th-len");
  const feed = $("#th-feed");
  const countEl = $("#th-count");
  const emptyEl = $("#th-empty");
  const errorEl = $("#th-error");
  const refreshBtn = $("#th-refresh");

  const say = (msg, kind) => {
    status.textContent = msg;
    status.className = "th-status" + (kind ? " is-" + kind : "");
  };

  const headers = (extra) => ({
    apikey: SUPA_KEY,
    Authorization: `Bearer ${SUPA_KEY}`,
    ...(extra || {}),
  });

  const api = (query, opts = {}) =>
    fetch(`${SUPA_URL}/rest/v1/${query}`, { ...opts, headers: headers(opts.headers) });

  const lastSent = () => {
    try {
      return Number(localStorage.getItem(STORE) || 0);
    } catch (e) {
      return 0;
    }
  };
  const markSent = () => {
    try {
      localStorage.setItem(STORE, String(Date.now()));
    } catch (e) {}
  };

  const shortNo = (id) => {
    const n = Number(id) || 0;
    return "匿名 #" + n.toString(36).toUpperCase().padStart(4, "0");
  };

  const ago = (iso) => {
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) return "";
    const d = Math.max(0, Date.now() - t);
    const m = Math.floor(d / 60000);
    if (m < 1) return "刚刚";
    if (m < 60) return m + " 分钟前";
    const h = Math.floor(m / 60);
    if (h < 24) return h + " 小时前";
    const day = Math.floor(h / 24);
    if (day < 30) return day + " 天前";
    return new Date(t).toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
  };

  function makePost(row, isNew) {
    const li = document.createElement("li");
    li.className = "th-post" + (isNew ? " is-new" : "");
    li.dataset.id = row.id;

    const body = document.createElement("p");
    body.className = "th-post-body";
    body.textContent = row.body;

    const meta = document.createElement("div");
    meta.className = "th-post-meta";
    const no = document.createElement("span");
    no.className = "th-post-no";
    no.textContent = shortNo(row.id);
    const time = document.createElement("time");
    time.className = "th-time";
    time.dateTime = row.created_at;
    time.dataset.at = row.created_at;
    time.textContent = ago(row.created_at);
    meta.append(no, time);

    li.append(body, meta);
    return li;
  }

  const setCount = (n) => {
    countEl.textContent = n ? `共 ${n} 条` : "";
  };

  function render(rows) {
    feed.textContent = "";
    errorEl.hidden = true;
    emptyEl.hidden = rows.length > 0;
    rows.forEach((row) => feed.appendChild(makePost(row, false)));
    setCount(rows.length);
  }

  function fail(msg) {
    feed.textContent = "";
    emptyEl.hidden = true;
    errorEl.hidden = false;
    errorEl.textContent = msg;
    countEl.textContent = "";
  }

  /* 每 60 秒刷新一次相对时间 */
  window.setInterval(() => {
    document.querySelectorAll(".th-time").forEach((el) => {
      el.textContent = ago(el.dataset.at);
    });
  }, 60000);

  async function load() {
    if (!SUPA_URL || !SUPA_KEY) {
      fail("树洞后端还没接上（缺 Supabase 配置），稍后再来。");
      return;
    }
    try {
      const res = await api(`${TABLE}?select=id,body,created_at&order=created_at.desc&limit=${LIMIT}`);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json();
      render(Array.isArray(rows) ? rows : []);
    } catch (e) {
      fail("纸条没加载出来，网络不太好？点右上角「刷新」再试一次。");
    }
  }

  text.addEventListener("input", () => {
    len.textContent = text.value.length;
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (form.hp && form.hp.value) return; // 蜜罐
    const body = text.value.replace(/\r/g, "").trim();
    if (body.length < 2) {
      say("至少写两个字再扔。", "err");
      text.focus();
      return;
    }
    if (body.length > 300) {
      say("超过 300 字了，砍一点。", "err");
      text.focus();
      return;
    }
    if (!SUPA_URL || !SUPA_KEY) {
      say("树洞后端还没接上，稍后再试。", "err");
      return;
    }
    const wait = COOL - (Date.now() - lastSent());
    if (wait > 0) {
      say(`刚扔过一张，${Math.ceil(wait / 1000)} 秒后再来。`, "err");
      return;
    }

    const old = btn.textContent;
    btn.disabled = true;
    btn.textContent = "投递中…";
    say("");
    try {
      const res = await api(TABLE, {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify({ body }),
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json();
      const row = Array.isArray(rows) ? rows[0] : rows;
      if (!row || !row.id) throw new Error("empty response");

      markSent();
      form.reset();
      len.textContent = "0";
      emptyEl.hidden = true;
      errorEl.hidden = true;
      const li = makePost(row, true);
      feed.prepend(li);
      setCount(feed.children.length);
      say("扔进去了，已经挂在树上。", "ok");
    } catch (err) {
      say("没扔进去，稍后再试一次。", "err");
    } finally {
      btn.disabled = false;
      btn.textContent = old;
    }
  });

  refreshBtn.addEventListener("click", () => {
    say("");
    load();
  });

  load();
})();
