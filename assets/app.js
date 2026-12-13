/* ============================================================
   portfolio — app.js
   数据全部来自 data/*.json，改数据即可更新页面
   ============================================================ */

const BASE = document.body.dataset.base || "";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

async function loadJSON(path) {
  const res = await fetch(BASE + path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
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

/* ---------- 作品 ---------- */

function projectCard(p) {
  const cover = p.cover
    ? `<img class="cover-img" src="${BASE}${esc(p.cover)}" alt="" loading="lazy" />`
    : "";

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
    <article class="card" data-cat="${esc(p.category)}">
      <a class="cover" href="${esc((p.links[0] || {}).url || "#")}" target="_blank" rel="noopener" aria-label="${esc(p.title)}">
        ${cover}
        <span class="cover-kicker">${esc(p.kicker)}</span>
        <span class="cover-ghost" aria-hidden="true">${esc(p.num)}</span>
        <span class="cover-foot">
          <span class="cover-name">${esc(p.title)}</span>
          <span class="cover-num">${esc(p.year)}</span>
        </span>
      </a>
      <div class="card-body">
        ${award}
        <p>${esc(p.summary)}</p>
        <div class="stack">${stack}</div>
        <div class="card-links">${links}</div>
      </div>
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
      <div class="empty" style="grid-column:1/-1">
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

  // 还没有作品时不显示筛选栏
  filters.hidden = data.projects.length === 0;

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

/* ---------- 素材库总览 ---------- */

async function initLibraryIndex() {
  const grid = $("#libraries");
  if (!grid) return;
  const data = await loadJSON("data/library.json");
  grid.innerHTML = data.libraries
    .map((lib) => {
      const n = (lib.items || []).length;
      return `
        <a class="lib-card" href="${BASE}library/${esc(lib.slug)}/">
          <span class="lib-mark" style="background:${esc(lib.color)}">${esc(lib.mark)}</span>
          <h3>${esc(lib.name)}</h3>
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

  const href = item.url || src || "#";
  return `
    <a class="asset" href="${esc(href)}" target="_blank" rel="noopener">
      <div class="asset-media">${media}${badge}</div>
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
  const lib = data.libraries.find((l) => l.slug === slug);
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

  grid.innerHTML = items.map((it) => assetCard(it, lib.ai)).join("");
  $("#count").textContent = `${items.length} 项`;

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
initLibraryIndex().catch(console.error);
initLibraryPage().catch(console.error);
