import { buildDay, dayKey } from "./practice.js";
import {
  sections,
  fields,
  makeRecord,
  markdownOf,
  weekText,
  seedRecords,
  isPaused,
} from "./records.js";
import { training, bindTraining, stopPractice } from "./trainer.js";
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
  today: "每日三件事",
  plan: "能力练习",
  history: "练习记录",
  weekly: "七天复盘",
  paused: "暂缓清单",
  ...Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, v[0]])),
  star: "我的收藏",
  note: "我的笔记",
  custom: "自建清单",
};
const complete = (c) => (c.light ? c.lightDone : c.done.every(Boolean));
let entries = [],
  history = {},
  date,
  stage = "",
  today,
  lite = false;
const payload = () => [...cards, { kind: "workspace", history, entries }];
const active = () => cards.filter((c) => !isPaused(c));
const allTasks = () => [...cards, ...Object.values(history).flat()];
const currentDay = () => {
  date = dayKey();
  if (!history[date]) {
    history[date] = buildDay(history, date);
    persist();
  }
  today = history[date];
  lite = !!today[0].light;
};
function checkDate() {
  if (!vault || !today || date === dayKey()) return;
  currentDay();
  if (mode === "today" && !document.querySelector("dialog[open]"))
    navigate("today");
}
setInterval(checkDate, 30000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkDate();
});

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
    const data = vault.cards.find((c) => c.kind === "workspace");
    cards = vault.cards.filter((c) => !c.kind);
    history = data?.history || {};
    entries =
      data?.entries ||
      seedRecords(previous ? "" : await fileText(source.files[0]), cards).map(
        (e) => ({ ...e, seeded: true }),
      );
    currentDay();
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
  stopPractice();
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
  if (vault) {
    stopPractice();
    document.body.hidden = true;
  }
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
    .then(() => vault.save(payload()))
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
  const total = today;
  const finished = total.filter(complete).length;
  const old = $("#sidebar").scrollTop;
  const open = $("#projects")?.open || mode.startsWith("p:");
  const moreOpen = $("#more")?.open || additional.includes(mode);
  const advancedOpen =
    $("#advanced")?.open ||
    mode.startsWith("g:") ||
    ["plan", "custom", "paused", "star", "note"].includes(mode);
  $("#sidebar").innerHTML =
    '<a class="brand" href="../"><b>H</b>个人知识库</a>' +
    '<div class="caption">工作台</div>' +
    navItem("today", views.today, "plan", finished + "/3") +
    navItem(
      "jobs",
      views.jobs,
      "report",
      entries.filter((e) => e.kind === "jobs").length,
    ) +
    navItem(
      "files",
      views.files,
      "folder",
      entries.filter((e) => e.kind === "files").length,
    ) +
    navItem("cases", views.cases, "note") +
    '<div class="caption">训练与复盘</div>' +
    navItem("history", views.history, "clock") +
    navItem("weekly", views.weekly, "chart") +
    '<details id="advanced" ' +
    (advancedOpen ? "open" : "") +
    "><summary>工作知识树 " +
    icon("arrow") +
    "</summary>" +
    navItem("plan", views.plan, "plan") +
    navItem(
      "custom",
      views.custom,
      "note",
      cards.filter((c) => !c.day).length,
    ) +
    navItem(
      "star",
      views.star,
      "star",
      allTasks().filter((c) => c.star).length,
    ) +
    navItem(
      "note",
      views.note,
      "folder",
      allTasks().filter((c) => c.note.trim()).length,
    ) +
    navItem("paused", views.paused, "clock") +
    groups
      .map((g, i) => {
        const arr = active().filter((c) => c.group === g);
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
    '</details><details id="more" ' +
    (moreOpen ? "open" : "") +
    "><summary>更多工作区 " +
    icon("arrow") +
    "</summary>" +
    additional.map((k) => navItem(k, views[k], "layers")).join("") +
    "</details>" +
    '<details id="projects" ' +
    (open ? "open" : "") +
    "><summary>按项目查看 " +
    icon("arrow") +
    "</summary>" +
    projects.map((p, i) => navItem("p:" + i, p, "folder")).join("") +
    "</details>" +
    '<a class="directory" target="_blank" rel="noopener noreferrer" href="https://github.com/huichengh/second-brain/blob/main/work/README.md">知识库索引 ↗</a>' +
    '<div class="foot"><div><b>今日进度</b><span>' +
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
  $("#controls").hidden = true;
  $(".tools").hidden = false;
  $("#app").classList.toggle("focus", mode === "today" && !query);
  $("#add span").textContent = sections[mode]
    ? "新建" + ({ files: "项目", jobs: "岗位", cases: "选题" }[mode] || "记录")
    : "新建";
  if (!query && (sections[mode] || mode === "weekly")) return recordList();

  const idx = Number(mode.slice(2)),
    group = mode.startsWith("g:"),
    project = mode.startsWith("p:");
  const name = group ? groups[idx] : project ? projects[idx] : views[mode];
  const title = query ? "搜索结果" : name;
  const pool = query
    ? [...entries, ...allTasks()]
    : mode === "today"
      ? today
      : mode === "history"
        ? Object.values(history).reverse().flat()
        : mode === "paused"
          ? cards.filter(isPaused)
          : ["note", "star"].includes(mode)
            ? allTasks()
            : active();
  rows = pool
    .filter((c) => {
      if (c.kind)
        return Object.values(c)
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase());
      if (!query && ["today", "history", "paused"].includes(mode)) return true;
      if (query)
        return [
          c.title,
          c.group,
          c.tag,
          c.project,
          c.id,
          c.why,
          c.phrase,
          c.meaning,
          c.sample,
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
        (!c.kind &&
          (filter === "done"
            ? complete(c)
            : !complete(c) && (filter === "todo" || c.done.some(Boolean)))),
    );
  if (!rows.includes(selected))
    selected = rows.find((c) => c.kind || !complete(c)) || rows[0];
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
            today: lite
              ? "今天只用 10 分钟。做一点就好。"
              : "春招 25 分钟 · 表达 10 分钟 · 英语 15 分钟",
            history: "按练习日期回看笔记与勾选。",
            paused: "保留历史进度，不计入今日任务。",
            plan: "按需选一项，不必每天全部完成。",
            star: "收藏常用方法与练习。",
            note: "回看判断、证据与复盘。",
            custom: "把临时想法拆成可检查的步骤。",
          }[mode];
  if (!query && mode === "today") {
    $("#eyeline").textContent = date.replaceAll("-", " / ") + "　·　TODAY";
    controls(
      '<button class="' +
        (!lite ? "picked" : "") +
        '" data-lite="0">常规 · 50 分钟</button><button class="' +
        (lite ? "picked" : "") +
        '" data-lite="1">轻量 · 10 分钟</button>',
    );
    $(".tools").hidden = true;
  }
  const guide =
    group && !query && active().find((c) => c.group === name && c.route);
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
    rows.length +
    " 项行动 · 已完成 " +
    rows.filter((c) => !c.kind && complete(c)).length +
    " 项";
  $("#cards").innerHTML =
    rows
      .map((c) => {
        if (c.kind) return recordRow(c);
        if (c.date) return dailyRow(c);
        const i = Math.max(0, groups.indexOf(c.group)) % 5;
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
    '<p class="empty">这里暂时没有行动卡。<br><button class="link" data-reset>返回每日三件事</button></p>';
}
function detail() {
  stopPractice();
  if (!query && mode === "weekly") return weekDetail();
  if (selected?.kind || (!query && sections[mode])) return recordDetail();
  const c = selected;
  if (!c) {
    $("#detail").innerHTML =
      '<div class="empty">选择行动卡后，在这里查看详情。</div>';
    return;
  }
  const next = rows.find((k) => k !== c && !k.kind && !complete(k));
  const due = entries
    .filter(
      (e) =>
        e.kind === "jobs" &&
        e.due &&
        e.due <= date &&
        !["已结束", "录用"].includes(e.stage),
    )
    .sort((a, b) => a.due.localeCompare(b.due))[0];
  const done = c.light ? [c.lightDone] : c.done,
    steps = c.light ? [c.short] : c.steps;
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
    (c.date ? esc(c.date) : c.day ? c.id : "自建") +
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
    (c.minutes ? icon("clock") + minutes(c) + " 分钟" : "") +
    "</span></div>" +
    "<h2>" +
    esc(c.title) +
    "</h2><p>" +
    esc(c.why) +
    "</p>" +
    (c.slot === 0 && c.date === date && due
      ? '<button id="priority" class="linked">优先跟进 · ' +
        esc(due.title) +
        "　" +
        esc(due.due) +
        " ↗</button>"
      : "") +
    training(c, esc) +
    "<h3>行动清单 <small>" +
    done.filter(Boolean).length +
    " / " +
    done.length +
    "</small></h3>" +
    steps
      .map(
        (s, i) =>
          '<label class="step"><input type="checkbox" data-step="' +
          i +
          '" ' +
          (done[i] ? "checked" : "") +
          "><span>" +
          esc(s) +
          "</span></label>",
      )
      .join("") +
    '<div class="accept"><b>' +
    icon("check") +
    "验收标准</b>" +
    esc(c.light ? "做完上面这一步即可收工，保留常规练习进度。" : c.accept) +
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
  if ($("#priority"))
    $("#priority").onclick = () => {
      navigate("jobs", due);
      showDetail();
    };
  bindTraining(c, persist);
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
    if (c.light) c.lightDone = e.target.checked;
    else c.done[Number(e.target.dataset.step)] = e.target.checked;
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
        rows.slice(i + 1).find((k) => !k.kind && !complete(k)) ||
        rows.find((k) => !k.kind && k !== c && !complete(k));
      if (target) {
        selected = target;
        render();
      } else navigate(next.day ? "plan" : "custom", next);
      showDetail();
    };
}
function render() {
  groups = unique(
    active()
      .filter((c) => c.day)
      .sort((a, b) => "ADPTM".indexOf(a.id[0]) - "ADPTM".indexOf(b.id[0]))
      .map((c) => c.group),
  );
  projects = unique(active().map((c) => c.project));
  list();
  nav();
  detail();
  if (!selected) closeDetail();
}
function navigate(value, card) {
  stage = "";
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
  stopPractice();
  $("#app").classList.remove("reading", "wide");
}
function hideNav() {
  $("#sidebar").classList.remove("open");
  $("#veil").hidden = true;
}
$("#enter").onclick = () => {
  $("#gate").hidden = true;
  $("#app").hidden = false;
  navigate("today");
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
  if (e.target.closest("[data-reset]")) return navigate("today");
  const rec = e.target.closest("[data-record]");
  if (rec) {
    selected = entries.find((r) => r.id === rec.dataset.record);
    render();
    showDetail();
    return;
  }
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
  if ($("#app").hidden || document.querySelector("dialog[open]")) return;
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
  if (sections[mode]) return editRecord(mode);
  openCard();
};
function openCard(project = "") {
  const f = $("#editor");
  f.reset();
  f.elements.group.innerHTML = groups
    .map((g) => "<option>" + esc(g) + "</option>")
    .join("");
  if (selected && groups.includes(selected.group))
    f.elements.group.value = selected.group;
  f.elements.project.value = project || selected?.project || "";
  $("#projectNames").innerHTML = unique([
    ...projects,
    ...entries.filter((r) => r.kind === "files").map((r) => r.title),
  ])
    .map((p) => "<option>" + esc(p) + "</option>")
    .join("");
  modal("editor");
}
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
  card.project = card.project.trim();
  cards.push(card);
  if (
    !entries.some((r) => r.kind === "files" && r.title === card.project) &&
    !["春招推进", "中文表达", "英语入门", "春招", "项目组合"].includes(
      card.project,
    )
  )
    entries.push(makeRecord("files", { title: card.project, type: "其他" }));
  persist();
  $("#modal").close();
  navigate("custom", card);
  showDetail();
};
$("#backup").onclick = async () => {
  const file = await vault.exportData(payload());
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([file], { type: "application/json" }));
  a.download = "workspace-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$("#refresh").onchange = async (e) => {
  try {
    const raw = await fileText(e.target.files[0]);
    const fresh = parsePlan(raw);
    if (
      !confirm(
        "将合并 " +
          fresh.length +
          " 张行动卡，修改过的步骤需要重新确认。继续？",
      )
    )
      return;
    cards = mergePlan(cards, fresh);
    for (const r of seedRecords(raw, fresh)) {
      const old = entries.find(
        (k) => k.kind === "files" && k.title === r.title,
      );
      if (!old) entries.push({ ...r, seeded: true });
      else if (old.seeded && r.action) Object.assign(old, r, { seeded: true });
    }
    await persist();
    navigate("today");
    $("#message").textContent = failed
      ? "保存失败，请下载备份。"
      : "已更新本机清单。";
  } catch (err) {
    $("#message").textContent = err.message;
  } finally {
    e.target.value = "";
  }
};

