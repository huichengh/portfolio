/* ============================================================
   game.js — 游戏经历页：同人图大图查看
   ============================================================ */
(function () {
  "use strict";

  var box = document.getElementById("gg-lightbox");
  if (!box) return;

  var bigImg = box.querySelector("img");
  var bigCap = box.querySelector("figcaption");
  var closeBtn = box.querySelector(".gg-lb-close");
  var lastFocus = null;

  function open(fig) {
    var img = fig.querySelector("img");
    if (!img) return;
    var cap = fig.querySelector("figcaption");
    bigImg.src = img.currentSrc || img.src;
    bigImg.alt = img.alt || "";
    bigCap.textContent = cap ? cap.textContent : "";
    box.hidden = false;
    document.documentElement.style.overflow = "hidden";
    lastFocus = document.activeElement;
    closeBtn.focus();
  }

  function close() {
    box.hidden = true;
    bigImg.removeAttribute("src");
    document.documentElement.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener("click", function (e) {
    var fig = e.target.closest ? e.target.closest(".gg-grid figure") : null;
    if (fig) {
      e.preventDefault();
      open(fig);
      return;
    }
    if (!box.hidden && (e.target === box || e.target === closeBtn)) close();
  });

  box.addEventListener("click", function (e) {
    if (e.target === box) close();
  });

  closeBtn.addEventListener("click", close);

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !box.hidden) close();
  });
})();
