// Only ciphertext is persisted. A new nonce is generated for each snapshot.
const storageKey = "portfolio.desk.v1";
const encode = (value) => new TextEncoder().encode(value);
const decode = (value) => new TextDecoder().decode(value);
const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
const base64 = (array) => {
  let s = "";
  for (const n of array) s += String.fromCharCode(n);
  return btoa(s);
};
const unpack = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

async function derive(pass, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function readLocal() {
  return localStorage.getItem(storageKey);
}

export function parsePlan(markdown) {
  const cards = [],
    ids = new Set();
  let group, card, route, method;
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## ")) {
      group = line.slice(3);
      card = null;
      route = method = "";
      continue;
    }
    if (!card && line.startsWith("**知识路径** ")) route = line.slice(9);
    if (!card && line.startsWith("**判断方法** ")) method = line.slice(9);
    if (line.startsWith("### ")) {
      const match = /^### ([A-Z]\d{2,3}) · (.+)$/.exec(line);
      if (!match || !group || ids.has(match[1]))
        throw Error("请检查卡片编号与分支。");
      ids.add(match[1]);
      card = {
        id: match[1],
        title: match[2],
        group,
        route,
        method,
        steps: [],
        links: [],
        done: [],
        note: "",
        why: "",
      };
      cards.push(card);
    } else if (card) {
      if (line.startsWith("> ")) {
        const [day, project, minutes, tag] = line.slice(2).split(" | ");
        Object.assign(card, {
          day: Number(day),
          project,
          minutes: Number(minutes),
          tag,
        });
      } else if (/^- \[[ xX]\] /.test(line)) {
        card.done.push(line[3] !== " ");
        card.steps.push(line.slice(6));
      } else if (line.startsWith("**验收** ")) card.accept = line.slice(7);
      else if (line.startsWith("[")) {
        for (const [, label, url] of line.matchAll(
          /\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g,
        )) {
          card.links.push({ label, url });
        }
      } else card.why += line;
    }
  }
  if (
    !cards.length ||
    cards.some(
      (c) =>
        !Number.isInteger(c.day) ||
        c.day < 1 ||
        c.day > 30 ||
        !c.title ||
        !c.project ||
        !c.tag ||
        !c.minutes ||
        !c.why ||
        !c.accept ||
        !c.steps.length,
    )
  )
    throw Error("格式不完整，请下载工作清单 desk.md 原文件。");
  return cards.sort((a, b) => a.day - b.day);
}

export function mergePlan(cards, fresh) {
  const byId = new Map(cards.map((c) => [c.id, c]));
  for (const card of fresh) {
    const old = byId.get(card.id);
    if (old) {
      card.star = old.star;
      card.note = old.note;
      card.done = card.steps.map(
        (step) => old.done[old.steps.indexOf(step)] ?? false,
      );
    }
    byId.set(card.id, card);
  }
  return [...byId.values()].sort((a, b) => a.day - b.day);
}

export async function openVault(pass, previous, input) {
  let original = previous;
  let cards, key, salt;
  const backup = previous || (input.trimStart().startsWith("{") && input);
  if (backup) {
    try {
      const pack = JSON.parse(backup);
      if (pack.v !== 1) throw Error();
      salt = unpack(pack.salt);
      key = await derive(pass, salt);
      const payload = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: unpack(pack.iv) },
        key,
        unpack(pack.data),
      );
      cards = JSON.parse(decode(payload));
      if (!Array.isArray(cards) || !cards.length) throw Error();
    } catch {
      throw Error("密码不正确或备份文件不完整，请重试。");
    }
  } else {
    cards = parsePlan(input);
    salt = bytes(16);
    key = await derive(pass, salt);
  }
  async function exportData(items) {
    const iv = bytes(12);
    const data = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      encode(JSON.stringify(items)),
    );
    return JSON.stringify({
      v: 1,
      salt: base64(salt),
      iv: base64(iv),
      data: base64(new Uint8Array(data)),
    });
  }
  async function save(items) {
    const result = await exportData(items);
    const write = () => {
      if (readLocal() !== original)
        throw Error("另一窗口已更新，先下载当前备份再重新登录。");
      localStorage.setItem(storageKey, result);
      original = result;
    };
    if (navigator.locks) await navigator.locks.request(storageKey, write);
    else write();
  }
  if (!previous) await save(cards);
  return { cards, save, exportData };
}
