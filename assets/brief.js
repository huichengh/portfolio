/* ============================================================
   brief.js — 面向 HR / 面试官的三个轻量交互（无外部依赖）
   1) 岗位视角快切（#hh-lens）：联动原型控制台 Tab + 高亮技能药丸
   2) 30 秒速览 / 转发摘要（#brief-dialog）：四档推荐语 + 一键复制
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

  /* 首页的项目管理案例与速览共用同一套演练入口。静态手册在无 JS 时仍可用。 */
  function projectDelivery() {
    const section = $("#method");
    if (!section || $(".hh-method", section)) return;
    const intro = $(".hh-head", section);
    if (!intro) return;
    $(".hh-eyebrow", intro).textContent = "PROJECT DELIVERY";
    $("#method-h", intro).textContent = "我的项目管理方法";
    $("p:last-child", intro).textContent =
      "校园周边道路改造时，我发现开挖可能影响红线外的一根电杆。只按合同清单核对工程量，很容易漏掉这个隐患。遇到这类问题，我分三步处理。";
    intro.insertAdjacentHTML("afterend", `
      <div class="hh-method">
        <ol>
          <li><b>查清影响范围</b><p>把杆线位置、施工边界和开挖影响范围标在同一张图上，标清哪些点位需要复核。</p></li>
          <li><b>找到能做决定的人</b><p>向权属单位核实迁改条件，附现场照片书面汇报，推动明确实施和监管责任。</p></li>
          <li><b>按证据确认结果</b><p>方案定了，还要查现场是否清障、谁复核、哪些作业获准。项目组在主体进场前完成了清障。</p></li>
        </ol>
        <div class="hh-method-use">
          <div><h3>这次变更能进本周版本吗？</h3><p>给 AI 周报助手加一项需求。试算人力和云成本，验证缺少来源、等待复核和复核通过三种情况，再决定能否提交发布审批。</p></div>
          <div class="hh-case-links">
            <a class="hh-btn hh-btn--primary" href="delivery.html">试做发布决策 →</a>
            <a class="hh-btn" href="sop.html#digital">数字化交付 SOP</a>
          </div>
        </div>
        <div class="hh-method-use">
          <div><h3>项目周会与行动台账</h3><p>补交附图后，清障任务还要追多久？用台账跟踪在办时长，生成周报，或把未完成的事项导出为 Jira 导入草稿。</p></div>
          <div class="hh-case-links">
            <a class="hh-btn hh-btn--primary" href="weekly.html">打开台账 →</a>
            <a class="hh-btn" href="weekly.html" download="项目周会与行动台账.html">下载离线版</a>
          </div>
        </div>
      </div>`);
    // 首页内容与导航同步调序，保留旧的 #work 和 #method 深链。
    const work = $("#work");
    if (work && work.parentNode === section.parentNode) {
      work.before(section);
      const heading = $("#work-h", work);
      if (heading) heading.textContent = "项目经历";
    }
    const nav = $(".hh-links");
    const projectsLink = nav && $('a[href="#work"]', nav);
    if (projectsLink) {
      projectsLink.textContent = "项目经历";
      const methodLink = $('a[href="#method"]', nav);
      if (methodLink) projectsLink.before(methodLink);
      else projectsLink.insertAdjacentHTML("beforebegin", '<a href="#method">方法论</a>');
    }
    const sopLabel = $(".hh-case-tag", section);
    if (sopLabel) sopLabel.textContent = "SOP V2.0 · 数字化交付增补 V2.1";
    const replay = $('a[href="pmo.html#replay"]', section);
    if (replay) {
      replay.href = "pmo.html#rules";
      replay.textContent = "试算补交附图";
      const body = replay.closest(".hh-case-body");
      if (body) $("p", body).textContent =
        "我用 SQL 汇总 7 个模拟项目的进度、风险、变更和核验记录。5 条逾期风险中只有 1 条是红灯，另有 1 条红灯尚未到期。如果周会只看逾期清单，就会漏掉它。";
    }
    const tags = $(".brief-reco-tabs");
    if (tags && !$('[data-reco="pmo"]', tags)) {
      tags.insertAdjacentHTML("beforeend", '<button class="brief-reco-tab" type="button" role="tab" data-reco="pmo" aria-selected="false">PMO 与分析</button>');
    }
    const note = $(".brief-foot");
    if (note) note.textContent = "可在作品集中查看工程复盘、模拟数据和周会演练。";
    const version = $("footer .ver");
    if (version && version.textContent.trim() === "v1.3.24.9") version.textContent = "v1.3.26.0";
  }

  projectDelivery();

  /* ---------- 2. 30 秒速览 / 转发摘要 ---------- */

  const RECOS = {
    general:
      "黄晖铖，河海大学工商管理硕士（项目管理方向）2027 届，计算机本科，持 PSM II。曾在国企建设单位跟进 7 个政府投资项目，负责评审、会议决议跟踪和档案管理。读研后将项目经验整理为交付手册和 PMO 演练工具，参与的苏果智选项目获江苏省研究生 AI 赋能管理大赛二等奖。",
    ai:
      "黄晖铖，河海大学 2027 届硕士，计算机本科，有国企建设单位项目经验。主导园智汇原型的需求拆解、排期与验收设计，梳理 15 类角色与 207 个权限点。围绕变更退补设计交互演练，分别核对资料完整性、现场结果和审批权限，保留人工复核环节。",
    eng:
      "黄晖铖，河海大学 2027 届项目管理方向硕士，持 PSM II。从建设单位视角跟进 7 个政府投资项目。校园道路改造中，现场核查红线外杆线隐患，协调供电单位并提交书面建议，推动纳入专项迁改。项目组在主体进场前完成清障。",
    pmo:
      "黄晖铖，河海大学 2027 届硕士，具备甲方项目管理和数据分析经验。将 7 个政府投资项目中的协作经验整理为 7 阶段交付手册、18 项核查清单和 5 张表单。用 7 个模拟项目验证 6 项指标，制作可导出 Jira CSV 的行动台账，并设计变更估算、验收与发布审批演练。",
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
