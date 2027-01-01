/* ============================================================
   portfolio — app.js
   数据全部来自 data/*.json，改数据即可更新页面
   ============================================================ */

const BASE = document.body.dataset.base || "";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const _cache = {};
function loadJSON(path) {
  if (!_cache[path]) {
    _cache[path] = fetch(BASE + path, { cache: "no-cache" }).then((res) => {
      if (!res.ok) throw new Error(`${path} ${res.status}`);
      return res.json();
    });
  }
  return _cache[path];
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

// 素材的缩略图：图片取自身，视频取海报
function thumbOf(item) {
  if (item.type === "image" && item.file) return item.file;
  if (item.type === "video" && item.poster) return item.poster;
  return "";
}

// 隐藏素材：hidden: true 的条目平时不统计、不进列表；在素材库页输入密码解锁后（当前标签页）才显示
const VAULT_STORE = "hh-vault";
const VAULT_HASH = "a5a2b06b483e213516f476632e57d7562e4ddaa618a66f0b95c68108088b38f6"; // sha256
function vaultOpen() {
  try {
    return sessionStorage.getItem(VAULT_STORE) === "1";
  } catch (e) {
    return false;
  }
}
function setVault(on) {
  try {
    if (on) sessionStorage.setItem(VAULT_STORE, "1");
    else sessionStorage.removeItem(VAULT_STORE);
  } catch (e) {}
}
function hiddenCount(lib) {
  return ((lib && lib.items) || []).filter((it) => it.hidden).length;
}
function visibleItems(items) {
  const open = vaultOpen();
  return (items || []).filter((it) => !it.hidden || open);
}
function visibleLibs(libs) {
  const open = vaultOpen();
  return (libs || [])
    .filter((lib) => !lib.hidden || open)
    .map((lib) => ({ ...lib, items: visibleItems(lib.items) }));
}

/* ---------- 作品 ---------- */

function projectCard(p) {
  const links = (p.links || [])
    .filter((l) => l.url)
    .map((l) => {
      const href = /^https?:|^mailto:/i.test(l.url) ? l.url : BASE + l.url;
      return `<a class="btn${l.solid ? " btn--solid" : ""}" href="${esc(href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`;
    })
    .join("");

  const stack = (p.stack || [])
    .map((s) => `<span>${esc(s)}</span>`)
    .join("");

  const award = p.award
    ? `<span class="award">${esc(p.award)}</span>`
    : "";

  return `
    <article class="work" data-cat="${esc(p.category)}">
      <div class="work-side">
        <span class="work-num" aria-hidden="true">${esc(p.num)}</span>
        <span class="work-meta">${esc(p.kicker)}<br />${esc(p.year)}</span>
      </div>
      <div class="work-main">
        <h3>${esc(p.title)}</h3>
        ${award}
        <p>${esc(p.summary)}</p>
        <div class="stack">${stack}</div>
      </div>
      <div class="work-links">${links}</div>
    </article>`;
}

function renderProjects(data, activeCat = "全部") {
  const grid = $("#projects");
  if (!grid) return;
  const list = data.projects.filter(
    (p) => activeCat === "全部" || p.category === activeCat
  );
  if (list.length === 0) {
    grid.innerHTML = `
      <div class="empty">
        <strong>作品还在整理</strong>
        之后会陆续放上来。
      </div>`;
    grid.dataset.ready = "1";
    return;
  }
  grid.innerHTML = list.map(projectCard).join("");
  grid.dataset.ready = "1";
}

async function initProjects() {
  const filters = $("#filters");
  if (!filters) return;
  let data;
  try {
    data = await loadJSON("data/projects.json");
  } catch (e) {
    console.error(e);
    return;
  }

  filters.innerHTML = data.categories
    .map(
      (c) =>
        `<button class="filter" type="button" aria-pressed="${c === "全部"}" data-cat="${esc(c)}">${esc(c)}</button>`
    )
    .join("");

  // 作品少于 4 个时筛选没有意义，先不显示
  filters.hidden = data.projects.length < 4;

  renderProjects(data, "全部");

  filters.addEventListener("click", (ev) => {
    const btn = ev.target.closest(".filter");
    if (!btn) return;
    $$(".filter", filters).forEach((b) =>
      b.setAttribute("aria-pressed", String(b === btn))
    );
    renderProjects(data, btn.dataset.cat);
  });
}

/* ---------- 首页：素材墙与统计 ---------- */

async function initHome() {
  const wall = $("#hero-wall");
  const stat = $("#stat-assets");
  if (!wall && !stat) return;

  const data = await loadJSON("data/library.json");
  const libs = visibleLibs(data.libraries);

  if (stat) {
    stat.textContent = libs.reduce((n, l) => n + (l.items || []).length, 0);
  }

  if (!wall) return;

  // 每个库各自去重后排队，轮流取，凑满 6 张
  const pools = libs
    .map((lib) => {
      const seen = new Set();
      const list = [];
      for (const it of lib.items || []) {
        const src = thumbOf(it);
        if (!src || seen.has(src)) continue;
        seen.add(src);
        list.push({ src, title: it.title, slug: lib.slug, ai: lib.ai });
      }
      return list;
    })
    .filter((l) => l.length);

  const picks = [];
  let i = 0;
  while (picks.length < 6 && pools.some((p) => i < p.length)) {
    for (const p of pools) {
      if (p[i] && picks.length < 6) picks.push(p[i]);
    }
    i++;
  }

  wall.innerHTML = picks
    .map(
      (p) => `
      <a class="wall-tile" href="${BASE}library/${esc(p.slug)}/" aria-label="${esc(p.title)}">
        <img src="${BASE}${esc(p.src)}" alt="${esc(p.title)}" />
        ${p.ai ? `<span class="wall-tag">AI</span>` : ""}
      </a>`
    )
    .join("");
}

/* ---------- 素材库总览 ---------- */

async function initLibraryIndex() {
  // 首页由 home.js 渲染，这里跳过
  if (document.body.classList.contains("home")) return;
  const grid = $("#libraries");
  if (!grid) return;
  const data = await loadJSON("data/library.json");
  const unlocked = vaultOpen();
  grid.innerHTML = visibleLibs(data.libraries)
    .map((lib) => {
      const items = visibleItems(lib.items);
      const n = items.length;
      const hc = hiddenCount(lib);
      const lockTag = lib.hidden
        ? `<span class="lib-lock${unlocked ? " is-open" : ""}">${unlocked ? "🔓" : "🔒"} ${unlocked ? "已解锁 · " : ""}隐藏库</span>`
        : hc
        ? `<span class="lib-lock${unlocked ? " is-open" : ""}">${unlocked ? "🔓" : "🔒"} ${unlocked ? "已解锁 " : "隐藏 "}${hc} 项</span>`
        : "";
      const thumbs = [...new Set(items.map(thumbOf).filter(Boolean))].slice(0, 3);
      const strip = thumbs.length
        ? `<span class="lib-thumbs">${thumbs
            .map((s) => `<img src="${BASE}${esc(s)}" alt="" loading="lazy" />`)
            .join("")}</span>`
        : `<span class="lib-thumbs lib-thumbs--empty">待补充</span>`;
      return `
        <a class="lib-card" href="${BASE}library/${esc(lib.slug)}/">
          ${strip}
          <span class="lib-head">
            <span class="lib-mark" style="background:${esc(lib.color)}">${esc(lib.mark)}</span>
            <h3>${esc(lib.name)}</h3>
          </span>
          <p>${esc(lib.desc)}</p>
          <span class="lib-meta">
            <span>${n === 0 ? "待补充" : n + " 项素材"}${lockTag}</span>
            <span>进入 →</span>
          </span>
        </a>`;
    })
    .join("");
}

/* ---------- 单个素材库 ---------- */

function assetCard(item, ai) {
  const src = item.file ? BASE + item.file : "";
  let media;

  if (item.type === "video") {
    media = `<video src="${esc(src)}" muted loop playsinline preload="none" ${
      item.poster ? `poster="${BASE}${esc(item.poster)}"` : ""
    }></video>`;
  } else if (item.type === "image") {
    media = `<img src="${esc(src)}" alt="${esc(item.title)}" loading="lazy" />`;
  } else if (item.type === "link") {
    media = `<span>外部链接</span>`;
  } else {
    media = `<span>${esc((item.type || "file").toUpperCase())}</span>`;
  }

  const badge = (ai ? `<span class="asset-ai">AI</span>` : "") +
    (item.hidden ? `<span class="asset-lock" title="隐藏内容" aria-label="隐藏内容">🔒</span>` : "");
  const dur =
    item.type === "video" && item.duration
      ? `<span class="asset-dur">▶ ${esc(item.duration)}</span>`
      : "";

  const href = item.url || src || "#";
  return `
    <a class="asset" href="${esc(href)}" target="_blank" rel="noopener" title="${esc(item.title)}">
      <div class="asset-media${item.fit === "contain" ? " is-contain" : ""}">${media}${badge}${dur}</div>
      <div class="asset-cap">
        <span class="asset-title">${esc(item.title)}</span>
        ${item.date ? `<span class="asset-date">${esc(item.date)}</span>` : ""}
      </div>
    </a>`;
}

/* ---------- 隐藏内容锁：🔒 密码解锁（客户端校验，只防随手看） ---------- */

async function vaultCheck(pw) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === VAULT_HASH;
}

