import { openVault, parsePlan, mergePlan, readLocal } from "./vault.js";

const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const paths = {
  plan: "M5 5h14v16H5z M9 3v4m6-4v4M5 10h14m-10 5 2 2 4-4",
  star: "m12 3 2.8 5.9 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9Z",
  note: "M5 3h14v12l-6 6H5z M13 21v-6h6M9 8h6m-6 4h3",
  git: "M6 7v10m12-10v2a4 4 0 0 1-4 4h-4a4 4 0 0 0-4 4M6 3a2 2 0 1 0 .1 0M18 3a2 2 0 1 0 .1 0M6 17a2 2 0 1 0 .1 0",
  chart: "M4 20V4m0 16h17M9 16v-5m5 5V5m5 11V8",
  layers: "m12 3 10 5-10 5L2 8z M3 12l9 5 9-5M3 16l9 5 9-5",
  code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  report: "M3 4h18M5 4v12h14V4m-7 12v5m-4 0h8M8 12l3-3 2 2 3-3",
  folder: "M3 6h7l2 2h9v12H3zM3 11h18",
  arrow: "m9 6 6 6-6 6",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M19 5 5 19",
  save: "M5 4h14l2 2v14H3V6zM7 4v6h10V4M8 20v-6h8v6",
  check: "m4 12 5 5L20 6",
  expand: "M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
};
const icon = (name) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  paths[name] +
  '"/></svg>';
const labels = ["git", "chart", "layers", "code", "report"];
const views = {
  plan: "30 天计划",
  star: "我的收藏",
  note: "我的笔记",
  custom: "自建清单",
};
const complete = (c) => c.done.every(Boolean);
const weeks = ["全部", "第 1 周", "第 2 周", "第 3 周", "第 4 周", "收尾"];
const weekOf = (c) => Math.ceil(c.day / 7);
const unique = (a) => [...new Set(a)];
const form = $("#login"),
  source = $("#source"),
  password = $("#password");
let vault,
  cards,
  mode = "plan",
  selected,
  week = 0,
  query = "",
  filter = "all",
  rows = [],
  groups = [],
  projects = [];
let queue = Promise.resolve(),
  pending = 0,
  failed = false,
  locked = false,
  idle;

function firstUse() {
  const existing = !!readLocal();
  const restore = source.files[0]?.name.toLowerCase().endsWith(".json");
  const newPass = !existing && !restore;
  $("#setup").hidden = existing;
  source.required = !existing;
  $("#repeat").hidden = !newPass;
  $("#again").required = newPass;
  $("#welcome").textContent = existing
    ? "登录工作台"
    : restore
      ? "恢复工作台"
      : "启用工作台";
  $("#pwlabel").textContent = newPass
    ? "设置本机密码（至少 10 位）"
    : restore
      ? "备份密码"
      : "本机密码";
  password.autocomplete = newPass ? "new-password" : "current-password";
  password.placeholder = newPass ? "请使用独立的长密码" : "请输入密码";
  $("#login button").textContent = existing
    ? "登录"
    : restore
      ? "恢复并登录"
      : "导入并登录";
  $("#privacy").textContent =
    "资料仅在此浏览器加密保存。密码无法找回，请定期备份。";
}
try {
  firstUse();
} catch {
  $("#error").textContent = "请允许本站使用浏览器存储。";
}
source.onchange = firstUse;
async function fileText(file) {
  if (!file || file.size > 5000000)
    throw Error("请选择不超过 5 MB 的工作清单或加密备份。");
  return file.text();
}
form.onsubmit = async (e) => {
  e.preventDefault();
  $("#error").textContent = "";
  const btn = $("#login button");
  btn.disabled = true;
  try {
    if (!crypto.subtle) throw Error("请使用 HTTPS 打开工作台。");
    if (
      $("#again").required &&
      (password.value.length < 10 || password.value !== $("#again").value)
    )
      throw Error("两次密码应一致且至少 10 位。");
    const previous = readLocal();
    if (!previous && !source.files.length) {
      firstUse();
      throw Error("请先导入工作资料。");
    }
    vault = await openVault(
      password.value,
      previous,
      previous ? "" : await fileText(source.files[0]),
    );
    cards = vault.cards;
    form.reset();
    form.hidden = true;
    $("#choose").hidden = false;
    renew();
  } catch (err) {
    $("#error").textContent =
      err.name === "QuotaExceededError"
        ? "浏览器存储空间不足，请先释放空间。"
        : err.message;
  } finally {
    btn.disabled = false;
  }
};
function renew() {
  if (!vault) return;
  clearTimeout(idle);
  idle = setTimeout(lock, 15 * 60 * 1000);
}
for (const event of ["pointerdown", "keydown", "wheel", "touchstart", "input"])
  document.addEventListener(event, renew, { passive: true });
