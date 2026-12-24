/* ============================================================
   sop.js — SOP 详情页：打印导出 / 双轨注脚打印展开 /
   模板 Markdown 一键复制 / 目录高亮
   ============================================================ */

(() => {
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const $ = (sel, root = document) => root.querySelector(sel);

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  /* ---------- 1. 导出 PDF / 打印 ---------- */

  // 从首页「导出面试 PDF」跳转进来：sop.html?print=1
  try {
    const params = new URLSearchParams(location.search);
    if (params.get("print") === "1") {
      window.setTimeout(() => window.print(), 600);
    }
  } catch (e) {}

  // 打印时自动展开所有折叠块（双轨注脚 / 移动端目录），打印后恢复
  let savedDetails = [];
  window.addEventListener("beforeprint", () => {
    savedDetails = $$("details").map((d) => [d, d.open]);
    $$("details").forEach((d) => (d.open = true));
  });
  window.addEventListener("afterprint", () => {
    savedDetails.forEach(([d, open]) => {
      d.open = open;
    });
    savedDetails = [];
  });
  // 按钮：先展开双轨注脚再唤起打印（beforeprint 处理不了时的兜底）
  $$("[data-sop-print]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".sop-track").forEach((d) => (d.open = true));
      window.print();
    });
  });

  /* ---------- 2. 复制 Markdown 模板 ---------- */

  $$("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = document.getElementById(btn.dataset.copyTarget || "");
      const wrap = btn.closest(".sop-copy-wrap");
      const status = wrap ? wrap.querySelector(".sop-copy-status") : null;
      if (!target) return;
      const text = target.textContent.trim() + "\n";
      btn.disabled = true;
      const ok = await copyText(text);
      btn.disabled = false;
      btn.classList.toggle("is-ok", ok);
      if (status) {
        status.textContent = ok ? "已复制 Markdown 模板 ✓" : "复制失败，请手动选择文本复制";
        status.classList.toggle("is-err", !ok);
      }
      window.clearTimeout(btn._t);
      btn._t = window.setTimeout(() => {
        if (status) {
          status.textContent = "";
          status.classList.remove("is-err");
        }
        btn.classList.remove("is-ok");
      }, 2600);
    });
  });

  /* ---------- 3. 目录高亮 & 移动端下拉收起 ---------- */

  const tocLinks = $$(".sop-toc a, .sop-toc-mobile a");
  const ids = [
    ...new Set(
      tocLinks
        .map((a) => (a.getAttribute("href") || "").replace(/^#/, ""))
        .filter(Boolean)
    ),
  ];
  const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);

  function setActive(id) {
    tocLinks.forEach((a) => {
      const on = (a.getAttribute("href") || "") === "#" + id;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }

  function updateActive() {
    if (!sections.length) return;
    const y = window.scrollY + 130;
    let cur = sections[0].id;
    for (const sec of sections) {
      const top = sec.getBoundingClientRect().top + window.scrollY;
      if (top <= y) cur = sec.id;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      cur = sections[sections.length - 1].id;
    }
    setActive(cur);
  }
  if (sections.length) {
    window.addEventListener("scroll", updateActive, { passive: true });
    window.addEventListener("resize", updateActive);
    updateActive();
  }
  if (location.hash) {
    const id = location.hash.slice(1);
    if (ids.includes(id)) setActive(id);
  }
  // 移动端目录：点击条目后自动收起
  $$(".sop-toc-mobile a").forEach((a) => {
    a.addEventListener("click", () => {
      const d = a.closest("details");
      if (d) d.open = false;
    });
  });
})();