let vaultDlg = null;
function askVault() {
  if (!vaultDlg) {
    vaultDlg = document.createElement("dialog");
    vaultDlg.className = "vault-dialog";
    vaultDlg.setAttribute("aria-labelledby", "vault-dlg-title");
    vaultDlg.innerHTML = `
      <form class="vault-form" id="vault-form" novalidate>
        <div class="vault-form-head">
          <h3 id="vault-dlg-title">🔒 隐藏内容</h3>
          <button class="vault-x" type="button" data-vault-close aria-label="关闭">×</button>
        </div>
        <p class="vault-sub">输入密码，解锁这个分库里没公开的素材。</p>
        <label class="vault-label" for="vault-pw">密码</label>
        <input class="vault-pw" id="vault-pw" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" placeholder="请输入密码" />
        <p class="vault-err" id="vault-err" role="alert"></p>
        <div class="vault-actions">
          <button class="vault-submit" type="submit">解锁</button>
          <button class="vault-cancel" type="button" data-vault-close>先不看</button>
        </div>
      </form>`;
    document.body.appendChild(vaultDlg);
    const form = vaultDlg.querySelector("#vault-form");
    const pw = vaultDlg.querySelector("#vault-pw");
    const err = vaultDlg.querySelector("#vault-err");
    const btn = vaultDlg.querySelector(".vault-submit");

    vaultDlg.querySelectorAll("[data-vault-close]").forEach((el) => {
      el.addEventListener("click", () => vaultDlg.close());
    });
    vaultDlg.addEventListener("click", (e) => {
      if (e.target === vaultDlg) vaultDlg.close();
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const val = pw.value;
      if (!val) {
        err.textContent = "先输密码。";
        pw.focus();
        return;
      }
      err.textContent = "";
      btn.disabled = true;
      try {
        const ok = await vaultCheck(val);
        if (!ok) {
          err.textContent = "密码不对，再想想。";
          vaultDlg.classList.remove("is-shake");
          void vaultDlg.offsetWidth;
          vaultDlg.classList.add("is-shake");
          pw.select();
          window.setTimeout(() => {
            btn.disabled = false;
          }, 500);
          return;
        }
        setVault(true);
        vaultDlg.close();
        location.reload();
      } catch (ex) {
        err.textContent = "这浏览器没法校验密码，换个浏览器试试。";
        btn.disabled = false;
      }
    });
  }
  if (typeof vaultDlg.showModal === "function") vaultDlg.showModal();
  else vaultDlg.setAttribute("open", "");
  window.setTimeout(() => {
    const p = vaultDlg.querySelector("#vault-pw");
    if (p) p.focus();
  }, 40);
}

