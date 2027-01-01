/* ============================================================
   home.js — 首页交互与渲染（仅 index.html）
   ============================================================ */

(() => {
  const BASE = document.body.dataset.base || "";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));

  const cache = {};
  const loadJSON = (p) => {
    if (!cache[p]) {
      cache[p] = fetch(BASE + p, { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(`${p} ${r.status}`);
        return r.json();
      });
    }
    return cache[p];
  };

  /* ---------- 蓝色波纹 canvas ---------- */

  function waves() {
    const cv = $("#hh-waves");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    let w = 0, h = 0, raf = 0, t = 0, last = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const box = cv.parentElement.getBoundingClientRect();
      w = box.width;
      h = box.height;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = w + "px";
      cv.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    // 3 层：淡蓝填充 + 略深描边，白底上清晰可见但不抢字
    // speed 为弧度/秒，t 也按秒计，与屏幕刷新率无关
    const layers = [
      { amp: 16, len: 0.0052, speed: 0.45, y: 0.58, fill: "rgba(40, 70, 150, 0.065)", stroke: "rgba(40, 70, 150, 0.24)" },
      { amp: 26, len: 0.0036, speed: 0.32, y: 0.72, fill: "rgba(59, 108, 230, 0.065)", stroke: "rgba(59, 108, 230, 0.22)" },
      { amp: 38, len: 0.0024, speed: 0.20, y: 0.86, fill: "rgba(40, 70, 150, 0.055)", stroke: "rgba(40, 70, 150, 0.2)" },
    ];

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const L of layers) {
        const pts = [];
        for (let x = 0; x <= w; x += 6) {
          const y =
            h * L.y +
            Math.sin(x * L.len + t * L.speed) * L.amp +
            Math.sin(x * L.len * 2.1 - t * L.speed * 0.7) * (L.amp * 0.32);
          pts.push([x, y]);
        }

        // 填充到画布底部
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fillStyle = L.fill;
        ctx.fill();

        // 波峰描边，两端淡出
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        const g = ctx.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, "rgba(40, 70, 150, 0)");
        g.addColorStop(0.2, L.stroke);
        g.addColorStop(0.72, L.stroke);
        g.addColorStop(1, "rgba(40, 70, 150, 0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    };

    const tick = (now) => {
      if (!last) last = now;
      // 以真实时间差推进：60Hz / 144Hz / 掉帧都算同一个速度；单帧最多走 50ms
      t += Math.min((now - last) / 1000, 0.05);
      last = now;
      draw();
      raf = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    };

    const start = () => {
      stop();
      raf = requestAnimationFrame(tick);
    };

    resize();
    if (reduce) {
      draw();
      return;
    }
    start();
    window.addEventListener("resize", () => { resize(); if (reduce) draw(); }, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else if (!reduce) start();
    }, { passive: true });
  }

  /* ---------- 玻璃卡：鼠标聚光灯 ---------- */

  function spotlight() {
    if (!fine) return;
    document.addEventListener("pointermove", (ev) => {
      const card = ev.target.closest(".hh-glass");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      card.style.setProperty("--my", `${ev.clientY - r.top}px`);
    }, { passive: true });
  }

  /* ---------- 主展台 3D 倾斜 ---------- */

  function tilt() {
    const el = $("#hh-stage");
    if (!el || !fine || reduce) return;
    let raf = 0;
    const reset = () => {
      el.style.transform = "";
    };
    el.addEventListener("pointermove", (ev) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = el.getBoundingClientRect();
        const px = (ev.clientX - r.left) / r.width - 0.5;
        const py = (ev.clientY - r.top) / r.height - 0.5;
        el.style.transform =
          `perspective(900px) rotateX(${(-py * 6).toFixed(2)}deg)` +
          ` rotateY(${(px * 7).toFixed(2)}deg) translateY(-2px)`;
      });
    });
    el.addEventListener("pointerleave", reset);
    el.addEventListener("pointercancel", reset);
  }

  /* ---------- 展台 Tab ---------- */

  function tabs() {
    const stage = $("#hh-stage");
    if (!stage) return;
    const btns = $$('[role="tab"]', stage);
    const panels = $$('[role="tabpanel"]', stage);
    const select = (idx) => {
      btns.forEach((b, i) => {
        const on = i === idx;
        b.setAttribute("aria-selected", String(on));
        b.tabIndex = on ? 0 : -1;
        panels[i].hidden = !on;
      });
    };
    btns.forEach((b, i) => {
      b.addEventListener("click", () => select(i));
      b.addEventListener("keydown", (ev) => {
        if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
        ev.preventDefault();
        const next = (i + (ev.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length;
        select(next);
        btns[next].focus();
      });
    });
  }

  // 隐藏素材：data/library.json 里 hidden: true 的条目，不进轮播/卡片；整库 hidden: true 的库不在首页展示
  const visibleItems = (items) => (items || []).filter((it) => !it.hidden);
  const visibleLibs = (libs) =>
    (libs || [])
      .filter((l) => !l.hidden)
      .map((l) => ({ ...l, items: visibleItems(l.items) }));

  /* ---------- 统计数字 ---------- */

  function fillStats(libs) {
    // 首页的总数统计按「全部素材」算（含隐藏 / 需密码解锁的那些）
    const items = libs.flatMap((l) => l.items || []);
    const s = {
      total: items.length,
      video: items.filter((i) => i.type === "video").length,
      image: items.filter((i) => i.type === "image").length,
    };
    $$("[data-stat]").forEach((el) => {
      const v = s[el.dataset.stat];
      if (v != null) el.textContent = v;
    });
  }

  /* ---------- AIGC 视觉条 ---------- */

  function renderStrip(libs) {
    const box = $("#hh-strip");
    if (!box) return;
    const withCount = libs.filter((l) => (l.items || []).length);
    const vids = [];
    const imgs = [];
    for (const l of withCount) {
      for (const it of l.items) {
        if (it.type === "video" && it.poster) vids.push({ it, l });
        if (it.type === "image" && it.file) imgs.push({ it, l });
      }
    }
    // 宣传片、MV 优先，其次短片
    const rank = { 宣传片: 0, MV: 1, 短片: 2, 写真: 3 };
    vids.sort((a, b) => (rank[a.it.category] ?? 9) - (rank[b.it.category] ?? 9));
    // 图片优先取带 AI 标记的库
    imgs.sort((a, b) => Number(!b.l.ai) - Number(!a.l.ai));

    // 视频与图片交替排成一池：随机轮播，取全部素材
    const pool = [];
    for (let k = 0; k < Math.max(vids.length, imgs.length); k++) {
      if (vids[k]) pool.push(vids[k]);
      if (imgs[k]) pool.push(imgs[k]);
    }
    if (!pool.length) {
      box.innerHTML = "";
      return;
    }

    const tile = ({ it, l }) => {
      const src = it.poster || it.file;
      const tag =
        it.type === "video"
          ? `▶ ${it.duration || "视频"}`
          : l.ai
          ? "AI 图"
          : "图片";
      return `
        <a class="hh-tile" href="${BASE}library/${esc(l.slug)}/" title="${esc(it.title)}">
          <img src="${BASE}${esc(src)}" alt="${esc(it.title)}" />
          <span class="hh-tile-tag">${esc(tag)}</span>
          <span class="hh-tile-title">${esc(it.title)}</span>
        </a>`;
    };

    const per = Math.min(3, pool.length);
    const paint = (ids) => {
      box.innerHTML = ids.map((k) => tile(pool[k])).join("");
    };
    // 从池子里随机取 n 个互不重复、且不在 exclude 里的下标
    const pickFrom = (n, exclude) => {
      const used = new Set(exclude);
      const out = [];
      let guard = 0;
      while (out.length < n && guard++ < 300) {
        const k = Math.floor(Math.random() * pool.length);
        if (!used.has(k)) {
          used.add(k);
          out.push(k);
        }
      }
      return out;
    };

    let ids = pickFrom(per, []);
    paint(ids);

    // 静态降级：减少动效偏好、或素材不足一屏
    if (reduce || pool.length <= per) return;

    const prefetch = (list) => {
      list.forEach((k) => {
        const p = pool[k];
        const im = new Image();
        im.src = BASE + (p.it.poster || p.it.file);
      });
    };

    let timer = 0;
    let busy = false;
    let hovered = false;
    let visible = true;
    let hidden = false;

    const swap = () => {
      if (busy || hovered) return;
      busy = true;
      // 整体左移一格，最右边补一张随机素材（不与当前三张重复）
      const next = [...ids.slice(1), ...pickFrom(1, ids)];
      prefetch(next);
      box.classList.add("is-out");
      setTimeout(() => {
        ids = next;
        paint(ids);
        box.classList.remove("is-out");
        box.classList.add("is-in");
        void box.offsetWidth;
        // 用定时器而非 rAF 收尾：后台标签页 rAF 会被暂停，避免停在透明态
        setTimeout(() => {
          box.classList.remove("is-in");
          busy = false;
        }, 24);
      }, 230);
    };
    const start = () => {
      if (!timer) timer = setInterval(swap, 4600);
    };
    const stop = () => {
      clearInterval(timer);
      timer = 0;
    };
    const sync = () => {
      if (visible && !hidden) start();
      else stop();
    };

    sync();
    box.addEventListener("pointerenter", () => { hovered = true; }, { passive: true });
    box.addEventListener("pointerleave", () => { hovered = false; }, { passive: true });
    document.addEventListener("visibilitychange", () => {
      hidden = document.hidden;
      sync();
    }, { passive: true });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (es) => es.forEach((e) => { visible = e.isIntersecting; sync(); }),
        { threshold: 0.2 }
      ).observe(box);
    }
  }

  /* ---------- 作品 Case Study ---------- */

  function visualFor(p) {
    const slug = p.slug || "";
    if (slug.includes("smartpark")) {
      return {
        tag: "AI 应用 / 园区运营平台",
        pipe: ["4 园区 · 23 页面", "7 组 21 菜单 · 207 权限点", "经营测算 · 续租风险 · 人工审批", "空间 · 招商 · 合同 · 项目 · 物业"],
        stats: [["v1.2.0", "ParkOS"], ["12", "AI 子智能体"], ["68", "数据表"]],
        cover: p.cover || "",
        coverMod: "has-cover--split",
      };
    }
    if (slug.includes("hohai") || slug.includes("campus")) {
      return {
        tag: "AI 应用 / 智慧校园",
        pipe: ["食堂 · 自习 · 校巴 · 地图", "课表 · 成绩 · 考研 · 集市", "三端身份 · 教师 / 后勤", "双轨引擎 · 本地秒开"],
        stats: [["3", "校区"], ["3", "端身份"], ["2.0.1", "Howave"]],
        cover: p.cover || "",
        coverMod: "has-cover--soft",
      };
    }
    if (slug.includes("suguo")) {
      return {
        tag: "AI 应用 / 零售选品",
        pipe: ["三级比较 · 关联陈列", "ABC 分类 · 货架优化", "需求预测 · 千店千面", "AI 助手 · 三级审批"],
        stats: [["14", "页面"], ["57", "接口"], ["75", "自动化测试"]],
        cover: p.cover || "",
        coverMod: "has-cover--soft",
      };
    }
    if (slug.includes("terralost")) {
      return {
        tag: "游戏 Demo / Unity 2D",
        pipe: ["主城与多阶段房间", "10 名干员 · 30 个技能", "123 件藏品 · 支援部署", "117 级工程部技术树"],
        stats: [["v0.44.0", "WebGL 试玩"], ["34.61", "MB 包体"], ["自绘", "像素与音频"]],
        cover: p.cover || "",
      };
    }
    if (slug.includes("fawn")) {
      return {
        tag: "学习工具 / 桌面宠物",
        pipe: ["100% 纯英文 · 说英语才触发动作", "5 种学习模式 · A0 到雅思", "8 件词汇解锁装扮 · 5 段进化", "Windows 桌面宠物 + Web/PWA"],
        stats: [["v1.0.0", "Tauri v2"], ["2.97", "MB 安装包"], ["BYOK", "密钥留本机"]],
        cover: p.cover || "",
      };
    }

    return {
      tag: p.kicker || "作品",
      pipe: (p.stack || []).slice(0, 4),
      stats: [],
    };
  }

  function renderCases(data) {
    const box = $("#projects");
    if (!box) return;
    const list = data.projects || [];
    if (!list.length) {
      box.innerHTML = `<div class="empty"><strong>作品还在整理</strong>之后会陆续放上来。</div>`;
      return;
    }
    box.innerHTML = list
      .map((p) => {
        const v = visualFor(p);
        const pipe = (v.pipe || [])
          .map((s, i) => `<li><span>${esc(s)}</span></li>`)
          .join("");
        const stats = (v.stats || [])
          .map(([n, k]) => `<span><b>${esc(n)}</b>${esc(k)}</span>`)
          .join("");
        const links = (p.links || [])
          .filter((l) => l.url)
          .map((l) => {
            const href = /^https?:|^mailto:/i.test(l.url) ? l.url : BASE + l.url;
            const attr = l.download
              ? ` download="${esc(l.download)}"`
              : ` target="_blank" rel="noopener"`;
            return `<a class="hh-btn${l.solid ? " hh-btn--primary" : ""}" href="${esc(href)}"${attr}>${esc(l.label)}${l.solid ? " ↗" : ""}</a>`;
          })
          .join("");
        const stack = (p.stack || []).map((s) => `<span>${esc(s)}</span>`).join("");
        const icon = p.icon
          ? `<span class="hh-case-icon"><img src="${esc(BASE + p.icon)}" alt="" width="74" height="74" loading="lazy" decoding="async" /></span>`
          : "";
        const note = p.note
          ? `<span class="hh-note-chip">${esc(p.note)}</span>`
          : "";
        const award = p.award
          ? `<span class="hh-award-chip">${esc(p.award)}</span>`
          : "";
        const visualStyle = v.cover
          ? ` style="--hh-case-cover:url('${esc(new URL(BASE + v.cover, location.href).href)}')"`
          : "";
        return `
        <article class="hh-case hh-glass" data-cat="${esc(p.category)}">
          <div class="hh-case-visual${v.cover ? " has-cover" : ""}${v.coverMod ? " " + v.coverMod : ""}"${visualStyle}>
            <p class="hh-case-tag">${esc(p.num)} / ${esc(p.kicker || "")}</p>
            <div class="hh-case-main">
              <ol class="hh-case-pipe">${pipe}</ol>
              ${icon}
            </div>
            <div class="hh-case-stats">${stats}</div>
          </div>
          <div class="hh-case-body">
            <h3>${esc(p.title)}</h3>
            ${award}
            <p>${esc(p.summary)}</p>
            <div class="stack">${stack}</div>
            <div class="hh-case-links">${links}${note}</div>
          </div>
        </article>`;
      })
      .join("");
  }

  /* ---------- 素材库 ---------- */

  function thumbOf(it) {
    if (it.type === "image" && it.file) return it.file;
    if (it.type === "video" && it.poster) return it.poster;
    return "";
  }

  function renderLibs(libs) {
    const box = $("#libraries");
    if (!box) return;
    libs = libs.filter((l) => !l.hidden);
    const filled = libs.filter((l) => (l.items || []).length);
    const empty = libs.filter((l) => !(l.items || []).length);

    box.innerHTML = filled
      .map((l) => {
        const all = l.items || [];
        const shown = visibleItems(all); // 缩略图只用公开素材，不露隐藏图
        const n = all.length;
        const vids = all.filter((i) => i.type === "video").length;
        const pics = all.filter((i) => i.type === "image").length;
        const thumbs = [...new Set(shown.map(thumbOf).filter(Boolean))].slice(0, 3);
        const detail = [
          vids ? `视频 ${vids}` : "",
          pics ? `图片 ${pics}` : "",
        ].filter(Boolean).join(" · ");
        return `
        <a class="hh-lib hh-glass" href="${BASE}library/${esc(l.slug)}/">
          <span class="hh-lib-thumbs" style="grid-template-columns:repeat(${Math.max(
            thumbs.length,
            1
          )},minmax(0,1fr))">${thumbs
            .map((s) => `<img src="${BASE}${esc(s)}" alt="" loading="lazy" />`)
            .join("")}</span>
          <span class="hh-lib-body">
            <span class="hh-lib-title">
              <span class="hh-lib-mark" style="background:${esc(l.color)}">${esc(l.mark)}</span>
              ${esc(l.name)}
            </span>
            <span class="hh-lib-desc">${esc(l.desc)}</span>
            <span class="hh-lib-meta">
              <span><b>${n}</b> 项${detail ? " · " + detail : ""}</span>
              <span>进入 →</span>
            </span>
          </span>
        </a>`;
      })
      .join("");

    const pending = $("#lib-pending");
    if (pending) {
      if (empty.length) {
        pending.innerHTML = `<b>整理归档中：</b>${empty.map((l) => esc(l.name)).join(" · ")}`;
        pending.hidden = false;
      } else {
        pending.hidden = true;
        pending.textContent = "";
      }
    }
  }

  /* ---------- 开屏：先播这一屏，到点整屏上滑露出首页 ---------- */

  function introScreen() {
    const intro = $("#hh-splash");
    const root = document.documentElement;
    if (!intro) {
      root.classList.remove("hh-splash-lock", "hh-splash-pause");
      return;
    }
    if (root.classList.contains("hh-splash-off")) {
      intro.remove();
      root.classList.remove("hh-splash-lock", "hh-splash-pause");
      return;
    }

    const HOLD = 3300; // 播完自我介绍的时间，和进度条动画 3.3s 对齐
    const SLIDE = 980; // 与 CSS 的 0.95s 上滑对齐
    const under = $$(".skip, .site-head, main, .site-foot");
    under.forEach((el) => el.setAttribute("inert", ""));

    let closed = false;
    let timer = window.setTimeout(close, HOLD);

    function onKey(e) {
      if (e.key === "Escape") close();
    }

    function close() {
      if (closed) return;
      closed = true;
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      intro.removeEventListener("click", close);
      // 幕布开始上滑：放开首页的入场动画，滚动先锁到滑完
      root.classList.remove("hh-splash-pause");
      intro.classList.add("is-out");
      window.setTimeout(finish, SLIDE);
    }

    function finish() {
      intro.remove();
      root.classList.remove("hh-splash-lock");
      under.forEach((el) => el.removeAttribute("inert"));
    }

    intro.classList.add("is-play");
    intro.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
  }

  /* ---------- 匿名留言：推到 Server酱（只主人可见） ---------- */

  // Server酱 SendKey：https://sct.ftqq.com/sendkey 微信扫码登录后复制，形如 SCTxxxx
  const LETTER_KEY = "SCT499538THWwddPu75wypsffKDCwKsqfC";

  function letterForm() {
    const form = $("#letter-form");
    if (!form) return;
    const text = $("#letter-text");
    const from = $("#letter-from");
    const btn = $("#letter-send");
    const status = $("#letter-status");
    const count = $("#letter-len");
    const COOL = 30000;
    const STORE = "hh-letter-at";

    const say = (msg, kind) => {
      status.textContent = msg;
      status.className = "hh-letter-status" + (kind ? " is-" + kind : "");
    };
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

    text.addEventListener("input", () => {
      count.textContent = text.value.length;
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (form.hp && form.hp.value) return; // 蜜罐：机器人填了就静默丢弃
      const message = text.value.trim();
      if (message.length < 2) {
        say("至少写两个字吧。", "err");
        text.focus();
        return;
      }
      if (!LETTER_KEY) {
        say("留言通道还没接通，先发邮件到 huicheng_h@163.com 吧。", "err");
        return;
      }
      const wait = COOL - (Date.now() - lastSent());
      if (wait > 0) {
        say(`刚发过一条，${Math.ceil(wait / 1000)} 秒后再发。`, "err");
        return;
      }

      const oldLabel = btn.textContent;
      btn.disabled = true;
      btn.textContent = "发送中…";
      say("");
      try {
        const name = from.value.trim().slice(0, 20);
        const title = `匿名留言 · ${name || "匿名"}`.slice(0, 32);
        const when = new Date().toLocaleString("zh-CN", { hour12: false });
        const desp = [
          "**来自作品集首页的匿名留言**",
          "",
          message.replace(/\n/g, "\n\n"),
          "",
          `> 称呼：${name || "（未留）"}`,
          `> 时间：${when}`,
        ].join("\n");
        const res = await fetch(`https://sctapi.ftqq.com/${LETTER_KEY}.send`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ title, desp }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data || data.code !== 0) throw new Error("send failed");
        markSent();
        form.reset();
        count.textContent = "0";
        say("发出去了，只有我一人看得到。谢谢你。", "ok");
      } catch (err) {
        say("没发出去，稍后再试，或直接发邮件到 huicheng_h@163.com。", "err");
      } finally {
        btn.disabled = false;
        btn.textContent = oldLabel;
      }
    });
  }

  /* ---------- 启动 ---------- */

  introScreen();
  waves();
  spotlight();
  tilt();
  tabs();
  letterForm();

  Promise.all([loadJSON("data/library.json"), loadJSON("data/projects.json")])
    .then(([lib, proj]) => {
      const raw = lib.libraries || [];
      fillStats(raw); // 总数含隐藏素材
      renderStrip(visibleLibs(raw)); // 首屏视觉条只轮播公开素材
      renderLibs(raw); // 库卡片：数字按全库，缩略图只用公开
      renderCases(proj);
    })
    .catch((e) => {
      console.error(e);
      const box = $("#projects");
      if (box) box.innerHTML = `<div class="empty"><strong>内容没加载出来</strong>刷新一次试试。</div>`;
    });
})();