async function lock() {
  if (locked) return;
  locked = true;
  await queue;
  if (failed && !confirm("部分修改尚未保存，退出将丢失这些修改。仍然退出？")) {
    locked = false;
    renew();
    return;
  }
  vault = null;
  document.body.replaceChildren();
  location.reload();
}
document.querySelectorAll(".lock").forEach((b) => (b.onclick = lock));
addEventListener("pagehide", () => {
  if (vault) document.body.hidden = true;
});
addEventListener("pageshow", (e) => {
  if (e.persisted && vault) location.reload();
});
addEventListener("beforeunload", (e) => {
  if (pending || failed) {
    e.preventDefault();
    e.returnValue = true;
  }
});
function persist() {
  pending++;
  const status = $("#status");
  if (status) status.textContent = "保存中…";
  queue = queue
    .then(() => vault.save(cards))
    .then(() => {
      failed = false;
      $("#toast").hidden = true;
    })
    .catch((err) => {
      failed = true;
      $("#toast").textContent =
        "未保存。" +
        (err.name === "QuotaExceededError"
          ? "容量不足，请下载备份。"
          : err.message);
      $("#toast").hidden = false;
    })
    .finally(() => {
      pending--;
      if ($("#status"))
        $("#status").textContent = failed
          ? "未保存"
          : pending
            ? "保存中…"
            : "已在本机保存";
    });
  return queue;
}
const navItem = (id, name, img, n = "") =>
  '<button class="nav ' +
  (mode === id ? "on" : "") +
  '" data-view="' +
  id +
  '">' +
  icon(img) +
  "<span>" +
  esc(name) +
  "</span><small>" +
  n +
  "</small></button>";