function makeVaultBar(hc, hint) {
  if (!hc) return null;
  const open = vaultOpen();
  const bar = document.createElement("div");
  bar.className = "vault" + (open ? " is-open" : "");
  bar.innerHTML = `
    <span class="vault-ico" aria-hidden="true">${open ? "🔓" : "🔒"}</span>
    <span class="vault-txt">
      <b>${open ? `隐藏内容已解锁 · ${hc} 项` : `隐藏内容 ${hc} 项`}</b>
      <em>${
        open
          ? "带 🔒 角标的就是隐藏素材；只在这个标签页有效，关掉或点右边就重新锁上。"
          : hint || "本人写真、路上女生、男友视角这些不公开的素材，输入密码才能看。"
      }</em>
    </span>
    <button class="vault-btn" type="button">${open ? "重新锁上" : "输入密码查看"}</button>`;
  bar.querySelector(".vault-btn").addEventListener("click", () => {
    if (open) {
      setVault(false);
      location.reload();
      return;
    }
    askVault();
  });
  return bar;
}

async function initLibraryPage() {
  const slug = document.body.dataset.platform;
  if (!slug) return;

  const data = await loadJSON("data/library.json");
  const raw = (data.libraries || []).find((l) => l.slug === slug);
  const titleEl = $("#lib-title");
  const descEl = $("#lib-desc");
  const grid = $("#assets");

  if (!raw) {
    titleEl.textContent = "未找到这个库";
    return;
  }

  const lockedLib = Boolean(raw.hidden) && !vaultOpen();
  const lib = { ...raw, items: lockedLib ? [] : visibleItems(raw.items) };
  const hc = lockedLib ? (raw.items || []).length : hiddenCount(raw);

  document.title = `${lib.name} · 素材库 · 黄晖铖`;
  titleEl.textContent = lib.name;
  descEl.textContent = lib.desc;

  if (lib.note) {
    const note = document.createElement("p");
    note.className = "lib-note";
    note.textContent = lib.note;
    descEl.after(note);
  }

  // 有隐藏素材就先放一条锁栏：锁定态提示「隐藏内容 N 项」，解锁后变「已解锁」
  const vaultBar = makeVaultBar(hc, lockedLib ? "这个库暂时隐藏，输入密码后才能查看。" : "");
  if (vaultBar) grid.before(vaultBar);

  const items = lib.items || [];
  if (items.length === 0) {
    grid.outerHTML = lockedLib
      ? `
      <div class="empty">
        <strong>这个库暂时隐藏</strong>
        输入密码后才能查看。
      </div>`
      : `
      <div class="empty">
        <strong>这个库还在整理</strong>
        素材会陆续放进来。
      </div>`;
    return;
  }

  // 分类：取每条素材的 category，按首次出现的顺序排
  const catOf = (it) => it.category || "未分类";
  const cats = [];
  for (const it of items) if (!cats.includes(catOf(it))) cats.push(catOf(it));
  const countOf = (c) =>
    c === "全部" ? items.length : items.filter((it) => catOf(it) === c).length;

  const render = (cat) => {
    const list = cat === "全部" ? items : items.filter((it) => catOf(it) === cat);
    grid.innerHTML = list.map((it) => assetCard(it, lib.ai)).join("");
    const countEl = $("#count");
    countEl.textContent = `${list.length} 项`;
    const label = countEl.parentNode.firstChild;
    if (label && label.nodeType === 3) label.textContent = (cat === "全部" ? "全部素材" : cat) + " ";
  };

  const hashCat = decodeURIComponent(location.hash.slice(1));
  const start = cats.includes(hashCat) ? hashCat : "全部";

  // 只有一类时不显示分类按钮
  if (cats.length > 1 || raw.showCatBar) {
    const bar = document.createElement("div");
    bar.className = "filters";
    bar.setAttribute("aria-label", "按分类筛选");
    bar.innerHTML = ["全部", ...cats]
      .map(
        (c) =>
          `<button class="filter" type="button" aria-pressed="${c === start}" data-cat="${esc(c)}">${esc(c)}<span class="filter-n">${countOf(c)}</span></button>`
      )
      .join("");
    grid.before(bar);
    bar.addEventListener("click", (ev) => {
      const btn = ev.target.closest(".filter");
      if (!btn) return;
      $$(".filter", bar).forEach((b) =>
        b.setAttribute("aria-pressed", String(b === btn))
      );
      const c = btn.dataset.cat;
      history.replaceState(null, "", c === "全部" ? location.pathname : "#" + encodeURIComponent(c));
      render(c);
    });
  }

  render(start);

  // 视频默认不加载，指针进入卡片时才开始播，离开即停
  grid.addEventListener("pointerenter", (ev) => {
    const v = ev.target.closest(".asset")?.querySelector("video");
    if (!v || v.dataset.on) return;
    v.dataset.on = "1";
    v.preload = "auto";
    v.load();
    v.play().catch(() => {});
  }, true);

  grid.addEventListener("pointerleave", (ev) => {
    const v = ev.target.closest(".asset")?.querySelector("video");
    if (!v || !v.dataset.on) return;
    v.pause();
  }, true);
}