const additional = Object.keys(sections).slice(3);
const controls = (html) => {
  $("#controls").hidden = false;
  $("#controls").innerHTML = html;
};
const minutes = (c) => (c.light ? [5, 2, 3][c.slot] : c.minutes);
const folderId = "https://github.com/huichengh/second-brain/blob/main/work/";
function dailyRow(c) {
  const n = c.light ? Number(c.lightDone) : c.done.filter(Boolean).length,
    m = c.light ? 1 : c.steps.length;
  return (
    '<button data-card="' +
    c.id +
    '" class="row daily ' +
    (c === selected ? "selected" : "") +
    '"><span class="tile color' +
    [0, 2, 1][c.slot] +
    '">' +
    icon(["report", "clock", "note"][c.slot]) +
    '</span><span class="rowtext"><small>' +
    (mode === "today" && !query ? ["01", "02", "03"][c.slot] : esc(c.date)) +
    "　" +
    esc(c.tag) +
    " · " +
    minutes(c) +
    " 分钟</small><strong>" +
    esc(c.title) +
    '</strong><small class="hint">' +
    esc(c.light ? c.short : c.steps[n] || "已完成，今天可以到这里。") +
    "</small></span>" +
    '<span class="ratio ' +
    (complete(c) ? "finished" : "") +
    '">' +
    (complete(c) ? icon("check") : n + "/" + m) +
    "</span></button>"
  );
}
function shortcut(kind, name) {
  return (
    '<button class="link" data-new="' + kind + '">' + name + " ↗</button>"
  );
}
function recordsBy(k) {
  return entries.filter((e) => e.kind === k);
}
function recordRow(r) {
  const due = r.due ? " · " + esc(r.due) : "";
  return (
    '<button class="row ' +
    (selected === r ? "selected" : "") +
    '" data-record="' +
    r.id +
    '"><span class="tile color' +
    (r.stage === "已归档" ? 1 : r.stage === "暂缓" ? 3 : 0) +
    '">' +
    icon(r.kind === "files" ? "folder" : "note") +
    '</span><span class="rowtext"><strong>' +
    esc(r.title) +
    "</strong><small>" +
    esc(r.type) +
    " · " +
    esc(r.stage) +
    due +
    "</small></span>" +
    icon("arrow") +
    "</button>"
  );
}
function recordList() {
  const weekly = mode === "weekly";
  $("#weeks").hidden = $("#guide").hidden = $(".tools").hidden = true;
  $("#heading").textContent = $("#section").textContent = views[mode];
  $("#eyeline").textContent = weekly
    ? "WEEKLY REVIEW"
    : mode === "files"
      ? "PROJECT ARCHIVE"
      : mode === "jobs"
        ? "APPLICATIONS"
        : "WORKSPACE";
  $("#sub").textContent =
    {
      files: "一项目一档。任务、证据和复盘放在一起。",
      jobs: "每个岗位只留一个明确的下一步。",
      cases: "先练口述，再整理成一篇案例。",
      weekly: "按本机记录汇总最近七天。",
    }[mode] || "按需记录，不计入每日三件事。";
  if (weekly) {
    $("#controls").hidden = true;
    rows = [];
    selected = { id: "week" };
    $("#cards").innerHTML =
      '<button data-weekly class="row selected"><span class="tile">' +
      icon("chart") +
      '</span><span class="rowtext"><strong>查看最近七天</strong><small>练习、跟进、复盘与下一步</small></span>' +
      icon("arrow") +
      "</button>";
    return;
  }
  const def = sections[mode],
    all = recordsBy(mode);
  const select = (vals, key) =>
    '<select aria-label="' +
    (key === "type" ? "按类别筛选" : "按状态筛选") +
    '" id="by-' +
    key +
    '"><option value="">全部' +
    (key === "type" ? "类别" : "状态") +
    "</option>" +
    vals
      .split("|")
      .map(
        (v) =>
          "<option " +
          (stage[key] === v ? "selected" : "") +
          ">" +
          v +
          "</option>",
      )
      .join("") +
    "</select>";
  controls(select(def[1], "type") + select(def[2], "stage"));
  rows = all
    .filter(
      (r) =>
        (!stage.type || r.type === stage.type) &&
        (!stage.stage || r.stage === stage.stage),
    )
    .sort((a, b) => b.updated.localeCompare(a.updated));
  if (!rows.includes(selected)) selected = rows[0];
  const description =
    mode === "cases"
      ? "从一张审批单开始，写出你为什么做这个判断。"
      : mode === "jobs"
        ? "登记公司、目标岗位和下次跟进时间。"
        : mode === "files"
          ? "只填项目名称就能快速建档，其余内容可以以后补。"
          : "新建第一条记录，随时回来补充。";
  $("#cards").innerHTML =
    '<div class="counter">' +
    rows.length +
    " 条记录</div>" +
    rows.map(recordRow).join("") +
    (!rows.length
      ? '<div class="empty">' +
        (all.length ? "暂无符合条件的条目。" : description) +
        "<br>" +
        shortcut(mode, "＋ " + (mode === "files" ? "新建项目" : "新建记录")) +
        "</div>"
      : "") +
    (mode === "cases"
      ? '<button class="row selected" data-guide><span class="tile color2">' +
        icon("note") +
        "</span><strong>第一篇怎么投？查看提纲</strong></button>"
      : "");
  if (mode === "cases" && !selected) selected = { id: "guide", kind: "cases" };
}
function shell(title, body, buttons = "") {
  $("#detail").innerHTML =
    '<div class="dtop"><button class="icon mobile" id="close" aria-label="返回列表">' +
    icon("close") +
    '</button><span class="doctype">' +
    icon("folder") +
    esc(title) +
    '</span><button id="expand" class="icon" aria-label="切换专注阅读">' +
    icon("expand") +
    '</button></div><div class="paper">' +
    body +
    '</div><div class="dbottom">' +
    buttons +
    "</div>";
  $("#close").onclick = closeDetail;
  $("#expand").onclick = () => $("#app").classList.toggle("wide");
}
function recordDetail() {
  const r = selected;
  if (!r) {
    shell(
      views[mode],
      "<h2>" +
        sections[mode][3] +
        "</h2><p>" +
        sections[mode].slice(4).join("　·　") +
        '</p><div class="accept">先记录名称，其他信息可以逐步补齐。' +
        (mode === "files"
          ? "选择 AI 项目或工程项目，展开详情即可看到对应提示。"
          : "") +
        "</div>",
      shortcut(mode, "新建记录"),
    );
    return;
  }
  if (r.id === "guide") return caseGuide();
  const fieldsHtml = fields
    .slice(1)
    .map((key, i) =>
      r[key]
        ? "<h3>" +
          sections[r.kind][4 + i] +
          '</h3><p class="block">' +
          esc(r[key]) +
          "</p>"
        : "",
    )
    .join("");
  const link = r.link
    ? /^https?:\/\/[^\s]+$/.test(r.link)
      ? '<a class="link" target="_blank" rel="noreferrer" href="' +
        esc(r.link) +
        '">打开关联资料 ↗</a>'
      : '<p class="block">' + esc(r.link) + "</p>"
    : "";
  const project = r.kind === "files";
  const linked = project ? cards.filter((c) => c.project === r.title) : [];
  const tasks = project
    ? "<h3>关联行动 · " +
      linked.length +
      ' <button class="link" id="attach">＋ 加入行动</button></h3>' +
      linked
        .map(
          (c) =>
            '<button class="linked" data-linked="' +
            c.id +
            '">' +
            esc(c.title) +
            "　" +
            (complete(c) ? "已完成" : "待完成") +
            "</button>",
        )
        .join("")
    : "";
  shell(
    views[r.kind],
    '<div class="meta">' +
      esc(r.type) +
      " · " +
      esc(r.stage) +
      "<span>" +
      esc(r.updated) +
      "</span></div><h2>" +
      esc(r.title) +
      "</h2>" +
      (r.due
        ? '<div class="accept">下次跟进　' +
          esc(r.due) +
          "　" +
          esc(r.next || "") +
          "</div>"
        : "") +
      (fieldsHtml || "<p>已快速建档。点「编辑」补充个人贡献和验收依据。</p>") +
      link +
      tasks +
      (r.kind === "cases"
        ? '<h3><button data-guide class="link">查看投稿方法 ↗</button></h3>'
        : ""),
    '<button class="plain" id="download">导出 Markdown</button>' +
      (project
        ? '<button class="plain" id="archive">' +
          (r.stage === "已归档" ? "恢复项目" : "归档") +
          "</button>"
        : "") +
      '<button class="primary" id="edit">编辑</button>',
  );
  $("#edit").onclick = () => editRecord(r.kind, r);
  $("#download").onclick = () => download(r.title, markdownOf(r, linked));
  if (project) {
    $("#attach").onclick = () => openCard(r.title);
    $("#archive").onclick = () => {
      if (r.stage === "已归档") {
        r.stage = r.before || "进行中";
      } else {
        r.before = r.stage;
        r.stage = "已归档";
      }
      r.seeded = false;
      r.updated = dayKey();
      persist();
      navigate("files", r);
      showDetail();
    };
    document.querySelectorAll("[data-linked]").forEach(
      (b) =>
        (b.onclick = () => {
          const c = cards.find((c) => c.id === b.dataset.linked);
          navigate(isPaused(c) ? "paused" : !c.day ? "custom" : "plan", c);
          showDetail();
        }),
    );
  }
}
function download(title, content) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], { type: "text/markdown;charset=utf-8" }),
  );
  a.download = title.replace(/[\\/:*?"<>|]/g, "_").slice(0, 70) + ".md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function weekDetail() {
  const report = weekText(history, entries);
  shell(
    "七天复盘",
    '<p class="block">' + esc(report) + "</p>",
    '<button class="plain" id="download">导出复盘</button>' +
      shortcut("strategy", "写下周决定"),
  );
  $("#download").onclick = () => download("复盘-" + date, report);
}
function caseGuide() {
  shell(
    "投稿指南",
    '<div class="meta">产品案例 · 模拟数据</div><h2>两张申请都能批，为什么第二张要重审？</h2><p>先口述一次“发生了什么、我做了哪个判断、如何核对”。再把回答写成四段。</p><h3>01　冲突</h3><p>两张申请依据同一版预算，先批准其中一张。另一张的前提还成立吗？</p><h3>02　取舍</h3><p>比较直接放行、只做提醒、退回重算。说清为什么多走一步值得。</p><h3>03　验证</h3><p>用自有模拟数据放初始计划、甲单通过、乙单被拦三张图。没有运行的步骤标为设计预期。</p><h3>04　边界</h3><p>讲清个人贡献和原型限制，隐藏单位、姓名、预算原值。只写核实过的结果。</p><div class="accept">首选人人都是产品经理。登录后从头像菜单进入「发布文章」，上传自己的配图，附作者简介并标明参考资料。</div><div class="refs"><a class="link" href="https://www.woshipm.com/tougao" target="_blank" rel="noreferrer">投稿规则 ↗</a><a class="link" href="' +
      folderId +
      'case.md" target="_blank" rel="noreferrer">私人案例底稿 ↗</a><a class="link" href="https://www.infoq.cn/contribute" target="_blank" rel="noreferrer">技术深度稿 · InfoQ ↗</a></div>',
    shortcut("cases", "新建投稿记录"),
  );
}
function editRecord(kind, r) {
  const def = sections[kind],
    f = $("#recordForm");
  const opts = (key, pos) =>
    "<label>" +
    { type: "分类", stage: "状态" }[key] +
    '<select name="' +
    key +
    '">' +
    def[pos]
      .split("|")
      .map(
        (v) =>
          "<option " +
          (r?.[key] === v ? "selected" : "") +
          ">" +
          v +
          "</option>",
      )
      .join("") +
    "</select></label>";
  f.innerHTML =
    "<h2>" +
    (r ? "编辑" : "新建") +
    " · " +
    def[0] +
    "</h2><label>" +
    def[3] +
    '<input required maxlength="70" name="title" value="' +
    esc(r?.title || "") +
    '"></label><div class="pair">' +
    opts("type", 1) +
    opts("stage", 2) +
    "</div>" +
    '<label>材料位置或链接<input maxlength="800" name="link" value="' +
    esc(r?.link || "") +
    '"></label><label>下次跟进日期<input type="date" name="due" value="' +
    esc(r?.due || "") +
    '"></label>' +
    "<details " +
    (r || kind !== "files" ? "open" : "") +
    '><summary>补充详情 · 可稍后填写 ＋</summary><p class="template"></p>' +
    fields
      .slice(1)
      .map(
        (key, i) =>
          "<label>" +
          def[4 + i] +
          '<textarea name="' +
          key +
          '" maxlength="15000" rows="' +
          (key === "extra" && kind === "cases" ? 8 : 2) +
          '">' +
          esc(r?.[key] || "") +
          "</textarea></label>",
      )
      .join("") +
    '</details><p id="duplicate" role="alert"></p><div class="actions"><button type="button" class="plain" id="cancelEdit">取消</button><button class="primary">保存</button></div>';
  const tip = () => {
    $(".template").textContent =
      kind !== "files"
        ? ""
        : {
            "AI 项目":
              "写清输入数据、模型做了什么、你如何核验，留一条失败样本和版本。",
            工程项目: "写清项目阶段、参与方、变更、个人权限、签认及验收依据。",
            数字化交付: "从需求、方案、发布到验收，区分自测和正式上线。",
          }[f.elements.type.value] || "写明时间、个人职责和结果依据。";
  };
  tip();
  f.elements.type.onchange = tip;
  $("#cancelEdit").onclick = () => $("#recordBox").close();
  f.onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(f));
    data.title = data.title.trim();
    if (
      !data.title ||
      (kind === "files" &&
        entries.some(
          (x) => x.kind === kind && x !== r && x.title === data.title,
        ))
    ) {
      $("#duplicate").textContent = "请填写名称，项目名称不能重复。";
      return;
    }
    const record = r || makeRecord(kind);
    if (r && kind === "files" && r.title !== data.title) {
      if (cards.some((c) => c.day && c.project === r.title)) {
        $("#duplicate").textContent = "清单已关联此名称，请保留原项目名。";
        return;
      }
      cards
        .filter((c) => c.project === r.title && !c.day)
        .forEach((c) => (c.project = data.title));
    }
    Object.assign(record, data, { updated: dayKey(), seeded: false });
    if (!r) entries.unshift(record);
    persist();
    $("#recordBox").close();
    navigate(kind, record);
    showDetail();
  };
  $("#recordBox").showModal();
}
$("#controls").onchange = (e) => {
  stage = { type: $("#by-type").value, stage: $("#by-stage").value };
  selected = null;
  render();
};
$("#controls").onclick = (e) => {
  if (!e.target.dataset.lite) return;
  lite = e.target.dataset.lite === "1";
  today.forEach((c) => (c.light = lite));
  persist();
  render();
};
document.addEventListener("click", (e) => {
  const add = e.target.closest("[data-new]");
  if (add) editRecord(add.dataset.new);
  if (e.target.closest("[data-guide]")) {
    caseGuide();
    showDetail();
  }
  if (e.target.closest("[data-weekly]")) showDetail();
});
