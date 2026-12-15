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

// 隐藏素材：hidden: true 的条目不统计、不进列表、不进首页轮播
function visibleItems(items) {
  return (items || []).filter((it) => !it.hidden);
}
function visibleLibs(libs) {
  return (libs || []).map((lib) => ({ ...lib, items: visibleItems(lib.items) }));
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
  grid.innerHTML = visibleLibs(data.libraries)
    .map((lib) => {
      const items = lib.items || [];
      const n = items.length;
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
            <span>${n === 0 ? "待补充" : n + " 项素材"}</span>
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

  const badge = ai ? `<span class="asset-ai">AI</span>` : "";
  const dur =
    item.type === "video" && item.duration
      ? `<span class="asset-dur">▶ ${esc(item.duration)}</span>`
      : "";

  const href = item.url || src || "#";
  return `
    <a class="asset" href="${esc(href)}" target="_blank" rel="noopener">
      <div class="asset-media">${media}${badge}${dur}</div>
      <div class="asset-cap">
        <span class="asset-title">${esc(item.title)}</span>
        ${item.date ? `<span class="asset-date">${esc(item.date)}</span>` : ""}
      </div>
    </a>`;
}

async function initLibraryPage() {
  const slug = document.body.dataset.platform;
  if (!slug) return;

  const data = await loadJSON("data/library.json");
  const lib = visibleLibs(data.libraries).find((l) => l.slug === slug);
  const titleEl = $("#lib-title");
  const descEl = $("#lib-desc");
  const grid = $("#assets");

  if (!lib) {
    titleEl.textContent = "未找到这个库";
    return;
  }

  document.title = `${lib.name} · 素材库 · 黄晖铖`;
  titleEl.textContent = lib.name;
  descEl.textContent = lib.desc;

  if (lib.note) {
    const note = document.createElement("p");
    note.className = "lib-note";
    note.textContent = lib.note;
    descEl.after(note);
  }

  const items = lib.items || [];
  if (items.length === 0) {
    grid.outerHTML = `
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
  if (cats.length > 1) {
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
