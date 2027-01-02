const $ = (s) => document.querySelector(s);
let timer, clean;
export function stopPractice() {
  clearInterval(timer);
  window.speechSynthesis?.cancel();
  clean?.();
  clean = undefined;
}
export function training(c, esc) {
  if (c.slot === 0)
    return '<button class="plain" data-new="jobs">＋ 登记岗位</button>';
  const recorder =
    '<div class="actions practice"><button class="plain" id="rec">录音练习</button><span id="recinfo">仅本页回听，离开即清除</span></div><audio hidden id="listen" controls></audio>';
  if (c.slot === 1)
    return (
      '<div class="coach"><div class="practice"><button id="timer" class="plain">开始计时</button><strong id="remain">' +
      (c.light ? 20 : c.seconds) +
      " 秒</strong></div>" +
      recorder +
      "<details><summary>说完再看 · 参考开头</summary><p>" +
      esc(c.sample) +
      "</p><small>用你自己的事实替换示例，别背整段。</small></details><details><summary>回听自测 · 只改一处</summary><p>开头有没有回答问题？听得到你本人做了什么吗？结果有依据吗？先把最弱的一点写进笔记，再录一次。</p></details></div>"
    );
  if (c.slot !== 2) return "";
  return (
    '<div class="coach"><div class="practice"><button class="primary" id="slow">▷ 慢速听</button><button class="plain" id="normal">正常听</button></div><small id="voicehint"></small><details id="answer"><summary>查看原句和词义</summary><b lang="en">' +
    esc(c.phrase) +
    "</b><p>" +
    esc(c.meaning) +
    "</p><small>" +
    esc(c.words) +
    "</small></details>" +
    recorder +
    '<label for="spell">关掉原文，自己写一遍</label><div class="practice"><input id="spell" lang="en" autocomplete="off" spellcheck="false" maxlength="150" value="' +
    esc(c.attempt || "") +
    '"><button id="checkWord" class="plain">核对</button></div><p id="result" role="status"></p><a class="link" href="https://learnenglish.britishcouncil.org/free-resources/listening/a1" target="_blank" rel="noreferrer">British Council · A1 听力 ↗</a></div>'
  );
}
export function bindTraining(c, save) {
  if ($("#timer"))
    $("#timer").onclick = () => {
      clearInterval(timer);
      const end = Date.now() + 1000 * (c.light ? 20 : c.seconds);
      $("#timer").textContent = "重新计时";
      const update = () => {
        const t = Math.ceil((end - Date.now()) / 1000);
        $("#remain").textContent = t > 0 ? t + " 秒" : "时间到，先听第一句";
        if (t <= 0) clearInterval(timer);
      };
      update();
      timer = setInterval(update, 250);
    };
  if ($("#spell")) {
    const play = (rate) => {
      const hint = $("#voicehint");
      const fallback = () =>
        (hint.textContent = "设备未能播放，请启用英语语音或打开下方 A1 听力。");
      if (!window.speechSynthesis) return fallback();
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(c.phrase);
      utterance.rate = rate;
      utterance.lang = "en-US";
      utterance.onerror = (e) => {
        if (!["canceled", "interrupted"].includes(e.error)) fallback();
      };
      utterance.onstart = () => (hint.textContent = "");
      speechSynthesis.speak(utterance);
    };
    $("#slow").onclick = () => play(0.65);
    $("#normal").onclick = () => play(1);
    $("#spell").oninput = (e) => {
      c.attempt = e.target.value;
      save();
    };
    $("#checkWord").onclick = () => {
      const norm = (s) =>
        s
          .toLowerCase()
          .replace(/[.!?,]/g, "")
          .trim()
          .replace(/\s+/g, " ");
      $("#answer").open = false;
      $("#result").textContent =
        norm(c.attempt || "") === norm(c.phrase)
          ? "单词和顺序都对。试着自己说一遍。"
          : "再对照一次原句。" + c.phrase;
    };
  }
  if (!$("#rec")) return;
  const btn = $("#rec"),
    info = $("#recinfo"),
    audio = $("#listen");
  let stream,
    rec,
    url,
    limit,
    disposed = false;
  const release = () => {
    clearTimeout(limit);
    stream?.getTracks().forEach((t) => t.stop());
  };
  clean = () => {
    disposed = true;
    if (rec?.state === "recording") rec.stop();
    release();
    audio.pause();
    if (url) URL.revokeObjectURL(url);
  };
  btn.onclick = async () => {
    if (rec?.state === "recording") {
      rec.stop();
      return;
    }
    try {
      btn.disabled = true;
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (disposed) {
        release();
        return;
      }
      const chunks = [];
      rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        release();
        if (disposed) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }));
        audio.src = url;
        audio.hidden = false;
        btn.textContent = "重新录音";
        info.textContent = "先回听，再勾选。";
      };
      rec.start();
      btn.textContent = "停止录音";
      info.textContent = "正在录音，最长 90 秒";
      limit = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 90000);
    } catch {
      release();
      info.textContent = "无法录音，可用手机录音机练习。";
    } finally {
      btn.disabled = false;
    }
  };
}