/* ---------- 通用 ---------- */

function initChrome() {
  const head = $(".site-head");
  if (head) {
    const onScroll = () =>
      head.setAttribute("data-stuck", String(window.scrollY > 8));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  const y = $("#year");
  if (y) y.textContent = new Date().getFullYear();
}

initChrome();
initProjects().catch(console.error);
initHome().catch(console.error);
initLibraryIndex().catch(console.error);
initLibraryPage().catch(console.error);

/* ---------- 更新记录 ---------- */

async function initChangelog() {
  const box = $("#changelog");
  if (!box) return;
  const data = await loadJSON("data/changelog.json");
  const li = (arr) => arr.map((c) => `<li>${esc(c)}</li>`).join("");
  box.innerHTML = data.versions
    .map(
      (v) => `
    <article class="log">
      <div class="log-side">
        <span class="log-ver">${v.version ? "v" + esc(v.version) : "未编号"}</span>
        <span class="log-date">${esc(v.date)}</span>
      </div>
      <div class="log-main">
        <h3>${esc(v.title)}</h3>
        <ul>${li(v.changes || [])}</ul>
        ${
          (v.minor || []).length
            ? `<p class="log-minor-h">之后的文字小修（不升版本）</p><ul class="log-minor">${li(v.minor)}</ul>`
            : ""
        }
      </div>
    </article>`
    )
    .join("");
}

initChangelog().catch(console.error);