function nav() {
  const total = cards.filter((c) => c.day);
  const finished = total.filter(complete).length;
  const old = $("#sidebar").scrollTop;
  const open = $("#projects")?.open || mode.startsWith("p:");
  $("#sidebar").innerHTML =
    '<a class="brand" href="../"><b>H</b>个人知识库</a>' +
    '<div class="caption">工作台</div>' +
    navItem("plan", views.plan, "plan") +
    navItem(
      "custom",
      views.custom,
      "note",
      cards.filter((c) => !c.day).length,
    ) +
    navItem("star", views.star, "star", cards.filter((c) => c.star).length) +
    navItem(
      "note",
      views.note,
      "folder",
      cards.filter((c) => c.note.trim()).length,
    ) +
    '<div class="caption">工作知识树</div>' +
    groups
      .map((g, i) => {
        const arr = cards.filter((c) => c.group === g);
        const leaves =
          mode === "g:" + i && !query
            ? '<div class="leaves">' +
              arr
                .filter((c) => c.day)
                .map(
                  (c) =>
                    '<button data-leaf="' +
                    c.id +
                    '" class="' +
                    (c === selected ? "chosen" : "") +
                    '">' +
                    esc(c.tag) +
                    "</button>",
                )
                .join("") +
              "</div>"
            : "";
        return (
          navItem(
            "g:" + i,
            g,
            labels[i % 5],
            arr.filter(complete).length + "/" + arr.length,
          ) + leaves
        );
      })
      .join("") +
    '<details id="projects" ' +
    (open ? "open" : "") +
    "><summary>按项目查看 " +
    icon("arrow") +
    "</summary>" +
    projects.map((p, i) => navItem("p:" + i, p, "folder")).join("") +
    "</details>" +
    '<a class="directory" target="_blank" rel="noopener noreferrer" href="https://github.com/huichengh/second-brain/blob/main/work/README.md">知识库索引 ↗</a>' +
    '<div class="foot"><div><b>本月进度</b><span>' +
    finished +
    " / " +
    total.length +
    "</span></div>" +
    '<progress value="' +
    finished +
    '" max="' +
    total.length +
    '"></progress>' +
    '<button id="settings">' +
    icon("save") +
    '资料与备份</button><a href="../">← 返回作品集</a></div>';
  $("#sidebar").scrollTop = old;
  $("#settings").onclick = () => {
    hideNav();
    modal("manage");
  };
}
function list() {
  const idx = Number(mode.slice(2)),
    group = mode.startsWith("g:"),
    project = mode.startsWith("p:");
  const name = group ? groups[idx] : project ? projects[idx] : views[mode];
  const title = query ? "搜索结果" : name;
  rows = cards
    .filter((c) => {
      if (query)
        return [
          c.title,
          c.group,
          c.tag,
          c.project,
          c.id,
          c.why,
          c.method,
          c.route,
          ...c.steps,
          c.accept,
          c.note,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase());
      if (group) return c.group === name;
      if (project) return c.project === name;
      if (mode === "plan") return c.day && (!week || weekOf(c) === week);
      if (mode === "custom") return !c.day;
      return mode === "note" ? c.note.trim() : c.star;
    })
    .filter(
      (c) =>
        filter === "all" ||
        (filter === "done"
          ? complete(c)
          : !complete(c) && (filter === "todo" || c.done.some(Boolean))),
    );
  if (!rows.includes(selected))
    selected = rows.find((c) => !complete(c)) || rows[0];
  $("#eyeline").textContent = query
    ? "SEARCH"
    : group
      ? "KNOWLEDGE TREE"
      : project
        ? "PROJECTS"
        : "MY WORKSPACE";
  $("#section").textContent = title;
  $("#heading").textContent = title;
  $("#sub").textContent = query
    ? "在全部行动卡和笔记中查找"
    : group
      ? "选择一项练习，查看步骤和验收标准"
      : project
        ? "按工作顺序整理项目中的练习"
        : {
            plan: "从第一件未完成的事开始。",
            star: "收藏常用方法与练习。",
            note: "回看判断、证据与复盘。",
            custom: "把临时想法拆成可检查的步骤。",
          }[mode];
  const guide =
    group && !query && cards.find((c) => c.group === name && c.route);
  $("#guide").hidden = !guide;
  if (guide && $("#guide").dataset.group !== name) {
    $("#guide").dataset.group = name;
    $("#guide").innerHTML =
      "<details><summary>" +
      esc(guide.route) +
      icon("arrow") +
      "</summary><p>" +
      esc(guide.method) +
      "</p></details>";
  }
  $("#weeks").hidden = mode !== "plan" || !!query;
  $("#weeks").innerHTML = weeks
    .map(
      (w, i) =>
        '<button class="' +
        (week === i ? "active" : "") +
        '" data-week="' +
        i +
        '">' +
        w +
        "</button>",
    )
    .join("");
  $("#count").textContent =
    rows.length + " 项行动 · 已完成 " + rows.filter(complete).length + " 项";
  $("#cards").innerHTML =
    rows
      .map((c) => {
        const i = groups.indexOf(c.group) % 5;
        return (
          '<button data-card="' +
          c.id +
          '" class="row ' +
          (selected === c ? "selected" : "") +
          '"><span class="tile color' +
          i +
          '">' +
          icon(labels[i]) +
          '</span><span class="rowtext"><strong>' +
          esc(c.title) +
          "</strong><small>" +
          (c.day ? "D" + String(c.day).padStart(2, "0") + "　" : "") +
          esc(c.project) +
          " · " +
          esc(c.tag) +
          "</small></span>" +
          (c.star ? '<i class="gold">' + icon("star") + "</i>" : "") +
          '<span class="ratio ' +
          (complete(c) ? "finished" : "") +
          '">' +
          (complete(c)
            ? icon("check")
            : c.done.filter(Boolean).length + "/" + c.done.length) +
          "</span></button>"
        );
      })
      .join("") ||
    '<p class="empty">这里暂时没有行动卡。<br><button class="link" data-reset>查看 30 天计划</button></p>';
}
function detail() {
  const c = selected;
  if (!c) {
    $("#detail").innerHTML =
      '<div class="empty">选择行动卡后，在这里查看详情。</div>';
    return;
  }
  const next =
    rows.find((k) => k !== c && !complete(k)) ||
    cards.find((k) => k !== c && !complete(k) && (c.day ? k.day : !k.day));
  const links = c.links
    .map(
      (l) =>
        '<a class="link" target="_blank" rel="noopener noreferrer" href="' +
        esc(l.url) +
        '">' +
        esc(l.label) +
        " ↗</a>",
    )
    .join("");
  $("#detail").innerHTML =
    '<div class="dtop"><button class="icon mobile" id="close" aria-label="返回列表">' +
    icon("close") +
    "</button>" +
    '<span class="doctype">' +
    icon("note") +
    "行动卡　/　" +
    (c.day ? c.id : "自建") +
    "</span>" +
    '<button id="star" class="icon ' +
    (c.star ? "gold" : "") +
    '" aria-label="收藏" aria-pressed="' +
    !!c.star +
    '">' +
    icon("star") +
    "</button>" +
    '<button id="expand" class="icon" aria-label="切换专注阅读">' +
    icon("expand") +
    "</button></div>" +
    '<div class="paper"><div class="meta">' +
    esc(c.group) +
    "<span>" +
    (c.minutes ? icon("clock") + c.minutes + " 分钟" : "") +
    "</span></div>" +
    "<h2>" +
    esc(c.title) +
    "</h2><p>" +
    esc(c.why) +
    "</p>" +
    "<h3>行动清单 <small>" +
    c.done.filter(Boolean).length +
    " / " +
    c.done.length +
    "</small></h3>" +
    c.steps
      .map(
        (s, i) =>
          '<label class="step"><input type="checkbox" data-step="' +
          i +
          '" ' +
          (c.done[i] ? "checked" : "") +
          "><span>" +
          esc(s) +
          "</span></label>",
      )
      .join("") +
    '<div class="accept"><b>' +
    icon("check") +
    "验收标准</b>" +
    esc(c.accept) +
    '</div><div class="refs">' +
    links +
    "</div>" +
    '<h3><label for="note">笔记与证据</label><small id="status">' +
    (failed ? "未保存" : pending ? "保存中…" : "本机保存") +
    "</small></h3>" +
    '<textarea id="note" rows="3" maxlength="12000" placeholder="记录实际结果、证据位置和下一步…">' +
    esc(c.note) +
    "</textarea></div>" +
    '<div class="dbottom">' +
    (c.day ? "第 " + c.day + " 天　·　" : "") +
    esc(c.project) +
    (next
      ? '<button class="primary" id="next">下一项 ' +
        icon("arrow") +
        "</button>"
      : "") +
    "</div>";
  $("#star").onclick = () => {
    c.star = !c.star;
    persist();
    render();
  };
  $("#expand").onclick = () => $("#app").classList.toggle("wide");
  $("#close").onclick = closeDetail;
  $("#note").oninput = (e) => {
    c.note = e.target.value;
    persist();
    nav();
  };
  $("#note").onchange = () => {
    if (mode === "note" || query)
      requestAnimationFrame(() => {
        if (!$("#note")?.matches(":focus")) render();
      });
  };
  $("#detail").onchange = (e) => {
    if (e.target.dataset.step === undefined) return;
    const y = $(".paper").scrollTop;
    c.done[Number(e.target.dataset.step)] = e.target.checked;
    persist();
    render();
    if (selected === c) {
      $(".paper").scrollTop = y;
      $('#detail input[data-step="' + e.target.dataset.step + '"]')?.focus({
        preventScroll: true,
      });
    }
  };
  if (next)
    $("#next").onclick = () => {
      const i = rows.indexOf(c);
      const target =
        rows.slice(i + 1).find((k) => !complete(k)) ||
        rows.find((k) => k !== c && !complete(k));
      if (target) {
        selected = target;
        render();
      } else navigate(next.day ? "plan" : "custom", next);
      showDetail();
    };
}
function render() {
  groups = unique(
    cards
      .filter((c) => c.day)
      .sort((a, b) => "ADPTM".indexOf(a.id[0]) - "ADPTM".indexOf(b.id[0]))
      .map((c) => c.group),
  );
  projects = unique(cards.map((c) => c.project));
  list();
  nav();
  detail();
  if (!selected) closeDetail();
}
function navigate(value, card) {
  mode = value;
  selected = card;
  week = 0;
  query = $("#query").value = "";
  filter = $("#filter").value = "all";
  hideNav();
  closeDetail();
  render();
  $("#cards").scrollTop = 0;
  reveal();
}
function reveal() {
  $(".selected")?.scrollIntoView({ block: "nearest" });
}
function showDetail() {
  $("#app").classList.add("reading");
  $("#detail").focus({ preventScroll: true });
  reveal();
}
function closeDetail() {
  $("#app").classList.remove("reading", "wide");
}
function hideNav() {
  $("#sidebar").classList.remove("open");
  $("#veil").hidden = true;
}
$("#enter").onclick = () => {
  $("#gate").hidden = true;
  $("#app").hidden = false;
  navigate("plan");
};
$("#menu").innerHTML = icon("menu");
$("#logout").innerHTML = icon("lock");
$("#glass").innerHTML = icon("search");
$("#menu").onclick = () => {
  $("#sidebar").classList.add("open");
  $("#veil").hidden = false;
};
$("#veil").onclick = hideNav;
$("#sidebar").onclick = (e) => {
  const b = e.target.closest("[data-view]");
  if (b) navigate(b.dataset.view);
  const leaf = e.target.closest("[data-leaf]");
  if (leaf) {
    selected = cards.find((c) => c.id === leaf.dataset.leaf);
    navigate(mode, selected);
    showDetail();
  }
};
$("#cards").onclick = (e) => {
  if (e.target.closest("[data-reset]")) return navigate("plan");
  const b = e.target.closest("[data-card]");
  if (b) {
    selected = rows.find((c) => c.id === b.dataset.card);
    render();
    showDetail();
  }
};
$("#weeks").onclick = (e) => {
  if (e.target.dataset.week) {
    week = Number(e.target.dataset.week);
    selected = null;
    render();
    reveal();
  }
};
$("#filter").onchange = (e) => {
  filter = e.target.value;
  render();
  reveal();
};
$("#query").oninput = (e) => {
  query = e.target.value.trim();
  filter = $("#filter").value = "all";
  selected = null;
  render();
  reveal();
};
document.addEventListener("keydown", (e) => {
  if ($("#app").hidden || $("#modal").open) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    hideNav();
    closeDetail();
    $("#query").focus();
  }
  if (e.key === "Escape") {
    hideNav();
    closeDetail();
  }
});
function modal(id) {
  $("#editor").hidden = id !== "editor";
  $("#manage").hidden = id !== "manage";
  $("#message").textContent = "";
  $("#modal").showModal();
}
document
  .querySelectorAll(".cancel")
  .forEach((b) => (b.onclick = () => $("#modal").close()));
