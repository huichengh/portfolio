/* ============================================================
   brief.js — 面向 HR / 面试官的三个轻量交互（无外部依赖）
   1) 岗位视角快切（#hh-lens）：联动原型控制台 Tab + 高亮技能药丸
   2) 30 秒速览 / 转发摘要（#brief-dialog）：三档推荐语 + 一键复制
   3) 运用工具 → 实战印证联动条（#ev-bar + [data-ev]）
   ============================================================ */

(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));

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

  /* ---------- 1. 岗位视角快切 ---------- */

  const lensBox = $("#hh-lens");
  const LENS_TAB = { all: "tab-yzh", ai: "tab-yzh", eng: "tab-yzh", data: "tab-sg" };

  function applyLens(lens) {
    if (!lensBox) return;
    const cur = lens || "all";
    $$(".hh-lens-pill", lensBox).forEach((b) => {
      const on = (b.dataset.lens || "all") === cur;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const about = $("#about");
    let n = 0;
    if (about) {
      $$("[data-lens]", about).forEach((el) => {
        const hit = cur !== "all" && (el.dataset.lens || "").split(/\s+/).includes(cur);
        el.classList.toggle("is-lens-hit", hit);
        if (hit) n++;
      });
    }
    const tab = document.getElementById(LENS_TAB[cur] || "tab-yzh");
    if (tab) tab.click();
    if (typeof setEvIdleHint === "function") {
      setEvIdleHint(
        cur === "all"
          ? ""
          : `已按当前岗位视角高亮 ${n} 项匹配技能；悬停或点击任意工具可看实战印证`
      );
    }
  }

  if (lensBox) {
    lensBox.addEventListener("click", (e) => {
      const btn = e.target.closest(".hh-lens-pill");
      if (btn) applyLens(btn.dataset.lens);
    });
  }

  /* ---------- 3. 运用工具 → 实战印证联动条 ---------- */

  const evBar = $("#ev-bar");
  const evTxt = $("#ev-bar-txt");
  const evDefault = evTxt ? evTxt.textContent : "";
  const evEls = $$("#about [data-ev]");
  let pinnedEv = null;
  let currentEv = null;
  let idleHint = "";

  function setEvIdleHint(msg) {
    idleHint = msg || "";
    if (!currentEv) paintEv(null);
  }

  function paintEv(el) {
    if (!evBar || !evTxt) return;
    if (currentEv) currentEv.classList.remove("is-ev-on");
    currentEv = el && el.isConnected ? el : null;
    if (!currentEv) {
      evBar.classList.remove("is-on");
      evTxt.textContent = idleHint || evDefault;
      return;
    }
    currentEv.classList.add("is-ev-on");
    evBar.classList.add("is-on");
    const skill = currentEv.dataset.skill || currentEv.textContent.trim().split("（")[0];
    evTxt.innerHTML = `<b>${esc(skill)}</b>${esc(currentEv.dataset.ev || "")}`;
  }

  evEls.forEach((el) => {
    el.classList.add("ev-target");
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", `${el.dataset.skill || "技能"}：查看实战印证`);
    el.addEventListener("mouseenter", () => paintEv(el));
    el.addEventListener("mouseleave", () => paintEv(pinnedEv));
    el.addEventListener("focus", () => paintEv(el));
    el.addEventListener("blur", () => paintEv(pinnedEv));
    el.addEventListener("click", (e) => {
      e.preventDefault();
      if (pinnedEv === el) {
        pinnedEv.classList.remove("is-ev-pin");
        pinnedEv = null;
        paintEv(el.matches(":hover") ? el : null);
      } else {
        if (pinnedEv) pinnedEv.classList.remove("is-ev-pin");
        pinnedEv = el;
        pinnedEv.classList.add("is-ev-pin");
        paintEv(el);
      }
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        el.click();
      }
    });
  });

  /* ---------- 2. 30 秒速览 / 转发摘要 ---------- */

  const RECOS = {
    general:
      "推荐黄晖铖：河海大学工商管理硕士（项目管理方向）2027 届，本科计算机。2024.05–2025.07 任国企甲方项目管理专员，完整推进 7 个政府投资项目从申报到竣工结算；现独立构建多角色 AI Agent 原型「园智汇」（17 业务域 / 15 角色 / 198 权限 / 8 道质量门禁）与苏果智选，持 PSM II，兼具项目管理、AI 原型与 AIGC 视觉能力，可提前实习。",
    ai:
      "推荐黄晖铖（AI 产品 / 项目管理方向）：2027 届河海大学工商管理硕士（项目管理方向），本科计算机。14 个月国企甲方项目管理，完整推进 7 个政府投资项目；独立完成「园智汇」AI Agent 原型（17 业务域、15 角色 RBAC、198 项权限、8 道 DoD 门禁）与苏果智选，熟悉 Python / FastAPI / React、需求拆解与质量门禁，持 PSM II，可提前实习，2027.06 毕业。",
    eng:
      "推荐黄晖铖（工程与数字化统筹方向）：河海大学工商管理硕士（项目管理方向）2027 届，本科计算机。2024.05–2025.07 于海丰县投资控股集团任项目管理专员（业主方），全周期统筹 7 个政府投资项目（电力迁改、垦造水田等），牵头评审、图纸会审、验收与结算闭环；现把工程业务流做成 AI 原型「园智汇」，具备腾讯云部署与域名备案实操，持 PSM II、华为云云享专家，2027.06 毕业。",
  };

  const briefDlg = $("#brief-dialog");
  const briefOpen = $("#hh-brief-open");
  const recoText = $("#brief-reco-text");
  const briefStatus = $("#brief-copy-status");
  let recoKey = "general";

  function paintReco() {
    if (recoText) recoText.textContent = RECOS[recoKey] || "";
    $$(".brief-reco-tab", briefDlg || document).forEach((b) => {
      const on = b.dataset.reco === recoKey;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", String(on));
    });
  }

  function setBriefStatus(msg, ok) {
    if (!briefStatus) return;
    briefStatus.textContent = msg;
    briefStatus.className = "brief-copy-status" + (ok ? "" : " is-err");
  }

  if (briefDlg && briefOpen) {
    briefOpen.addEventListener("click", () => {
      paintReco();
      setBriefStatus("", true);
      if (typeof briefDlg.showModal === "function") {
        if (!briefDlg.open) briefDlg.showModal();
      } else {
        briefDlg.setAttribute("open", "");
      }
    });

    $$("[data-brief-close]", briefDlg).forEach((el) => {
      el.addEventListener("click", () => {
        if (typeof briefDlg.close === "function") briefDlg.close();
        else briefDlg.removeAttribute("open");
      });
    });

    briefDlg.addEventListener("click", (e) => {
      if (e.target === briefDlg) briefDlg.close();
    });

    $$(".brief-reco-tab", briefDlg).forEach((b) => {
      b.addEventListener("click", () => {
        recoKey = b.dataset.reco || "general";
        paintReco();
        setBriefStatus("", true);
      });
    });

    const copyBtn = $("#brief-copy");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const text = RECOS[recoKey] || "";
        if (!text) return;
        copyBtn.disabled = true;
        const ok = await copyText(text);
        copyBtn.disabled = false;
        setBriefStatus(
          ok ? "已复制，可直接转发 ✓" : "复制失败，请手动长按选择文本复制",
          ok
        );
        if (ok) {
          window.setTimeout(() => {
            if (briefStatus && briefStatus.textContent) setBriefStatus("", true);
          }, 2600);
        }
      });
    }
  }

  // 让同名函数在 applyLens 里可调用（作用域内已声明）
  if (lensBox) applyLens("all");
})();