$("#add").onclick = () => {
  const f = $("#editor");
  f.reset();
  f.elements.group.innerHTML = groups
    .map((g) => "<option>" + esc(g) + "</option>")
    .join("");
  if (selected) {
    f.elements.group.value = selected.group;
    f.elements.project.value = selected.project;
  }
  modal("editor");
};
$("#editor").onsubmit = (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (Object.values(f).some((x) => !x.trim())) return alert("请填写完整内容。");
  const card = {
    ...f,
    id: "local-" + crypto.randomUUID(),
    day: 0,
    tag: "自建",
    steps: f.steps
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean),
    links: [],
    note: "",
  };
  card.done = card.steps.map(() => false);
  cards.push(card);
  persist();
  $("#modal").close();
  navigate("custom", card);
  showDetail();
};
$("#backup").onclick = async () => {
  const file = await vault.exportData(cards);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([file], { type: "application/json" }));
  a.download = "workspace-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$("#refresh").onchange = async (e) => {
  try {
    const fresh = parsePlan(await fileText(e.target.files[0]));
    if (
      !confirm(
        "将合并 " +
          fresh.length +
          " 张行动卡，修改过的步骤需要重新确认。继续？",
      )
    )
      return;
    cards = mergePlan(cards, fresh);
    await persist();
    navigate("plan");
    $("#message").textContent = failed
      ? "保存失败，请下载备份。"
      : "已更新本机清单。";
  } catch (err) {
    $("#message").textContent = err.message;
  } finally {
    e.target.value = "";
  }
};
